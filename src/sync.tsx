import { useEffect, useRef, useState } from "react";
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
      if (!ctrl.signal.aborted) onSettled?.(finished);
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
      {error && <p role="alert">{error}</p>}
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
                · {result.holdings_rows} rows · {result.time_index}
              </p>
              {result.holdings_set_uid && (
                <p>
                  Holdings set <code>{result.holdings_set_uid}</code>
                </p>
              )}
              {deferred ? (
                <p>Allocation deferred · {deferred.message}</p>
              ) : (
                result.allocation_applied && <p>Allocation applied</p>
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
