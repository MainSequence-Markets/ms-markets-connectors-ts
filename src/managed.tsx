import { useState, type ReactNode } from "react";
import {
  Button,
  Field,
  Input,
  Label,
} from "@dev-mainsequence/command-center-sdk/controls";
import { ApplicationCard } from "@dev-mainsequence/command-center-sdk/layout";
import type {
  Account,
  AccountCapabilities,
  AccountKeyRequest,
  AccountPatch,
  ManagedRegistration,
  RegistrationReview,
} from "./contracts.js";
import { isPendingRequest, validKeys, type ConnectorClient } from "./client.js";
import { useAccountAction } from "./session.js";
import type { RegistrationAdapter } from "./registration.js";

type Keys = { api_key: string; secret_key: string };
type Draft = Keys & { name: string; environment: "paper" | "live" };
export interface ManagedAccountOptions {
  paperLabel: string;
  liveLabel: string;
  help?: ReactNode;
  review?: (summary: RegistrationReview) => ReactNode;
  rejectedCode?: string;
  rejectionMessage?: (environment: "paper" | "live") => string;
  agentName?: string;
  rotationLabels?: { api_key: string; secret_key: string };
  deleteLabel?: string;
  ownershipError?: string;
  deletionReceipt?: (
    result: import("./contracts.js").AccountDeleted,
  ) => ReactNode;
}
const blank = { api_key: "", secret_key: "" };
function credentials({ api_key, secret_key }: Keys) {
  return {
    source: "managed" as const,
    api_key: api_key.trim(),
    secret_key: secret_key.trim(),
  };
}
function KeyFields({
  value,
  labels,
  change,
  disabled,
}: {
  labels?: ManagedAccountOptions["rotationLabels"];
  value: Keys;
  change: (value: Keys) => void;
  disabled: boolean;
}) {
  return (
    <>
      {(["api_key", "secret_key"] as const).map((field) => (
        <Field
          key={field}
          label={
            labels?.[field] ?? (field === "api_key" ? "API key" : "Secret key")
          }
        >
          <Input
            type="password"
            autoComplete="off"
            spellCheck={false}
            disabled={disabled}
            value={value[field]}
            onChange={(event) =>
              change({ ...value, [field]: event.target.value })
            }
          />
        </Field>
      ))}
    </>
  );
}
const issue = "The API key and the secret key must be different values.";
function rejection(
  options: ManagedAccountOptions,
  error: unknown,
  environment: "paper" | "live",
) {
  if (
    options.rejectedCode &&
    error &&
    typeof error === "object" &&
    "code" in error &&
    error.code === options.rejectedCode
  )
    return (
      options.rejectionMessage?.(environment) ??
      "The provider rejected the credentials. Check the market, environment and key permissions."
    );
}

export function managedRegistration(
  options: ManagedAccountOptions,
  request?: AccountKeyRequest,
): RegistrationAdapter<Draft> {
  const valid = (draft: Draft) =>
    !request ||
    (isPendingRequest(request) &&
      request.action === "register" &&
      draft.environment === request.environment &&
      (!request.account_name || draft.name.trim() === request.account_name));
  return {
    initial: () => ({
      ...blank,
      name: request?.account_name ?? "",
      environment: request?.environment ?? "paper",
    }),
    Fields: ({ value, onChange, disabled }) => (
      <>
        {options.help}
        {request && options.agentName && (
          <p>
            When you confirm, this completes your {options.agentName}&apos;s
            request.
          </p>
        )}
        <Field label="Account name">
          <Input
            value={value.name}
            maxLength={255}
            disabled={disabled || Boolean(request?.account_name)}
            onChange={(event) =>
              onChange({ ...value, name: event.target.value })
            }
          />
        </Field>
        <Label className="msc-environment">
          Environment
          <select
            value={value.environment}
            disabled={disabled || !!request}
            onChange={(event) =>
              onChange({
                ...value,
                ...blank,
                environment: event.target.value === "live" ? "live" : "paper",
              })
            }
          >
            <option value="paper">{options.paperLabel}</option>
            <option value="live">{options.liveLabel}</option>
          </select>
        </Label>
        <KeyFields
          value={value}
          disabled={disabled}
          change={(keys) => onChange({ ...value, ...keys })}
        />
        {value.api_key && value.secret_key && !validKeys(value) && (
          <p role="alert">{issue}</p>
        )}
      </>
    ),
    validate: (draft) =>
      !valid(draft)
        ? "Key request unavailable."
        : !draft.name.trim()
          ? "Enter an account name."
          : !validKeys(draft)
            ? issue
            : undefined,
    request: (draft): ManagedRegistration => ({
      environment: draft.environment,
      account_name: draft.name.trim(),
      credentials: credentials(draft),
      ...(request ? { key_request_uid: request.uid } : {}),
    }),
    alwaysShowConfirmation: true,
    canReview: (draft) =>
      valid(draft) && Boolean(draft.name.trim()) && validKeys(draft),
    canConfirm: valid,
    matchesReview: (draft, summary) =>
      summary.is_paper === (draft.environment === "paper"),
    environmentLabel: (paper) =>
      paper ? options.paperLabel : options.liveLabel,
    errorMessage: (error, _commit, draft) =>
      rejection(options, error, draft.environment),
    review: (summary) => (
      <>
        <p>
          Account number · {summary.account_number ?? "—"} ·{" "}
          {summary.status ?? "—"}
        </p>
        <p>
          Equity · {summary.equity ?? "—"} · Cash · {summary.cash ?? "—"}
        </p>
        {!!summary.cash_asset_identifiers_to_ensure?.length && (
          <p>
            Cash assets ·{" "}
            {summary.cash_asset_identifiers_to_ensure.map((id, index) => (
              <span key={id}>
                {index > 0 && ", "}
                <span>{id}</span>
              </span>
            ))}
          </p>
        )}
        {options.review?.(summary)}
      </>
    ),
  };
}

