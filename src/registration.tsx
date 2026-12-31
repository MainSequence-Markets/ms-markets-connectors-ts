import {
  useEffect,
  useRef,
  useState,
  type ComponentType,
  type ReactNode,
} from "react";
import { Button } from "@dev-mainsequence/command-center-sdk/controls";
import { ApplicationCard } from "@dev-mainsequence/command-center-sdk/layout";
import { canRegister, type ConnectorClient } from "./client.js";
import type { Account, RegistrationReview } from "./contracts.js";

export interface RegistrationFields<Draft> {
  value: Draft;
  onChange: (next: Draft) => void;
  disabled: boolean;
}
export interface RegistrationAdapter<Draft extends object> {
  initial: () => Draft;
  Fields: ComponentType<RegistrationFields<Draft>>;
  /** Build only the provider-owned request fields. Never include caller identity. */
  request: (draft: Draft) => object;
  validate?: (draft: Draft) => string | undefined;
  review?: (summary: RegistrationReview) => ReactNode;
  blocked?: (summary: RegistrationReview) => boolean;
  matchesAccount?: (
    draft: Draft,
    summary: RegistrationReview,
    row: Account,
  ) => boolean;
  matchesReview?: (draft: Draft, summary: RegistrationReview) => boolean;
  canConfirm?: (draft: Draft) => boolean;
  environmentLabel?: (paper: boolean) => string;
  alwaysShowConfirmation?: boolean;
  canReview?: (draft: Draft) => boolean;
  errorMessage?: (
    error: unknown,
    commit: boolean,
    draft: Draft,
  ) => string | undefined;
}
export interface AccountRegistrationProps<Draft extends object> {
  client: ConnectorClient;
  adapter: RegistrationAdapter<Draft>;
  onRegistered: (account: Account) => void;
  onCancel: () => void;
}

export function AccountRegistration<Draft extends object>({
  client,
  adapter,
  onRegistered,
  onCancel,
}: AccountRegistrationProps<Draft>) {
  const [draft, setDraft] = useState(adapter.initial);
  const [plan, setPlan] = useState<RegistrationReview>();
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");
  const active = useRef<AbortController | null>(null);
  const reviewed = useRef<object | null>(null);
  const Fields = adapter.Fields;

  useEffect(
    () => () => {
      active.current?.abort();
      reviewed.current = null;
    },
    [],
  );
  function resetReview() {
    reviewed.current = null;
    setPlan(undefined);
    setError("");
  }
  function change(value: Draft) {
    active.current?.abort();
    active.current = null;
    setPending(false);
    resetReview();
    setDraft(value);
  }
  const allowed = plan && canRegister(plan) && !adapter.blocked?.(plan);
  async function perform(commit: boolean) {
    if (active.current || (commit && (!allowed || !reviewed.current))) return;
    const ctrl = new AbortController();
    active.current = ctrl;
    setPending(true);
    setError("");
    try {
      if (commit && adapter.canConfirm && !adapter.canConfirm(draft))
        throw new Error("Expired review.");
      if (!commit) {
        resetReview();
        const issue = adapter.validate?.(draft);
        if (issue) {
          setError(issue);
          return;
        }
        // Freeze the exact JSON for this review. A provider serializer runs only once.
        const body = JSON.parse(JSON.stringify(adapter.request(draft)));
        if (
          !body ||
          typeof body !== "object" ||
          Array.isArray(body) ||
          [
            "owner",
            "owner_uid",
            "owner_gateway_uid",
            "owner_user_uid",
            "user_uid",
          ].some((k) => k in body)
        ) {
          throw new Error("Invalid registration payload.");
        }
        const summary = await client.preflight(body, ctrl.signal);
        if (!ctrl.signal.aborted) {
          if (adapter.matchesReview && !adapter.matchesReview(draft, summary)) {
            setError("The review does not match the selected environment.");
            return;
          }
          reviewed.current = body;
          setPlan(summary);
        }
      } else {
        const row = await client.register(reviewed.current!, ctrl.signal);
        if (
          adapter.matchesAccount &&
          (!plan || !adapter.matchesAccount(draft, plan, row))
        )
          throw new Error("Inconsistent registration response.");
        if (!ctrl.signal.aborted) {
          resetReview();
          setDraft(adapter.initial());
          onRegistered(row);
        }
      }
    } catch (error) {
      if (!ctrl.signal.aborted) {
        resetReview();
        setError(
          adapter.errorMessage?.(error, commit, draft) ??
            (commit
              ? "Registration was not confirmed. Check the account list before retrying."
              : "Could not review this account. Check the fields and try again."),
        );
      }
    } finally {
      if (active.current === ctrl) {
        active.current = null;
        if (!ctrl.signal.aborted) setPending(false);
      }
    }
  }
  return (
    <ApplicationCard header={<h2>Register account</h2>}>
      <form
        className="msc-fields workflow-form"
        autoComplete="off"
        onSubmit={(e) => {
          e.preventDefault();
          void perform(false);
        }}
      >
        <Fields value={draft} onChange={change} disabled={pending} />
        {plan && (
          <div
            aria-live="polite"
            role="region"
            aria-label="Registration review"
          >
            <h3>Registration review</h3>
            <strong>{allowed ? "Ready" : "Blocked"}</strong>
            <p>
              {plan.account_unique_identifier} ·{" "}
              <span>
                {adapter.environmentLabel?.(plan.is_paper) ??
                  (plan.is_paper ? "Paper" : "Live")}
              </span>{" "}
              · {plan.would_write_holdings} holdings
            </p>
            {plan.unresolved_symbols.length > 0 && (
              <p role="alert">
                Unresolved assets ·{" "}
                {plan.unresolved_symbols.map((symbol, index) => (
                  <span key={index}>
                    {index > 0 && ", "}
                    <span>{symbol}</span>
                  </span>
                ))}
              </p>
            )}
            {plan.blockers?.map((message, i) => (
              <p key={i} role="alert">
                {message}
              </p>
            ))}
            {adapter.review?.(plan)}
            {!allowed && (
              <p role="alert">
                Registration is blocked. Review the account details.
              </p>
            )}
          </div>
        )}
        {error && <p role="alert">{error}</p>}
        <div className="msc-actions">
          <Button
            type="submit"
            variant={plan ? "secondary" : "primary"}
            disabled={
              pending || (adapter.canReview && !adapter.canReview(draft))
            }
          >
            Review registration
          </Button>
          {(plan || adapter.alwaysShowConfirmation) && (
            <Button
              variant="primary"
              type="button"
              disabled={pending || !allowed}
              onClick={() => void perform(true)}
            >
              Register account
            </Button>
          )}
          <Button
            variant="secondary"
            type="button"
            disabled={pending}
            onClick={() => {
              resetReview();
              setDraft(adapter.initial());
              onCancel();
            }}
          >
            Cancel
          </Button>
          {pending && <span role="status">Working…</span>}
        </div>
      </form>
    </ApplicationCard>
  );
}
