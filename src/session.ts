import type { ApiTransport } from "./client.js";
import type { ConnectorConfiguration } from "./contracts.js";
import { useEffect, useRef } from "react";

/** Changes to any authority or market boundary must remount the account workspace. */
export function connectorSessionKey(input: {
  provider: string;
  market: string;
  release: string;
  user: string;
  tenant?: string;
  network?: string;
}) {
  if (
    ![input.provider, input.market, input.release, input.user].every((v) =>
      v?.trim(),
    )
  )
    throw new Error("Incomplete connector session.");
  return JSON.stringify([
    input.provider,
    input.market,
    input.release,
    input.user,
    input.tenant ?? "",
    input.network ?? "",
  ]);
}

export function requireMarket(
  configuration: ConnectorConfiguration,
  family: string,
  paperEnvironment: string,
) {
  if (
    !family ||
    !paperEnvironment ||
    configuration.account_family !== family ||
    configuration.paper_environment !== paperEnvironment
  )
    throw new Error(
      "The API did not confirm the selected market and environment. Registration is disabled.",
    );
}

/** Retire outstanding requests when the authorized session changes. No write retries. */
export function sessionTransport(
  transport: ApiTransport,
  session: AbortSignal,
): ApiTransport {
  return {
    request(path, init) {
      session.throwIfAborted();
      const signal = init?.signal
        ? AbortSignal.any([session, init.signal])
        : session;
      return transport.request(path, { ...init, signal }).then((value) => {
        signal.throwIfAborted();
        return value;
      });
    },
  };
}

/** A form can have only one mutation in flight, including during rapid double clicks. */
export function useAccountAction() {
  const active = useRef<AbortController | null>(null);
  useEffect(
    () => () => {
      active.current?.abort();
      active.current = null;
    },
    [],
  );
  return async (
    run: (signal: AbortSignal) => Promise<void>,
    failure: (error: unknown) => void,
    settled: () => void,
  ) => {
    if (active.current) return;
    const controller = (active.current = new AbortController());
    try {
      await run(controller.signal);
    } catch (error) {
      if (!controller.signal.aborted) failure(error);
    } finally {
      if (active.current === controller) {
        active.current = null;
        settled();
      }
    }
  };
}
