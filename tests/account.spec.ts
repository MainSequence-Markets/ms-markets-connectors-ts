import { expect, test, type Page } from "@playwright/test";
import discovery from "./alpaca-discovery.json" with { type: "json" };
const uid = "11111111-1111-4111-8111-111111111111";
const op = "22222222-2222-4222-8222-222222222222";
const set = "33333333-3333-4333-8333-333333333333";
const time = "2026-01-03T11:00:00Z";
const address = "0x" + "ab".repeat(20);
const account = {
  account_name: "Paper account",
  uid,
  account_uid: uid,
  unique_identifier: "PAPER__REF",
  account_is_active: true,
  is_paper: true,
  credential_source: "managed",
  credentials_stored: true,
  snapshot_time: time,
};
const pageOf = (...items: object[]) => ({
  items,
  pageInfo: {
    totalItems: items.length,
    pageSize: 25,
    pageIndex: 0,
    hasNextPage: false,
    hasPreviousPage: false,
  },
});
async function mount(
  page: Page,
  opts: { address?: boolean; partial?: boolean; failed?: boolean } = {},
) {
  const row = opts.address
    ? {
        ...account,
        network: "testnet",
        credential_source: "none",
        credentials_stored: false,
      }
    : account;
  let polls = 0;
  const calls: string[] = [];
  const bodies: unknown[] = [];
  const errors: string[] = [];
  page.on("pageerror", (err) => errors.push(err.message));
  await page.route("**/v1/**", async (route) => {
    const r = route.request(),
      path = new URL(r.url()).pathname.replace("/v1/", "");
    calls.push(r.method() + " " + path);
    const send = (json: unknown, status = 200) =>
      route.fulfill({ json, status });
    if (path === "project-state/capabilities") {
      if (opts.partial)
        return send({ ...discovery.capabilities, accounts: { sync: true } });
      return send(
        opts.address
          ? {
              ...discovery.capabilities,
              accounts: { list: true, register: true, sync: true },
            }
          : discovery.capabilities,
      );
    }
    if (path === "accounts/discovery") return send(discovery.accounts);
    if (path === "accounts" && r.method() === "GET") return send(pageOf(row));
    if (path === "accounts/registration/preflight") {
      const input = r.postDataJSON();
      bodies.push(input);
      return send({
        account_unique_identifier: "PAPER__REF",
        is_paper: true,
        would_write_holdings: 1,
        unresolved_symbols: input.account_name === "Blocked" ? ["UNKNOWN"] : [],
      });
    }
    if (path === "accounts" && r.method() === "POST") {
      bodies.push(r.postDataJSON());
      return send({ ...row, account_name: r.postDataJSON().account_name }, 201);
    }
    if (path === "accounts/" + uid) return send(row);
    if (path.startsWith("accounts/" + uid + "/holdings")) {
      const latest = path.includes("/latest");
      if (path.endsWith("discovery"))
        return send(latest ? discovery.latest : discovery.history);
      return send(
        polls && latest
          ? pageOf()
          : pageOf({
              time_index: time,
              account_uid: uid,
              asset_identifier: latest ? "ETH" : "OLD",
              quantity: 0.032,
              direction: -1,
              holdings_set_uid: set,
            }),
      );
    }
    const base = {
      operation_uid: op,
      action: "account_sync",
      request: { account_uid: uid },
      steps: [{ key: "capture_holdings", label: "Capture", status: "pending" }],
      current_step: null,
      created_at: time,
      updated_at: time,
      poll_after_ms: 100,
    };
    if (path === "accounts/" + uid + "/actions/sync") {
      expect(r.postData()).toBeNull();
      if (opts.failed)
        return send({
          ...base,
          status: "failed",
          completed_at: time,
          steps: [
            { key: "capture_holdings", label: "Capture", status: "succeeded" },
          ],
          error: { code: "allocation_failed", message: "allocation failed" },
        });
      return send({ ...base, status: "queued" }, 202);
    }
    if (path === "operations/" + op) {
      polls++;
      return send({
        ...base,
        status: "succeeded",
        steps: [
          { key: "capture_holdings", label: "Capture", status: "succeeded" },
        ],
        completed_at: time,
        result: {
          account_uid: uid,
          holdings_set_uid: set,
          time_index: time,
          holdings_rows: 0,
        },
      });
    }
    errors.push(path);
    return send({}, 404);
  });
  await page.goto("/tests/" + (opts.address ? "?address" : ""));
  return { calls, bodies, errors };
}
const click = (p: Page, name: string) =>
  p.getByRole("button", { name, exact: true }).click();