export interface EditProps {
  account: Account;
  client: ConnectorClient;
  features: AccountCapabilities;
  options: ManagedAccountOptions;
  request?: AccountKeyRequest;
  close: () => void;
  saved: (message: string) => void;
}

export function AccountEditor({
  account,
  client,
  features,
  options,
  request,
  close,
  saved,
}: EditProps) {
  const [name, setName] = useState(account.account_name);
  const [enabled, setEnabled] = useState(account.account_is_active);
  const [keys, setKeys] = useState(blank);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const perform = useAccountAction();
  const rotate = features.rotate && account.credential_source !== "none";
  const changingKeys = Boolean(keys.api_key || keys.secret_key);
  const changes: AccountPatch = {};
  if (!request && features.edit && name.trim() !== account.account_name)
    changes.account_name = name.trim();
  if (!request && features.activate && enabled !== account.account_is_active)
    changes.account_is_active = enabled;
  const canSave =
    name.trim() &&
    (Object.keys(changes).length || (rotate && changingKeys)) &&
    (!changingKeys || validKeys(keys)) &&
    (!request || (changingKeys && rotate));
  function submit() {
    if (!canSave || busy) return;
    if (
      request &&
      (!isPendingRequest(request) ||
        request.action !== "rotate" ||
        request.account_uid !== account.account_uid ||
        account.is_paper !== (request.environment === "paper"))
    ) {
      setError("Key request unavailable.");
      return;
    }
    if (rotate && changingKeys) {
      changes.credentials = credentials(keys);
      if (request) changes.key_request_uid = request.uid;
    }
    setBusy(true);
    setError("");
    void perform(
      async (signal) => {
        try {
          const updated = await client.update(
            account.account_uid,
            changes,
            signal,
          );
          if (!signal.aborted) saved("Updated " + updated.account_name + ".");
        } catch (err) {
          if (!signal.aborted)
            setError(
              rejection(options, err, account.is_paper ? "paper" : "live") ??
                "Update not confirmed. Check the account before retrying.",
            );
        }
      },
      () => setError("Account update unavailable."),
      () => setBusy(false),
    );
  }
  return (
    <ApplicationCard
      header={<h2>{request ? "Rotate keys" : "Edit account registration"}</h2>}
    >
      <form
        className="msc-fields workflow-form"
        autoComplete="off"
        onSubmit={(event) => {
          event.preventDefault();
          submit();
        }}
      >
        <Field label="Account name">
          <Input
            maxLength={255}
            value={name}
            disabled={busy || !features.edit || !!request}
            onChange={(event) => setName(event.target.value)}
          />
        </Field>
        <p>{account.is_paper ? options.paperLabel : options.liveLabel}</p>
        {features.activate && !request && (
          <label className="msc-active">
            <input
              type="checkbox"
              checked={enabled}
              disabled={busy}
              onChange={(e) => setEnabled(e.target.checked)}
            />{" "}
            Active
          </label>
        )}
        {rotate && (
          <>
            <h3>Rotate credentials</h3>
            {options.help}
            {!account.credentials_stored && (
              <p>
                This account&apos;s keys were removed. Scheduled runs on it fail
                until you enter new keys here.
              </p>
            )}
            <p>
              {request
                ? "Enter the new API key and secret key to complete the request."
                : "Leave both fields empty to keep the current credentials."}
            </p>
            <KeyFields
              labels={options.rotationLabels}
              value={keys}
              change={(next) => {
                setKeys(next);
                setError("");
              }}
              disabled={busy}
            />
            {changingKeys && !validKeys(keys) && (
              <p role="status">
                {keys.api_key && keys.secret_key
                  ? issue
                  : "Enter both the new API key and the new secret key."}
              </p>
            )}
          </>
        )}
        {!request && !changingKeys && !Object.keys(changes).length && (
          <p role="status">No changes to save.</p>
        )}
        {error && <p role="alert">{error}</p>}
        <div className="msc-actions">
          <Button type="submit" variant="primary" disabled={!canSave || busy}>
            Save changes
          </Button>
          <Button type="button" onClick={close} disabled={busy}>
            Cancel edit
          </Button>
        </div>
      </form>
    </ApplicationCard>
  );
}
