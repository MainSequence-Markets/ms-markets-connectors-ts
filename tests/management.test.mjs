import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import {
  accountCapabilities,
  createConnectorClient,
  connectorSessionKey,
  sessionTransport,
  managedRegistration,
  managedBrokerCapabilities,
  requireMarket,
  requestWithStartupRetry,
} from "../dist/index.js";

const uid = "demo";
const account = {
  uid,
  account_uid: uid,
  unique_identifier: uid,
  account_name: "Demo",
  is_paper: true,
  account_is_active: true,
  credentials_stored: true,
  credential_source: "managed",
};
const fixture = JSON.parse(
  readFileSync(new URL("./alpaca-discovery.json", import.meta.url)),
);
const credentials = {
  source: "managed",
  api_key: "example",
  secret_key: "different",
};
const review = {
  account_uid: uid,
  allowed: true,
  blockers: [],
  warnings: [],
  portfolio_count: 1,
  signal_definition_count: 2,
  ended_portfolio_count: 0,
  bars_feed_count: 3,
};
const request = {
  uid: "key-request",
  account_uid: null,
  account_name: "Demo",
  environment: "paper",
  action: "register",
  status: "pending",
  completed_at: null,
  created_at: "2026-03-01T10:00:00Z",
  expires_at: "2099-01-01T00:00:00Z",
};

function server(...responses) {
  const calls = [];
  const client = createConnectorClient({
    async request(path, init) {
      calls.push([path, init.method, init.body && JSON.parse(init.body)]);
      return responses.shift();
    },
  });
  return { calls, client };
}

test("explicit restrictions override legacy management and discovery only allows known actions", async () => {
  const flags = accountCapabilities(
    { ...fixture.capabilities, accounts: { list: true } },
    () => ({ delete: true, rotate: true }),
  );
  assert.equal(flags.delete, false);
  assert.equal(flags.rotate, false);
  const discovery = structuredClone(fixture.accounts);
  const { client } = server(discovery, discovery, discovery);
  const actions = async (f) =>
    (
      await client.discovery("discovery", undefined, undefined, f)
    ).bulk_actions.map((a) => a.id);
  assert.deepEqual(await actions(flags), []);
  assert.deepEqual(
    await actions({ ...flags, bulk_capture: true, bulk_remove_keys: true }),
    ["capture-holdings"],
  );
  discovery.bulk_actions[0].preflight_endpoint = "/v1/other";
  assert.deepEqual(
    await actions({
      ...flags,
      bulk_capture: true,
      bulk_remove_keys: true,
      remove_keys: true,
    }),
    ["remove-keys"],
  );
});

test("patch has no owner, empty changes, partial or repeated credentials", async () => {
  const { client, calls } = server(account, {
    ...account,
    account_uid: "other",
  });
  for (const patch of [
    {},
    { owner: "bad" },
    { account_is_active: null },
    { account_name: " " },
    { key_request_uid: "r" },
    { credentials: { api_key: "partial" } },
    { credentials: { ...credentials, secret_key: "example" } },
  ])
    await assert.rejects(client.update(uid, patch), /Invalid account/);
  assert.equal(calls.length, 0);
  await client.update(uid, { account_is_active: false });
  assert.deepEqual(calls[0], [
    "/v1/accounts/demo",
    "PATCH",
    { account_is_active: false },
  ]);
  await assert.rejects(client.update(uid, { credentials }), /Mismatched/);
  assert.equal(calls.length, 2);
});

test("removal and deletion require distinct confirmations and matching receipts", async () => {
  const { client, calls } = server(
    { account_uid: "other", keys_removed: true },
    review,
    {
      account_uid: uid,
      deleted: true,
      ended_portfolio_count: 1,
      kept_portfolio_uids: [],
      kept_signal_uids: [],
      deleted_portfolio_uids: [],
      deleted_signal_uids: [],
    },
  );
  await assert.rejects(client.removeKeys(uid, "DELETE"));
  await assert.rejects(client.deleteAccount(uid, review, "REMOVE"));
  for (const change of [
    { account_uid: "other" },
    { allowed: false },
    { blockers: ["open"] },
  ])
    await assert.rejects(
      client.deleteAccount(uid, { ...review, ...change }, "DELETE"),
    );
  assert.equal(calls.length, 0);
  await assert.rejects(client.removeKeys(uid, "REMOVE"), /unconfirmed/);
  await client.deleteAccount(uid, await client.deletionReview(uid), "DELETE");
  assert.deepEqual(calls, [
    ["/v1/accounts/demo/actions/remove-keys", "POST", undefined],
    ["/v1/accounts/demo/actions/delete/preflight", "POST", undefined],
    ["/v1/accounts/demo?confirm=DELETE%20demo", "DELETE", undefined],
  ]);
});

