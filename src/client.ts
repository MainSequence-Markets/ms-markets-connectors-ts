import type { StaticSiteIframeClient } from "@dev-mainsequence/command-center-sdk/embed";
import { parseResourceDiscovery } from "@dev-mainsequence/command-center-sdk/resource";
import type { ResourceListRequest } from "@dev-mainsequence/command-center-sdk/resource";
import type {
  Account,
  AccountCapabilities,
  Catalog,
  AccountSyncOperation,
  RegistrationReview,
} from "./contracts.js";
import { routes } from "./contracts.js";
import * as valid from "./validators.js";

/** The site owns identity, the iframe handshake, and the release. Reject non-2xx responses. */
export interface ApiTransport {
  request(path: string, init?: RequestInit): Promise<unknown>;
}

/** Construct only after Command Center supplies its first trusted host context. */
export function createDelegatedTransport(
  bridge: Pick<StaticSiteIframeClient, "fetchFastApi">,
  resourceReleaseUid: string,
): ApiTransport {
  if (!resourceReleaseUid.trim()) throw new Error("Missing connector release.");
  return {
    async request(path, init) {
      const pathname = path.split("?")[0]!;
      if (
        !/^\/v1\/[a-zA-Z0-9_/-]+$/.test(pathname) ||
        path.includes("#") ||
        new Headers(init?.headers).has("Authorization")
      )
        throw new Error("Invalid connector request.");
      const response = await bridge.fetchFastApi(
        { resourceReleaseUid, path },
        init,
      );
      if (!response.ok)
        throw new Error(
          "Connector request failed (HTTP " + response.status + ").",
        );
      return response.json();
    },
  };
}

export type LegacyCapabilities = (
  catalog: Catalog,
) => Partial<AccountCapabilities>;

export function accountCapabilities(
  catalog: Catalog,
  legacy?: LegacyCapabilities,
): AccountCapabilities {
  const account = catalog.capabilities.find(
    (c) => c.key === "accounts" && c.surfaces.includes("api"),
  );
  const flags = account
    ? (catalog.accounts ??
      legacy?.(catalog) ?? { sync: account.actions.includes("sync") })
    : {};
  return {
    list: flags.list === true,
    detail: flags.detail === true,
    register: flags.register === true,
    latest: flags.latest === true,
    history: flags.history === true,
    sync: flags.sync === true,
    recover: flags.recover === true,
  };
}

export function canRegister(review: RegistrationReview) {
  return (
    review.allowed !== false &&
    !review.blockers?.length &&
    !review.unresolved_symbols.length
  );
}

export function canSync(account: Account) {
  return (
    account.account_is_active &&
    (account.credential_source === "none" ||
      (account.credentials_stored === true && !account.credentials_removed))
  );
}

function pathFor(key: keyof typeof routes, uid?: string) {
  const route = routes[key];
  if (!route.path.includes("{")) return route.path;
  if (!uid || !/^[a-zA-Z0-9_-]+$/.test(uid))
    throw new Error("Missing or invalid identifier.");
  return route.path.replace(/\{\w+\}/, uid);
}

function listQuery(
  input: ResourceListRequest,
  kind: "accounts" | "history" | "latest",
) {
  const { pageIndex, pageSize, search, filters, sort } = input;
  const params = new URLSearchParams({
    limit: String(pageSize),
    offset: String(pageIndex * pageSize),
  });
  const first = sort?.[0];
  params.set(
    "ordering",
    first
      ? (first.direction === "descending" ? "-" : "") + first.key
      : kind === "accounts"
        ? "account_name"
        : kind === "history"
          ? "-time_index"
          : "asset_identifier",
  );
  if (kind === "accounts") {
    if (search) params.set("search", search);
    for (const [key, field] of [
      ["active", "account_is_active"],
      ["is_paper", "is_paper"],
    ] as const) {
      const value = filters?.[field];
      if (typeof value === "boolean" || value === "true" || value === "false")
        params.set(key, String(value));
    }
  } else {
    const value = filters?.asset_identifier;
    for (const id of Array.isArray(value) ? value : [value])
      if (typeof id === "string" && id) params.append("asset_identifier", id);
  }
  return "?" + params;
}

