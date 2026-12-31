import { useEffect, useMemo, useState, type ReactNode } from "react";
import { Button } from "@dev-mainsequence/command-center-sdk/controls";
import {
  ApplicationPage,
  ApplicationPageHeader,
  ApplicationPageStack,
} from "@dev-mainsequence/command-center-sdk/layout";
import { defineResourceApplication } from "@dev-mainsequence/command-center-sdk/resource";
import {
  EntitySummary,
  ResourceDetailShell,
  ResourceListPage,
  ResourceStatusCell,
  ResourceIconLabelCell,
  type ResourceRowAction,
} from "@dev-mainsequence/command-center-sdk/views";
import type {
  Account,
  AccountCapabilities,
  Holding,
  AccountSyncOperation,
} from "./contracts.js";
import type { ConnectorClient } from "./client.js";
import {
  AccountRegistration,
  type RegistrationAdapter,
} from "./registration.js";
import { AccountSync, type AccountSyncProps } from "./sync.js";

import { ApiWalletPanel } from "./wallet.js";

export interface AccountPresentation {
  environment?: (row: Account) => string;
  /** Set to false on a single-network reader. */
  environments?: false | { paper: string; live: string };
  metrics?: (
    row: Account,
  ) => Array<{ key: string; label: string; value: string; display: string }>;
  summary?: (
    row: Account,
  ) => Array<{ key: string; label: string; value: string }>;
  formatTime?: (value: unknown) => string;
  access?: (row: Account) => string;
  holdingAsset?: (holding: Holding) => ReactNode;
  formatQuantity?: (value: Holding["quantity"]) => string;
  syncFeedback?: AccountSyncProps["feedback"];
}

interface Common {
  presentation?: AccountPresentation;
  client: ConnectorClient;
  features: AccountCapabilities;
  /** Sites without Command Center discovery endpoints can use the built-in columns. */
  discovery?: boolean;
  details?: (account: Account) => ReactNode;
  /** Opt in only on public readers with separate API wallet enrollment. */
  apiWallet?: boolean;
  canRecover?: (op: AccountSyncOperation) => boolean;
}
export interface AccountExplorerProps<Draft extends object> extends Common {
  provider: string;
  registration?: RegistrationAdapter<Draft>;
  rowActions?: readonly ResourceRowAction<Account>[];
  onRegister?: () => void;
  beforeList?: ReactNode;
  initialAccount?: Account;
}
const environment = (row: Account) =>
  row.credential_source === "none"
    ? row.network
    : row.is_paper
      ? "Paper"
      : "Live";
const display = (value: unknown) =>
  typeof value === "string" || typeof value === "number" ? String(value) : "—";

function accounts(
  client: ConnectorClient,
  provider: string,
  discovery: boolean,
  features: AccountCapabilities,
  presentation?: AccountPresentation,
) {
  return defineResourceApplication<Account, string>({
    id: "connector-accounts",
    label: provider + " Accounts",
    itemLabel: "account",
    getId: (a) => a.account_uid,
    adapter: {
      ...(features.bulk_capture || features.bulk_remove_keys
        ? client.bulk(features)
        : {}),
      discover: discovery
        ? (_, opts) =>
            client.discovery("discovery", undefined, opts?.signal, features)
        : undefined,
      async list(input) {
        const { items, pageInfo } = await client.accounts(input);
        return { items, pageInfo };
      },
    },
    columns: [
      {
        id: "account-name",
        header: "Account",
        getValue: (a) => a.account_name,
        sortableKey: "account_name",
        renderCell: (a) => (
          <ResourceIconLabelCell
            label={a.account_name}
            meta={a.unique_identifier}
          />
        ),
      },
      {
        id: "unique-identifier",
        header: "Identifier",
        getValue: (a) => a.unique_identifier,
        sortableKey: "unique_identifier",
      },
      {
        id: "is-paper",
        header: "Environment",
        getValue: presentation?.environment ?? environment,
        renderCell: (a) => (
          <ResourceStatusCell
            label={(presentation?.environment ?? environment)(a)}
            tone={a.is_paper ? "neutral" : "warning"}
          />
        ),
      },
      {
        id: "account-is-active",
        header: "Status",
        getValue: (a) => a.account_is_active,
        renderCell: (a) => (
          <ResourceStatusCell
            label={a.account_is_active ? "Active" : "Inactive"}
            tone={a.account_is_active ? "success" : "neutral"}
          />
        ),
      },
      {
        id: "credentials-stored",
        header: "Access",
        getValue:
          presentation?.access ??
          ((a) =>
            a.credential_source === "none"
              ? "Address only"
              : a.credentials_stored
                ? "Keys stored"
                : "Keys unavailable"),
      },
      {
        id: "snapshot-time",
        header: "Last refresh",
        getValue: (a) => (presentation?.formatTime ?? display)(a.snapshot_time),
      },
    ],
  });
}

