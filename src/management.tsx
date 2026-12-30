import { type ReactNode, useEffect, useMemo, useState } from "react";
import { Button } from "@dev-mainsequence/command-center-sdk/controls";
import {
  ApplicationCard,
  ApplicationPage,
  ApplicationPageHeader,
} from "@dev-mainsequence/command-center-sdk/layout";
import {
  ResourceActionConfirmationDialog,
  type ResourceRowAction,
} from "@dev-mainsequence/command-center-sdk/views";
import type { ResourceBulkActionPreflightState } from "@dev-mainsequence/command-center-sdk/resource";
import type {
  Account,
  AccountCapabilities,
  AccountDeletionReview,
  AccountKeyRequest,
} from "./contracts.js";
import {
  createConnectorClient,
  accountCapabilities,
  type ApiTransport,
  type ConnectorClient,
  type LegacyCapabilities,
} from "./client.js";
import { AccountExplorer, type AccountPresentation } from "./explorer.js";
import {
  managedRegistration,
  AccountEditor,
  type ManagedAccountOptions,
} from "./managed.js";
import { AccountRegistration } from "./registration.js";
import { sessionTransport, useAccountAction } from "./session.js";

export interface AccountWorkspaceProps {
  sessionKey: string;
  provider: string;
  transport: ApiTransport;
  legacyCapabilities?: LegacyCapabilities;
  /** A site may further restrict, but cannot enable, advertised features. */
  disabled?: readonly (keyof AccountCapabilities)[];
  managed: ManagedAccountOptions;
  presentation?: AccountPresentation;
  initialAccount?: Account;
  details?: (account: Account) => ReactNode;
}

type Task =
  | { kind: "register"; request?: AccountKeyRequest }
  | { kind: "edit"; row: Account; request?: AccountKeyRequest }
  | { kind: "remove" | "delete"; row: Account };

function impacts(
  plan: AccountDeletionReview,
): ResourceBulkActionPreflightState<string> {
  const allowed = plan.allowed && !plan.blockers.length;
  return {
    status: allowed ? "allowed" : "blocked",
    result: {
      allowed,
      matchedCount: 1,
      items: [],
      raw: plan,
      detail: allowed
        ? "Review everything that will be deleted."
        : "Deletion is blocked.",
      impacts: [
        ...plan.blockers.map((message) => ({
          tone: "danger" as const,
          message,
        })),
        {
          count: plan.portfolio_count,
          message:
            "Portfolios that end and are deleted when dependencies allow",
          tone: "danger",
        },
        {
          count: plan.ended_portfolio_count,
          message: "Previously retired portfolios",
          tone: "danger",
        },
        {
          count: plan.signal_definition_count,
          message: "Signals deleted with their published weights",
          tone: "danger",
        },
        {
          count: plan.bars_feed_count,
          message: "Bars feeds deleted",
          tone: "danger",
        },
        {
          message:
            "Account history includes holdings, orders, trades and targets.",
          tone: "danger",
        },
        ...plan.warnings.map((message) => ({
          tone: "warning" as const,
          message,
        })),
      ],
    },
  };
}

function Confirmation({
  task,
  managed,
  client,
  close,
  saved,
}: {
  managed: ManagedAccountOptions;
  task: Extract<Task, { kind: "remove" | "delete" }>;
  client: ConnectorClient;
  close: () => void;
  saved: (message: string, details?: ReactNode) => void;
}) {
  const deleting = task.kind === "delete",
    word = deleting ? "DELETE" : "REMOVE";
  const { account_uid: uid, account_name: name } = task.row;
  const [typed, type] = useState("");
  const [plan, setPlan] = useState<AccountDeletionReview>();
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [revision, reload] = useState(0);
  const perform = useAccountAction();
  const ownershipError = managed.ownershipError;
  function message(error: unknown, fallback: string) {
    return ownershipError &&
      error &&
      typeof error === "object" &&
      "code" in error &&
      error.code === "account_owned_by_another"
      ? ownershipError
      : fallback;
  }
  useEffect(() => {
    if (!deleting) return;
    const controller = new AbortController();
    client
      .deletionReview(uid, controller.signal)
      .then((result) => {
        if (!controller.signal.aborted) setPlan(result);
      })
      .catch((error) => {
        if (!controller.signal.aborted)
          setError(
            message(error, "Deletion review unavailable. Close and try again."),
          );
      });
    return () => controller.abort();
  }, [client, deleting, uid, revision, ownershipError]);
  const disabled =
    busy ||
    typed !== word ||
    (deleting && (!plan?.allowed || !!plan.blockers.length));
  const label = deleting ? "Delete" : "Remove keys";
  function confirm() {
    if (disabled) return;
    setBusy(true);
    setError("");
    void perform(
      async (signal) => {
        if (deleting) {
          const result = await client.deleteAccount(uid, plan!, typed, signal);
          if (!signal.aborted)
            saved(
              "Deleted " + name + " and everything that belonged to it.",
              managed.deletionReceipt?.(result) ?? (
                <p>
                  Portfolios ended · {result.ended_portfolio_count}. Retained
                  portfolios · {result.kept_portfolio_uids.length}. Retained
                  signals · {result.kept_signal_uids.length}.
                </p>
              ),
            );
        } else {
          await client.removeKeys(uid, typed, signal);
          if (!signal.aborted)
            saved(
              "Removed the keys of " + name + ".",
              "Enter replacement keys to resume runs.",
            );
        }
      },
      (reason) => {
        type("");
        setError(
          message(
            reason,
            "Change not confirmed. Check the account before retrying.",
          ),
        );
        if (deleting) {
          setPlan(undefined);
          reload((n) => n + 1);
        }
      },
      () => setBusy(false),
    );
  }
  return (
    <ResourceActionConfirmationDialog
      open
      actionLabel={label}
      title={deleting ? "Delete account" : "Remove account keys"}
      selectionLabel={name}
      description={
        deleting
          ? "Permanently delete the account and everything that belongs to it, including its history and owned configurations."
          : "Clear the stored keys. The account, history, portfolios, signals and bars feeds stay."
      }
      warning={
        deleting
          ? "This cannot be undone. Remove keys instead to keep the account."
          : "Runs fail until you replace the keys."
      }
      confirmationWord={word}
      confirmationValue={typed}
      onConfirmationValueChange={type}
      confirmButtonLabel={deleting ? (managed.deleteLabel ?? label) : label}
      confirmDisabled={disabled}
      pending={busy}
      tone="danger"
      error={deleting && !plan ? undefined : error || undefined}
      preflight={
        !deleting
          ? undefined
          : plan
            ? impacts(plan)
            : error
              ? { status: "error", error }
              : { status: "loading" }
      }
      onClose={() => {
        if (!busy) close();
      }}
      onConfirm={confirm}
    />
  );
}