export function createConnectorClient(transport: ApiTransport) {
  async function call<T>(
    key: keyof typeof routes,
    validate: (v: unknown) => v is T,
    {
      uid,
      body,
      signal,
      query = "",
    }: {
      uid?: string;
      body?: object;
      signal?: AbortSignal;
      query?: string;
    } = {},
  ): Promise<T> {
    const path = pathFor(key, uid) + query;
    signal?.throwIfAborted();
    const response = await transport.request(path, {
      method: routes[key].method,
      signal,
      ...(body === undefined
        ? {}
        : {
            body: JSON.stringify(body),
            headers: { "Content-Type": "application/json" },
          }),
    });
    signal?.throwIfAborted();
    if (!validate(response))
      throw new Error("Incompatible connector response for " + key + ".");
    return response;
  }
  async function operation(
    key: "sync" | "operation" | "recover",
    accountUid: string,
    uid: string,
    signal?: AbortSignal,
  ) {
    const op = await call(key, valid.AccountSyncOperation, { uid, signal });
    if (
      terminal(op) !== Boolean(op.completed_at) ||
      (op.status === "failed" && !op.error) ||
      (op.status === "succeeded" && op.error) ||
      new Set(op.steps.map((step) => step.key)).size !== op.steps.length
    )
      throw new Error("Invalid sync lifecycle.");
    if (
      (key !== "sync" && op.operation_uid !== uid) ||
      op.request.account_uid !== accountUid ||
      (op.result && op.result.account_uid !== accountUid) ||
      (op.status === "succeeded" && !op.result)
    )
      throw new Error("Mismatched account sync operation.");
    return op;
  }
  return {
    async discovery(
      kind: "discovery" | "latestDiscovery" | "historyDiscovery",
      uid?: string,
      signal?: AbortSignal,
    ) {
      const response = await transport.request(pathFor(kind, uid), {
        method: "GET",
        signal,
      });
      const discovery = parseResourceDiscovery(response);
      // The explorer has no bulk mutation handlers. Don't advertise provider-specific actions.
      return { ...discovery, bulk_actions: [] };
    },
    configuration: (signal?: AbortSignal) =>
      call("configuration", valid.ConnectorConfiguration, { signal }),
    capabilities: (signal?: AbortSignal) =>
      call("capabilities", valid.ExplorerCatalog, { signal }),
    accounts: (input: ResourceListRequest) =>
      call("accounts", valid.AccountPage, {
        query: listQuery(input, "accounts"),
        signal: input.signal,
      }),
    async detail(uid: string, signal?: AbortSignal) {
      const row = await call("detail", valid.AccountRecord, { uid, signal });
      if (row.account_uid !== uid) throw new Error("Mismatched account.");
      return row;
    },
    async holdings(uid: string, history: boolean, input: ResourceListRequest) {
      const kind = history ? "history" : "latest";
      const page = await call(kind, valid.HoldingsPage, {
        uid,
        query: listQuery(input, kind),
        signal: input.signal,
      });
      if (
        page.items.some(
          (h) =>
            h.account_uid !== uid ||
            (!history &&
              h.holdings_set_uid !== page.items[0]?.holdings_set_uid),
        )
      )
        throw new Error("Mismatched holdings page.");
      return page;
    },
    preflight: (body: object, signal?: AbortSignal) =>
      call("preflight", valid.RegistrationReview, { body, signal }),
    register: (body: object, signal?: AbortSignal) =>
      call("register", valid.AccountRecord, { body, signal }),
    sync: (uid: string, signal?: AbortSignal) =>
      operation("sync", uid, uid, signal),
    operation: (
      accountUid: string,
      operationUid: string,
      signal?: AbortSignal,
    ) => operation("operation", accountUid, operationUid, signal),
    recover: (accountUid: string, operationUid: string, signal?: AbortSignal) =>
      operation("recover", accountUid, operationUid, signal),
  };
}
export type ConnectorClient = ReturnType<typeof createConnectorClient>;
export const terminal = (op: AccountSyncOperation) =>
  op.status === "succeeded" || op.status === "failed";

function pause(ms: number, signal: AbortSignal) {
  return new Promise<void>((resolve, reject) => {
    signal.throwIfAborted();
    const timer = setTimeout(() => {
      signal.removeEventListener("abort", cancel);
      resolve();
    }, ms);
    function cancel() {
      clearTimeout(timer);
      reject(signal.reason);
    }
    signal.addEventListener("abort", cancel, { once: true });
  });
}

/** Resume by operation UID after a timeout. This function never initiates a write. */
export async function trackSync(
  client: ConnectorClient,
  first: AccountSyncOperation,
  {
    signal,
    onProgress,
    timeoutMs = 300000,
  }: {
    signal?: AbortSignal;
    onProgress?: (op: AccountSyncOperation) => void;
    timeoutMs?: number;
  } = {},
) {
  const timeout = AbortSignal.timeout(timeoutMs);
  const stop = signal ? AbortSignal.any([signal, timeout]) : timeout;
  let current = first;
  for (;;) {
    stop.throwIfAborted();
    onProgress?.(current);
    if (terminal(current)) return current;
    await pause(Math.max(100, current.poll_after_ms ?? 500), stop);
    current = await client.operation(
      first.request.account_uid,
      first.operation_uid,
      stop,
    );
  }
}