export interface HoldingsExplorerProps {
  client: ConnectorClient;
  accountUid: string;
  latest: boolean;
  history: boolean;
  revision?: number;
  presentation?: AccountPresentation;
  discovery?: boolean;
}
export function HoldingsExplorer({
  client,
  accountUid,
  latest,
  history,
  revision = 0,
  presentation,
  discovery = true,
}: HoldingsExplorerProps) {
  const [showHistory, setHistory] = useState(false);
  const historical = history && (!latest || showHistory);
  const definition = useMemo(
    () =>
      defineResourceApplication<Holding, string>({
        id: historical
          ? "connector-holdings-history"
          : "connector-latest-holdings",
        label: historical ? "Holdings history" : "Latest holdings",
        itemLabel: "holding",
        getId: (h) =>
          JSON.stringify([
            h.account_uid,
            h.holdings_set_uid,
            h.asset_identifier,
          ]),
        adapter: {
          discover: discovery
            ? (_, opts) =>
                client.discovery(
                  historical ? "historyDiscovery" : "latestDiscovery",
                  accountUid,
                  opts?.signal,
                )
            : undefined,
          async list(input) {
            const { items, pageInfo } = await client.holdings(
              accountUid,
              historical,
              input,
            );
            return { items, pageInfo };
          },
        },
        columns: [
          {
            id: "time-index",
            header: "Snapshot time",
            getValue: (h) =>
              presentation?.formatTime?.(h.time_index) ?? h.time_index,
            sortableKey: "time_index",
          },
          {
            id: "asset-identifier",
            header: "Asset",
            getValue: (h) => h.asset_identifier,
            sortableKey: "asset_identifier",
            renderCell: presentation?.holdingAsset,
          },
          {
            id: "quantity",
            header: "Quantity",
            getValue: (h) =>
              presentation?.formatQuantity?.(h.quantity) ?? h.quantity,
          },
          {
            id: "direction",
            header: "Direction",
            getValue: (h) => h.direction,
            renderCell: (h) => (
              <ResourceStatusCell
                label={h.direction === -1 ? "Short" : "Long"}
                tone={h.direction === -1 ? "warning" : "success"}
              />
            ),
          },
          {
            id: "holdings-set-uid",
            header: "Snapshot UID",
            getValue: (h) => h.holdings_set_uid,
          },
        ],
      }),
    [client, accountUid, historical, discovery, presentation],
  );
  if (!latest && !history) return null;
  return (
    <>
      {latest && history && (
        <div>
          <Button
            variant="secondary"
            type="button"
            onClick={() => setHistory(!historical)}
          >
            {historical ? "Show latest holdings" : "View holdings history"}
          </Button>
        </div>
      )}
      <ResourceListPage
        key={definition.id + accountUid}
        definition={definition}
        embedded
        pageSize={25}
        searchable={false}
        refreshable
        refreshKey={revision}
        emptyContent="No position rows in this selection."
      />
    </>
  );
}

export interface AccountDetailProps extends Common {
  account: Account;
  onBack: () => void;
}
export function AccountDetail(props: AccountDetailProps) {
  return <DetailSession key={props.account.account_uid} {...props} />;
}
function DetailSession({
  client,
  features,
  account,
  onBack,
  discovery,
  details,
  apiWallet,
  canRecover,
  presentation,
}: AccountDetailProps) {
  const [row, setRow] = useState(account);
  const [revision, setRevision] = useState(0);
  const [failure, setFailure] = useState(false);
  useEffect(() => {
    if (!features.detail) return;
    const ctrl = new AbortController();
    setFailure(false);
    client
      .detail(account.account_uid, ctrl.signal)
      .then((result) => {
        if (!ctrl.signal.aborted) setRow(result);
      })
      .catch(() => {
        if (!ctrl.signal.aborted) setFailure(true);
      });
    return () => ctrl.abort();
  }, [account.account_uid, client, features.detail, revision]);
  return (
    <ResourceDetailShell<Account>
      embedded
      breadcrumbs={[
        { id: "accounts", label: "Accounts", onSelect: onBack },
        { id: row.account_uid, label: row.account_name },
      ]}
      summary={
        <EntitySummary
          summary={{
            entity: {
              id: row.account_uid,
              type: "Account",
              title: row.account_name,
            },
            badges: [
              {
                key: "environment",
                label: (presentation?.environment ?? environment)(row),
                tone: row.is_paper ? "default" : "warning",
              },
              {
                key: "status",
                label: row.account_is_active ? "Active" : "Inactive",
                tone: row.account_is_active ? "success" : "default",
              },
            ],
            inline_fields: [
              {
                key: "identifier",
                label: "Identifier",
                value: row.unique_identifier,
              },
              {
                key: "last-refresh",
                label: "Last refresh",
                value: (presentation?.formatTime ?? display)(row.snapshot_time),
              },
            ],
            highlight_fields: presentation?.summary?.(row) ?? [
              {
                key: "access",
                label: "Access",
                value:
                  row.credential_source === "none"
                    ? "Address only"
                    : row.credentials_stored
                      ? "Keys stored"
                      : "Keys unavailable",
              },
            ],
            stats: presentation?.metrics?.(row) ?? [
              {
                key: "equity",
                label: "Equity",
                value: display(row.equity),
                display: display(row.equity) + " " + (row.currency ?? ""),
              },
              {
                key: "cash",
                label: "Cash",
                value: display(row.cash),
                display: display(row.cash),
              },
              {
                key: "buying-power",
                label: "Buying power",
                value: display(row.buying_power),
                display: display(row.buying_power),
              },
            ],
          }}
        />
      }
      headerActions={
        <Button type="button" variant="secondary" onClick={onBack}>
          Back to accounts
        </Button>
      }
    >
      <div className="msc-accounts">
        {failure && <p role="alert">Account details could not be refreshed.</p>}
        {details?.(row)}
        {apiWallet && !failure && row.credential_source === "none" && (
          <ApiWalletPanel
            account={row}
            client={client}
            onChanged={() => setRevision((n) => n + 1)}
          />
        )}
        {features.sync && (
          <AccountSync
            feedback={presentation?.syncFeedback}
            client={client}
            account={row}
            canRecover={features.recover ? canRecover : undefined}
            onSettled={() => setRevision((n) => n + 1)}
          />
        )}
        <HoldingsExplorer
          presentation={presentation}
          accountUid={row.account_uid}
          discovery={discovery}
          client={client}
          latest={features.latest}
          history={features.history}
          revision={revision}
        />
      </div>
    </ResourceDetailShell>
  );
}

