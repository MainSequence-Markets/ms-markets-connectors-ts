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
          reviewed.current = body;
          setPlan(summary);
        }
      } else {
        const row = await client.register(reviewed.current!, ctrl.signal);
        if (!ctrl.signal.aborted) {
          resetReview();
          setDraft(adapter.initial());
          onRegistered(row);
        }
      }
    } catch {
      if (!ctrl.signal.aborted) {
        resetReview();
        setError(
          commit
            ? "Registration was not confirmed. Check the account list before retrying."
            : "Could not review this account. Check the fields and try again.",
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
        className="msc-fields"
        autoComplete="off"
        onSubmit={(e) => {
          e.preventDefault();
          void perform(false);
        }}
      >
        <Fields value={draft} onChange={change} disabled={pending} />
        {plan && (
          <div aria-live="polite">
            <h3>Registration review</h3>
            <p>
              {plan.account_unique_identifier} ·{" "}
              {plan.is_paper ? "Paper" : "Live"} · {plan.would_write_holdings}{" "}
              holdings
            </p>
            {plan.unresolved_symbols.length > 0 && (
              <p role="alert">
                Unresolved assets · {plan.unresolved_symbols.join(", ")}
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
            disabled={pending}
          >
            Review registration
          </Button>
          {plan && (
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