test("expired, mismatched and cancelled requests cannot open credential entry", async () => {
  const expired = { ...request, expires_at: "2001-01-01T00:00:00Z" };
  const cancelled = { ...request, status: "cancelled" };
  const { client } = server(
    { items: [request, expired, cancelled] },
    expired,
    request,
    cancelled,
  );
  assert.deepEqual(await client.keyRequests(), [request]);
  await assert.rejects(client.keyRequest(request.uid), /unavailable/);
  await assert.rejects(client.keyRequest("other"), /unavailable/);
  assert.deepEqual(await client.cancelRequest(request.uid), cancelled);
  const adapter = managedRegistration(
    { paperLabel: "Demo", liveLabel: "Live" },
    request,
  );
  const draft = { ...adapter.initial(), ...credentials };
  assert.equal(adapter.canConfirm(draft), true);
  assert.equal(adapter.canConfirm({ ...draft, environment: "live" }), false);
  assert.equal(adapter.matchesReview(draft, { is_paper: false }), false);
  assert.equal(adapter.request(draft).key_request_uid, request.uid);
});

test("a retired session rejects stale results even when transport ignores abort", async () => {
  const scope = {
    provider: "binance",
    market: "spot",
    user: "a",
    release: "first",
  };
  for (const field of ["user", "market", "release", "tenant", "network"])
    assert.notEqual(
      connectorSessionKey(scope),
      connectorSessionKey({ ...scope, [field]: "second" }),
    );
  assert.throws(() => connectorSessionKey({ ...scope, user: "" }));
  const config = { account_family: "usdm", paper_environment: "binance_demo" };
  assert.throws(() => requireMarket(config, "spot", "binance_demo"));
  assert.throws(() => requireMarket(config, "usdm", "other"));
  requireMarket(config, "usdm", "binance_demo");
  const controller = new AbortController();
  const client = createConnectorClient(
    sessionTransport({ request: async () => account }, controller.signal),
  );
  const pending = client.detail(uid);
  controller.abort();
  await assert.rejects(pending, { name: "AbortError" });
  await assert.rejects(client.detail(uid), { name: "AbortError" });
});

test("only explicitly retryable GET startup errors are retried, cancellation stops waiting", async () => {
  let sends = 0;
  const starting = async () => {
    sends++;
    return Response.json(
      { detail: { code: "dependency_starting", retryable: true } },
      { status: 503, headers: { "retry-after": "0" } },
    );
  };
  for (const method of ["POST", "PATCH", "DELETE"])
    assert.equal(
      (await requestWithStartupRetry(starting, { method })).status,
      503,
    );
  assert.equal(sends, 3);
  assert.equal(
    (
      await requestWithStartupRetry(() =>
        sends === 3 ? starting() : Promise.resolve(new Response()),
      )
    ).status,
    200,
  );
  assert.equal(sends, 4);
  const abort = new AbortController();
  const pending = requestWithStartupRetry(starting, { signal: abort.signal });
  setTimeout(() => abort.abort(), 15);
  await assert.rejects(pending, { name: "AbortError" });
  assert.equal(sends, 5);
});

test("managed broker verbs require an API surface and never override explicit flags", () => {
  const make = (key, actions) => ({ key, actions, surfaces: ["api"] });
  const accounts = make("accounts", [
    "plan registration",
    "register",
    "list",
    "update",
    "sync holdings",
    "remove",
  ]);
  const holdings = make("holdings", ["list"]);
  const catalog = { capabilities: [accounts, holdings] };
  const model = accountCapabilities(catalog, managedBrokerCapabilities);
  for (const key of [
    "list",
    "detail",
    "history",
    "latest",
    "sync",
    "rotate",
    "delete",
    "bulk_remove_keys",
    "key_requests",
  ])
    assert.equal(model[key], true, key);
  assert.equal(
    accountCapabilities({ ...catalog, accounts: {} }, managedBrokerCapabilities)
      .list,
    false,
  );
  assert.equal(
    accountCapabilities({ capabilities: [accounts] }, managedBrokerCapabilities)
      .history,
    false,
  );
  accounts.surfaces = ["cli"];
  assert.equal(
    accountCapabilities(catalog, managedBrokerCapabilities).delete,
    false,
  );
});

test("a reader's restrictions leave the same catalog available to other applications", () => {
  const catalog = {
    capabilities: [{ key: "accounts", actions: [], surfaces: ["api"] }],
    accounts: {
      list: true,
      sync: true,
      bulk_capture: true,
      bulk_remove_keys: true,
      remove_keys: true,
    },
  };
  const reader = accountCapabilities(catalog, undefined, [
    "bulk_capture",
    "bulk_remove_keys",
    "remove_keys",
  ]);
  assert.equal(reader.sync, true);
  assert.equal(reader.register, false);
  assert.equal(reader.bulk_capture, false);
  assert.equal(reader.bulk_remove_keys, false);
  const broker = accountCapabilities(catalog);
  assert.equal(broker.bulk_capture, true);
  assert.equal(broker.bulk_remove_keys, true);
});