export function AccountExplorer<Draft extends object>(
  props: AccountExplorerProps<Draft>,
) {
  const { provider, features, registration, client, discovery = true } = props;
  const [selected, select] = useState<Account | undefined>(
    props.initialAccount,
  );
  const [adding, add] = useState(false);
  const [revision, refresh] = useState(0);
  const [notice, setNotice] = useState("");
  const [status, setStatus] = useState("");
  const [paper, setPaper] = useState("");
  const definition = useMemo(
    () => accounts(client, provider, discovery, features, props.presentation),
    [client, provider, discovery, features, props.presentation],
  );
  const filters = useMemo(
    () => ({ account_is_active: status, is_paper: paper }),
    [status, paper],
  );
  const allowAdd = (registration || props.onRegister) && features.register;
  const canInspect =
    features.detail || features.latest || features.history || features.sync;
  const newAccount = () => {
    if (props.onRegister) return props.onRegister();
    setNotice("");
    add(true);
  };
  return (
    <ApplicationPage as="main" maxWidth="full">
      <ApplicationPageStack>
        <ApplicationPageHeader
          eyebrow="Accounts"
          title={provider + " account registrations"}
        />
        <div className="msc-accounts">
          {notice && <p role="status">{notice}</p>}
          {!adding && !selected && props.beforeList}
          {adding && allowAdd && registration ? (
            <AccountRegistration
              client={client}
              adapter={registration}
              onCancel={() => add(false)}
              onRegistered={(a) => {
                add(false);
                setNotice("Registered " + a.account_name + ".");
                refresh((n) => n + 1);
              }}
            />
          ) : selected && canInspect ? (
            <AccountDetail
              {...props}
              account={selected}
              onBack={() => {
                select(undefined);
                refresh((n) => n + 1);
              }}
            />
          ) : features.list ? (
            <ResourceListPage
              definition={definition}
              embedded
              pageSize={25}
              refreshable
              refreshKey={revision}
              onRowActivate={
                canInspect
                  ? (a) => {
                      setNotice("");
                      select(a);
                    }
                  : undefined
              }
              rowActions={props.rowActions}
              onBulkActionSuccess={() => refresh((n) => n + 1)}
              primaryActions={
                allowAdd
                  ? [
                      {
                        id: "register-account",
                        label: "Register account",
                        tone: "primary",
                        onSelect: newAccount,
                      },
                    ]
                  : []
              }
              filters={filters}
              filterDefinitions={[
                {
                  id: "active",
                  label: "Status",
                  value: status,
                  onChange: setStatus,
                  options: [
                    { label: "All statuses", value: "" },
                    { label: "Active", value: "true" },
                    { label: "Inactive", value: "false" },
                  ],
                },
                ...(props.presentation?.environments === false
                  ? []
                  : [
                      {
                        id: "is_paper",
                        label: "Environment",
                        value: paper,
                        onChange: setPaper,
                        options: [
                          { label: "All environments", value: "" },
                          {
                            label:
                              props.presentation?.environments?.paper ??
                              "Paper",
                            value: "true",
                          },
                          {
                            label:
                              props.presentation?.environments?.live ?? "Live",
                            value: "false",
                          },
                        ],
                      },
                    ]),
              ]}
            />
          ) : allowAdd ? (
            <Button type="button" onClick={newAccount}>
              Register account
            </Button>
          ) : (
            <p role="status">
              This connector does not expose an account list or registration.
            </p>
          )}
        </div>
      </ApplicationPageStack>
    </ApplicationPage>
  );
}
