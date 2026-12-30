import { type ReactNode, useEffect, useRef, useState } from "react";
import { Button } from "@dev-mainsequence/command-center-sdk/controls";
import {
  canSync,
  terminal,
  trackSync,
  type ConnectorClient,
} from "./client.js";
import type { Account, AccountSyncOperation } from "./contracts.js";

export interface AccountSyncProps {
  account: Account;
  client: ConnectorClient;
  feedback?: (state: {
    pending: boolean;
    error?: string;
    dismiss: () => void;
  }) => ReactNode;
  onSettled?: (op: AccountSyncOperation) => void;
  /** Recovery is a separate, explicit action with a provider-defined eligibility policy. */
  canRecover?: (op: AccountSyncOperation) => boolean;
}
export function AccountSync(props: AccountSyncProps) {
  return <SyncSession key={props.account.account_uid} {...props} />;
}
function SyncSession({
  account,
  client,
  onSettled,
  feedback,
  canRecover,
}: AccountSyncProps) {
  const [op, setOperation] = useState<AccountSyncOperation>();
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");
  const active = useRef<AbortController | null>(null);
  useEffect(
    () => () => {
      active.current?.abort();
    },
    [],
  );
  async function run(mode: "sync" | "resume" | "recover") {
    if (active.current) return;
    const ctrl = new AbortController();
    active.current = ctrl;
    setPending(true);
    setError("");
    if (mode === "sync") setOperation(undefined);
    const uid = account.account_uid;
    try {
      const first =
        mode === "sync"
          ? await client.sync(uid, ctrl.signal)
          : mode === "recover"
            ? await client.recover(uid, op!.operation_uid, ctrl.signal)
            : await client.operation(uid, op!.operation_uid, ctrl.signal);
      const finished = await trackSync(client, first, {
        signal: ctrl.signal,
        onProgress: setOperation,
      });
      if (!ctrl.signal.aborted) {
        onSettled?.(finished);
        if (feedback && finished.status === "failed")
          setError(
            finished.error?.message || "The account did not finish syncing.",
          );
      }
    } catch {
      if (!ctrl.signal.aborted)
        setError(
          "Sync could not be confirmed. Check the operation before starting another sync.",
        );
    } finally {
      active.current = null;
      if (!ctrl.signal.aborted) setPending(false);
    }
  }
  const result = op?.result;
  const deferred = result?.allocation_deferred;
  const captured = op?.steps.some(
    (step) => step.key === "capture_holdings" && step.status === "succeeded",
  );
  const unfinished = op && !terminal(op);
  return (
    <section aria-label="Account synchronization" aria-live="polite">
      <div className="msc-actions">
        {unfinished ? (
          <Button
            type="button"
            disabled={pending}
            onClick={() => void run("resume")}
          >
            Check operation
          </Button>
        ) : (
          <Button
            variant="primary"
            type="button"
            disabled={pending || !canSync(account)}
            onClick={() => void run("sync")}
          >
            Sync holdings
          </Button>
        )}
        {op?.status === "failed" && canRecover?.(op) && (
          <Button
            type="button"
            disabled={pending || !canSync(account)}
            onClick={() => void run("recover")}
          >
            Recover operation
          </Button>
        )}
        {pending && <span role="status">Syncing holdings…</span>}
      </div>
      {feedback
        ? feedback({ pending, error, dismiss: () => setError("") })
        : error && <p role="alert">{error}</p>}
      {op && (
        <>
          <p>
            Sync {op.status} · <code>{op.operation_uid}</code>
          </p>
          {op.status === "failed" && (
            <p role="alert">
              Sync failed.{" "}
              {captured &&
                "Holdings were captured before a later step failed. Check the latest snapshot."}{" "}
              {op.error?.code}
            </p>
          )}
          {result && (
            <>
              <p>
                {result.holdings_set_uid
                  ? "Snapshot saved"
                  : "No published snapshot"}{" "}
                · {result.holdings_rows}{" "}
                {result.holdings_rows === 1 ? "row" : "rows"} ·{" "}
                {result.time_index}
              </p>
              {result.holdings_set_uid && (
                <p>
                  Holdings set <code>{result.holdings_set_uid}</code>
                </p>
              )}
              {deferred ? (
                <>
                  <p>Allocation deferred · {deferred.message}</p>
                  <ul>
                    {deferred.portfolios?.map((portfolio) => (
                      <li key={portfolio.portfolio_uid}>
                        {portfolio.portfolio_uid} ·{" "}
                        {portfolio.first_rebalance_at ?? "No date available"} ·{" "}
                        {portfolio.recorded
                          ? "Recorded"
                          : "Pending first rebalance"}
                      </li>
                    ))}
                  </ul>
                </>
              ) : result.allocation_applied ? (
                <p>Allocation applied</p>
              ) : (
                feedback && <p>No new allocation.</p>
              )}
            </>
          )}
          <details open={!!unfinished}>
            <summary>Sync steps · {op.status}</summary>
            <ol>
              {op.steps.map((s, i) => (
                <li key={i}>
                  {s.label} · {s.status} {s.message}
                </li>
              ))}
            </ol>
          </details>
        </>
      )}
    </section>
  );
}
