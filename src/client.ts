import type { StaticSiteIframeClient } from "@dev-mainsequence/command-center-sdk/embed";
import {
  createHttpResourceAdapter,
  type ResourceHttpRequest,
  parseResourceDiscovery,
} from "@dev-mainsequence/command-center-sdk/resource";
import type { ResourceListRequest } from "@dev-mainsequence/command-center-sdk/resource";
import type {
  Account,
  AccountPatch,
  ApiWalletEnrollment,
  AccountKeyRequest,
  AccountDeletionReview,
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

/** Retry only a dependency explicitly starting on a read. Never replay a mutation. */
export async function requestWithStartupRetry(
  send: () => Promise<Response>,
  init?: RequestInit,
): Promise<Response> {
  const signal = init?.signal ?? new AbortController().signal;
  for (let attempt = 0; ; attempt++) {
    signal.throwIfAborted();
    const response = await send();
    signal.throwIfAborted();
    if (
      (init?.method ?? "GET") !== "GET" ||
      attempt >= 3 ||
      response.status !== 503
    )
      return response;
    const seconds = Number(response.headers.get("Retry-After") ?? "1");
    if (!Number.isFinite(seconds) || seconds < 0 || seconds > 15)
      return response;
    const body = await response
      .clone()
      .json()
      .catch(() => undefined);
    if (
      body?.detail?.code !== "dependency_starting" ||
      body.detail.retryable !== true
    )
      return response;
    await pause(Math.max(250, seconds * 1000), signal);
  }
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
      const response = await requestWithStartupRetry(
        () => bridge.fetchFastApi({ resourceReleaseUid, path }, init),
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

/** Adapter for brokers with the v1 accounts and holdings verbs and managed-key routes. */
export const managedBrokerCapabilities: LegacyCapabilities = ({
  capabilities,
}) => {
  const actions = (key: string) =>
    capabilities.find(
      (item) => item.key === key && item.surfaces.includes("api"),
    )?.actions ?? [];
  const accounts = actions("accounts");
  const list = accounts.includes("list");
  const holdings = actions("holdings").includes("list");
  const register =
    accounts.includes("plan registration") && accounts.includes("register");
  const update = accounts.includes("update");
  const remove = accounts.includes("remove");
  const sync = accounts.includes("sync holdings");
  return {
    list,
    detail: list,
    register,
    latest: holdings,
    history: holdings,
    sync,
    edit: update,
    activate: update,
    rotate: update,
    remove_keys: remove,
    delete: remove,
    key_requests: register || update,
    bulk_capture: sync,
    bulk_remove_keys: remove,
  };
};

export function accountCapabilities(
  catalog: Catalog,
  legacy?: LegacyCapabilities,
  disabled: readonly (keyof AccountCapabilities)[] = [],
): AccountCapabilities {
  const account = catalog.capabilities.find(
    (c) => c.key === "accounts" && c.surfaces.includes("api"),
  );
  const flags = account
    ? (catalog.accounts ??
      legacy?.(catalog) ?? { sync: account.actions.includes("sync") })
    : {};
  const features: AccountCapabilities = {
    list: flags.list === true,
    detail: flags.detail === true,
    register: flags.register === true,
    latest: flags.latest === true,
    history: flags.history === true,
    sync: flags.sync === true,
    recover: flags.recover === true,
    edit: flags.edit === true,
    activate: flags.activate === true,
    rotate: flags.rotate === true,
    remove_keys: flags.remove_keys === true,
    delete: flags.delete === true,
    key_requests: flags.key_requests === true,
    bulk_capture: flags.bulk_capture === true,
    bulk_remove_keys: flags.bulk_remove_keys === true,
  };
  for (const field of disabled) features[field] = false;
  return features;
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

export function validKeys(credentials: {
  api_key: string;
  secret_key: string;
}) {
  const a = credentials.api_key.trim(),
    b = credentials.secret_key.trim();
  return Boolean(a && b && a !== b);
}

export function isPendingRequest(request: AccountKeyRequest) {
  return (
    request.status === "pending" &&
    request.completed_at === null &&
    (request.action === "rotate"
      ? Boolean(request.account_uid)
      : request.account_uid === null) &&
    Date.parse(request.expires_at) > Date.now()
  );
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
    bulk(features: AccountCapabilities) {
      const adapter = createHttpResourceAdapter<Account, string, never>({
        endpoints: {
          list: routes.accounts.path,
          discovery: routes.discovery.path,
        },
        normalizeList: (page) => page,
        client: {
          async request<T>({
            method,
            path,
            body,
            signal,
          }: ResourceHttpRequest) {
            const action =
              /^\/v1\/accounts\/actions\/(capture-holdings|remove-keys)(?:\/preflight)?$/.exec(
                path,
              )?.[1];
            if (
              method !== "POST" ||
              !action ||
              (action === "capture-holdings"
                ? !features.bulk_capture
                : !features.bulk_remove_keys || !features.remove_keys)
            )
              throw new Error("Unsupported account action.");
            return (await transport.request(path, {
              method,
              signal,
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify(body),
            })) as T;
          },
        },
      });
      return {
        preflightBulkAction: adapter.preflightBulkAction,
        executeBulkAction: adapter.executeBulkAction,
      };
    },
    async update(uid: string, patch: AccountPatch, signal?: AbortSignal) {
      if (
        !valid.AccountPatch(patch) ||
        !Object.keys(patch).length ||
        (patch.account_name !== undefined && !patch.account_name?.trim()) ||
        (patch.key_request_uid !== undefined &&
          !patch.key_request_uid?.trim()) ||
        Object.values(patch).some((value) => value == null) ||
        (patch.key_request_uid && !patch.credentials) ||
        (patch.credentials && !validKeys(patch.credentials))
      )
        throw new Error("Invalid account changes.");
      const row = await call("update", valid.AccountRecord, {
        uid,
        body: patch,
        signal,
      });
      if (row.account_uid !== uid) throw new Error("Mismatched account.");
      return row;
    },
    async enrollApiWallet(
      uid: string,
      input: ApiWalletEnrollment,
      signal?: AbortSignal,
    ) {
      const { network, address, api_wallet_address, api_wallet_private_key } =
        input;
      if (
        !["mainnet", "testnet"].includes(network) ||
        [address, api_wallet_address].some(
          (a) => !/^0x[0-9a-f]{40}$/i.test(a) || /^0x0{40}$/i.test(a),
        ) ||
        address.toLowerCase() === api_wallet_address.toLowerCase() ||
        !/^(?:0x)?[0-9a-fA-F]{64}$/.test(api_wallet_private_key)
      )
        throw new Error("Invalid API wallet.");
      const row = await call("enrollApiWallet", valid.AccountRecord, {
        uid,
        signal,
        body: { network, address, api_wallet_address, api_wallet_private_key },
      });
      if (
        row.account_uid !== uid ||
        row.credential_source !== "none" ||
        row.network !== network ||
        row.is_paper !== (network === "testnet") ||
        row.address !== address.toLowerCase() ||
        row.api_wallet_address !== api_wallet_address.toLowerCase()
      )
        throw new Error("Enrollment unconfirmed.");
      return row;
    },
    async removeKeys(uid: string, confirmation: string, signal?: AbortSignal) {
      if (confirmation !== "REMOVE")
        throw new Error("Missing removal confirmation.");
      const result = await call("removeKeys", valid.AccountKeysRemoved, {
        uid,
        signal,
      });
      if (result.account_uid !== uid || !result.keys_removed)
        throw new Error("Removal unconfirmed.");
      return result;
    },
    async deletionReview(uid: string, signal?: AbortSignal) {
      const plan = await call("deletionReview", valid.AccountDeletionReview, {
        uid,
        signal,
      });
      if (plan.account_uid !== uid)
        throw new Error("Mismatched deletion review.");
      return plan;
    },
    async deleteAccount(
      uid: string,
      plan: AccountDeletionReview,
      confirmation: string,
      signal?: AbortSignal,
    ) {
      if (
        confirmation !== "DELETE" ||
        !valid.AccountDeletionReview(plan) ||
        plan.account_uid !== uid ||
        !plan.allowed ||
        plan.blockers.length
      )
        throw new Error("Deletion blocked.");
      const result = await call("deleteAccount", valid.AccountDeleted, {
        uid,
        signal,
        query: "?confirm=" + encodeURIComponent("DELETE " + uid),
      });
      if (result.account_uid !== uid || !result.deleted)
        throw new Error("Deletion unconfirmed.");
      return result;
    },
    async keyRequests(signal?: AbortSignal) {
      const page = await call("keyRequests", valid.AccountKeyRequests, {
        signal,
      });
      return page.items.filter(isPendingRequest);
    },
    async keyRequest(uid: string, signal?: AbortSignal) {
      const item = await call("keyRequest", valid.AccountKeyRequest, {
        uid,
        signal,
      });
      if (item.uid !== uid || !isPendingRequest(item))
        throw new Error("Request unavailable.");
      return item;
    },
    async cancelRequest(uid: string, signal?: AbortSignal) {
      const item = await call("cancelRequest", valid.AccountKeyRequest, {
        uid,
        signal,
      });
      if (item.uid !== uid || item.status !== "cancelled")
        throw new Error("Cancellation unconfirmed.");
      return item;
    },
    async discovery(
      kind: "discovery" | "latestDiscovery" | "historyDiscovery",
      uid?: string,
      signal?: AbortSignal,
      features?: AccountCapabilities,
    ) {
      const response = await transport.request(pathFor(kind, uid), {
        method: "GET",
        signal,
      });
      const discovery = parseResourceDiscovery(response);
      return {
        ...discovery,
        bulk_actions: discovery.bulk_actions.filter(
          (action) =>
            kind === "discovery" &&
            action.method === "POST" &&
            ((action.id === "capture-holdings" && features?.bulk_capture) ||
              (action.id === "remove-keys" &&
                features?.bulk_remove_keys &&
                features.remove_keys)) &&
            action.endpoint === "/v1/accounts/actions/" + action.id &&
            action.preflight_endpoint === action.endpoint + "/preflight",
        ),
      };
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
