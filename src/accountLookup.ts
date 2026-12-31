import { useEffect, useMemo, useState } from "react";
import { createConnectorClient, type ApiTransport } from "./client.js";
import type { Account } from "./contracts.js";

/** Only read the account list for pickers. Holdings stay lazy in AccountWorkspace. */
export async function listAccountOptions(
  transport: ApiTransport,
  options: { active?: boolean; signal?: AbortSignal } = {},
): Promise<Account[]> {
  const client = createConnectorClient(transport);
  const items: Account[] = [];
  const pageSize = 100;
  for (let pageIndex = 0; ; pageIndex++) {
    options.signal?.throwIfAborted();
    const page = await client.accounts({
      pageIndex,
      pageSize,
      filters: { account_is_active: options.active },
      signal: options.signal,
    });
    options.signal?.throwIfAborted();
    items.push(...page.items);
    if (!page.pageInfo.hasNextPage) return items;
    if (
      page.items.length !== pageSize ||
      items.length >= page.pageInfo.totalItems
    )
      throw new Error("Invalid account pagination.");
  }
}

export function useAccountLookup(
  transport: ApiTransport,
  { active, enabled = true }: { active?: boolean; enabled?: boolean } = {},
) {
  const [result, setResult] = useState<{
    transport: ApiTransport;
    active?: boolean;
    items: Account[];
    error: string | null;
  }>();
  useEffect(() => {
    setResult(undefined);
    if (!enabled) return;
    const controller = new AbortController();
    const { signal } = controller;
    listAccountOptions(transport, { active, signal }).then(
      (items) => {
        if (!signal.aborted)
          setResult({ transport, active, items, error: null });
      },
      () => {
        if (!signal.aborted)
          setResult({
            transport,
            active,
            items: [],
            error: "Could not load accounts.",
          });
      },
    );
    return () => controller.abort();
  }, [transport, active, enabled]);
  const current =
    enabled && result?.transport === transport && result.active === active
      ? result
      : undefined;
  return useMemo(() => {
    const items = current?.items ?? [];
    return {
      items,
      byUid: new Map(items.map((item) => [item.account_uid, item])),
      error: current?.error ?? null,
      loading: enabled && !current,
    };
  }, [current, enabled]);
}