function KeyRequests({
  client,
  agentName,
  features,
  open,
  saved,
}: {
  client: ConnectorClient;
  features: AccountCapabilities;
  agentName?: string;
  open: (task: Task) => void;
  saved: (message: string) => void;
}) {
  const [items, setItems] = useState<AccountKeyRequest[]>([]);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const perform = useAccountAction();
  useEffect(() => {
    const controller = new AbortController();
    client
      .keyRequests(controller.signal)
      .then((rows) => {
        if (!controller.signal.aborted) setItems(rows);
      })
      .catch(() => {
        if (!controller.signal.aborted)
          setError("Could not load pending key requests.");
      });
    return () => controller.abort();
  }, [client]);
  function respond(item: AccountKeyRequest, dismiss: boolean) {
    setBusy(true);
    setError("");
    void perform(
      async (signal) => {
        if (dismiss) {
          await client.cancelRequest(item.uid, signal);
          if (!signal.aborted) saved("Key request dismissed.");
          return;
        }
        const request = await client.keyRequest(item.uid, signal);
        if (
          request.action !== item.action ||
          request.account_uid !== item.account_uid ||
          request.environment !== item.environment ||
          request.account_name !== item.account_name
        )
          throw new Error();
        if (request.action === "register" && features.register)
          open({ kind: "register", request });
        else if (
          request.action === "rotate" &&
          features.rotate &&
          request.account_uid
        ) {
          const row = await client.detail(request.account_uid, signal);
          if (
            row.is_paper !== (request.environment === "paper") ||
            row.credential_source === "none"
          )
            throw new Error();
          if (!signal.aborted) open({ kind: "edit", request, row });
        }
      },
      () => setError("Key request unavailable. Refresh before retrying."),
      () => setBusy(false),
    );
  }
  if (error)
    return (
      <p role="alert">
        {error}{" "}
        <Button type="button" onClick={() => saved("")}>
          Refresh
        </Button>
      </p>
    );
  if (!items.length) return null;
  return (
    <ApplicationCard
      header={
        <h2>
          {agentName
            ? "Requested by your " + agentName
            : "Pending key requests"}
        </h2>
      }
    >
      <ul aria-label="Pending key requests">
        {items.map((item) => (
          <li key={item.uid} className="msc-actions">
            <span>
              {item.action === "register"
                ? "Register a " +
                  item.environment +
                  " account" +
                  (item.account_name
                    ? " named “" + item.account_name + "”"
                    : "")
                : "Replace the keys of a registered " +
                  item.environment +
                  " account · " +
                  (item.account_name ?? item.account_uid)}{" "}
              · Expires {new Date(item.expires_at).toLocaleString()}
            </span>
            <Button
              type="button"
              disabled={
                busy ||
                !(item.action === "register"
                  ? features.register
                  : features.rotate && features.detail)
              }
              onClick={() => respond(item, false)}
            >
              Enter keys
            </Button>
            <Button
              type="button"
              disabled={busy}
              onClick={() => respond(item, true)}
            >
              Dismiss
            </Button>
          </li>
        ))}
      </ul>
    </ApplicationCard>
  );
}