const selectAccount = async (page: Page) =>
  page.getByText("Paper account", { exact: true }).first().click();
test("Alpaca discovery, row detail, short, history, and queued flat sync", async ({
  page,
}) => {
  const { calls, errors } = await mount(page);
  await selectAccount(page);
  await expect(page.getByText("Short", { exact: true }).first()).toBeVisible();
  await click(page, "View holdings history");
  await expect(page.getByText("OLD", { exact: true }).first()).toBeVisible();
  await click(page, "Show latest holdings");
  await click(page, "Sync holdings");
  await expect(page.getByText(/Snapshot saved · 0 rows/)).toBeVisible();
  await expect(
    page.getByText("No position rows in this selection."),
  ).toBeVisible();
  expect(calls.filter((c) => c.startsWith("POST"))).toEqual([
    "POST accounts/" + uid + "/actions/sync",
  ]);
  expect(calls).toContain("GET operations/" + op);
  expect(errors).toEqual([]);
});
test("editing invalidates a reviewed request and unresolved assets prevent writes", async ({
  page,
}) => {
  const { bodies, errors } = await mount(page);
  await click(page, "Register account");
  await page.getByLabel("Account name", { exact: true }).fill("Blocked");
  await page.getByLabel("API key").fill("synthetic-key");
  await page.getByLabel("Secret key").fill("synthetic-secret");
  await click(page, "Review registration");
  await expect(
    page.getByRole("button", { name: "Register account" }),
  ).toBeDisabled();
  await page.getByLabel("Account name", { exact: true }).fill("Test");
  await expect(
    page.getByRole("button", { name: "Register account" }),
  ).toHaveCount(0);
  await click(page, "Review registration");
  await click(page, "Register account");
  await expect(page.getByText("Registered Test.")).toBeVisible();
  expect(bodies).toHaveLength(3);
  expect(bodies[1]).toEqual({
    account_name: "Test",
    environment: "paper",
    credentials: {
      source: "managed",
      api_key: "synthetic-key",
      secret_key: "synthetic-secret",
    },
  });
  expect(bodies[2]).toEqual(bodies[1]);
  await click(page, "Register account");
  await expect(page.getByLabel("Secret key")).toHaveValue("");
  expect(errors).toEqual([]);
});
test("keyless address registration and sync without unsupported account calls", async ({
  page,
}) => {
  const { calls, bodies, errors } = await mount(page, { address: true });
  await click(page, "Register account");
  await page.getByLabel("Account name", { exact: true }).fill("Reader");
  await page.getByLabel("Public address").fill(address);
  await click(page, "Review registration");
  await click(page, "Register account");
  await expect(page.getByText("Registered Reader.")).toBeVisible();
  expect(bodies[1]).toEqual({
    account_name: "Reader",
    network: "testnet",
    address,
  });
  await selectAccount(page);
  await click(page, "Sync holdings");
  await expect(page.getByText(/Snapshot saved/)).toBeVisible();
  expect(
    calls.some((c) => c.endsWith("/holdings/latest") || c.endsWith(uid)),
  ).toBe(false);
  expect(errors).toEqual([]);
});
test("failed sync over HTTP 200 preserves the successful capture warning", async ({
  page,
}) => {
  await mount(page, { failed: true });
  await selectAccount(page);
  await click(page, "Sync holdings");
  await expect(page.getByText(/Holdings were captured/)).toBeVisible();
});
test("sync-only catalog never fabricates a list or registration endpoint", async ({
  page,
}) => {
  const { calls } = await mount(page, { partial: true });
  await expect(page.getByText(/No account explorer/)).toBeVisible();
  expect(calls).toEqual(["GET project-state/capabilities"]);
});