/** Mount inside an existing Command Center site. The host supplies the authenticated transport. */
export function AccountWorkspace(props: AccountWorkspaceProps) {
  return <Workspace key={props.sessionKey} {...props} />;
}
function Workspace({
  provider,
  transport,
  legacyCapabilities,
  disabled,
  managed,
  presentation,
  initialAccount,
  details,
}: AccountWorkspaceProps) {
  const [session, setSession] = useState<{
    client: ConnectorClient;
    features: AccountCapabilities;
  }>();
  const [failed, setFailed] = useState(false);
  const [retry, setRetry] = useState(0);
  const [task, open] = useState<Task>();
  const [revision, refresh] = useState(0);
  const [notice, setNotice] = useState<ReactNode>();
  useEffect(() => {
    const lifetime = new AbortController();
    const client = createConnectorClient(
      sessionTransport(transport, lifetime.signal),
    );
    setFailed(false);
    setSession(undefined);
    open(undefined);
    setNotice("");
    client
      .capabilities()
      .then((catalog) => {
        if (lifetime.signal.aborted) return;
        const features = accountCapabilities(
          catalog,
          legacyCapabilities,
          disabled,
        );
        setSession({ client, features });
      })
      .catch(() => {
        if (!lifetime.signal.aborted) setFailed(true);
      });
    return () => lifetime.abort();
  }, [transport, retry, legacyCapabilities, disabled]);
  const actions = useMemo(() => {
    const items: ResourceRowAction<Account>[] = [];
    const features = session?.features;
    if (!features) return items;
    if (features.edit || features.activate || features.rotate)
      items.push({
        id: "edit-account",
        label: "Edit",
        onSelect: (row) => open({ kind: "edit", row }),
      });
    if (features.remove_keys)
      items.push({
        id: "remove-keys",
        label: "Remove keys",
        tone: "danger",
        disabled: (row) =>
          row.credential_source === "none" || !row.credentials_stored,
        onSelect: (row) => open({ kind: "remove", row }),
      });
    if (features.delete)
      items.push({
        id: "delete-account",
        label: "Delete",
        tone: "danger",
        onSelect: (row) => open({ kind: "delete", row }),
      });
    return items;
  }, [session]);
  if (failed)
    return (
      <p role="alert">
        Could not load account capabilities.{" "}
        <Button type="button" onClick={() => setRetry((n) => n + 1)}>
          Retry
        </Button>
      </p>
    );
  if (!session) return <p role="status">Loading accounts…</p>;
  const { client, features } = session;
  const close = () => open(undefined);
  const saved = (message: string, receipt?: ReactNode) => {
    close();
    const completed = task && "request" in task && task.request;
    setNotice(
      message ? (
        <div role="status">
          <h3>{message}</h3>
          {receipt}
          {completed && (
            <p>
              {managed.agentName
                ? "Your " + managed.agentName + "'s request is complete."
                : "Key request completed."}
            </p>
          )}
        </div>
      ) : null,
    );
    refresh((n) => n + 1);
  };
  if (task?.kind === "register" || task?.kind === "edit")
    return (
      <ApplicationPage as="main" maxWidth="full">
        <ApplicationPageHeader
          eyebrow="Accounts"
          title={provider + " account registrations"}
        />
        <div className="msc-accounts">
          {task.request && (
            <p role="status">
              Completing a pending key request for{" "}
              {task.request.account_name ||
                task.request.account_uid ||
                "a new account"}{" "}
              · {task.request.environment}
            </p>
          )}
          {task.kind === "register" ? (
            <AccountRegistration
              client={client}
              adapter={managedRegistration(managed, task.request)}
              onCancel={close}
              onRegistered={(row) =>
                saved("Registered " + row.account_name + ".")
              }
            />
          ) : (
            <AccountEditor
              account={task.row}
              request={task.request}
              client={client}
              features={features}
              options={managed}
              close={close}
              saved={saved}
            />
          )}
        </div>
      </ApplicationPage>
    );
  return (
    <>
      <AccountExplorer
        key={revision}
        client={client}
        features={features}
        provider={provider}
        initialAccount={revision === 0 ? initialAccount : undefined}
        details={details}
        presentation={presentation}
        rowActions={actions}
        onRegister={() => open({ kind: "register" })}
        beforeList={
          <>
            {notice}
            {features.key_requests && (
              <KeyRequests
                agentName={managed.agentName}
                client={client}
                features={features}
                open={open}
                saved={saved}
              />
            )}
          </>
        }
      />
      {task && (
        <Confirmation
          managed={managed}
          task={task}
          client={client}
          close={close}
          saved={saved}
        />
      )}
    </>
  );
}

/** The value selects a connector release. Paper/live is a separate registration choice. */
export function MarketSelector<T extends string>({
  market,
  markets,
  onChange,
  className,
}: {
  market: T;
  markets: readonly { value: T; label: string }[];
  onChange: (market: T) => void;
  className?: string;
}) {
  return (
    <label className={className}>
      Market
      <select
        value={market}
        onChange={(event) => {
          const selected = markets.find(
            (item) => item.value === event.target.value,
          );
          if (selected && selected.value !== market) onChange(selected.value);
        }}
      >
        {markets.map((item) => (
          <option key={item.value} value={item.value}>
            {item.label}
          </option>
        ))}
      </select>
    </label>
  );
}
