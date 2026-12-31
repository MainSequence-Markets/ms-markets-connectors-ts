import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import {
  accountCapabilities,
  createConnectorClient,
  listAccountOptions,
  createDelegatedTransport,
  canRegister,
  canSync,
  trackSync,
} from "../dist/index.js";
import { checkProvider } from "../scripts/check-provider.mjs";

const account = "11111111-1111-4111-8111-111111111111";
const identifier = "22222222-2222-4222-8222-222222222222";
const snapshot = "33333333-3333-4333-8333-333333333333";
const now = "2026-07-14T12:15:33Z";
const queued = {
  action: "account_sync",
  operation_uid: identifier,
  request: { account_uid: account },
  status: "queued",
  current_step: null,
  steps: [{ key: "capture", label: "Capture", status: "pending" }],
  created_at: now,
  updated_at: now,
  poll_after_ms: 1,
};
const succeeded = {
  ...queued,
  status: "succeeded",
  completed_at: now,
  steps: [{ key: "capture", label: "Capture", status: "succeeded" }],
  result: {
    account_uid: account,
    time_index: now,
    holdings_set_uid: snapshot,
    holdings_rows: 0,
  },
};
const pageInfo = {
  totalItems: 0,
  pageIndex: 0,
  pageSize: 25,
  hasNextPage: false,
  hasPreviousPage: false,
};
function fixture(...rows) {
  const calls = [];
  const client = createConnectorClient({
    async request(path, init) {
      calls.push([path, init.method, init.body]);
      return rows.shift();
    },
  });
  return { calls, client };
}
test("delegated transport uses only the configured release and never exposes raw HTTP errors", async () => {
  const requests = [];
  const transport = createDelegatedTransport(
    {
      async fetchFastApi(request) {
        requests.push(request);
        return new Response("do not echo this", { status: 403 });
      },
    },
    "release",
  );
  for (const bad of [
    "https://unknown.example",
    "//bad",
    "/v1/../admin",
    "/v1/%2e%2e/access",
  ])
    await assert.rejects(transport.request(bad), /Invalid/);
  await assert.rejects(
    transport.request("/v1/accounts", {
      headers: { Authorization: "placeholder" },
    }),
    /Invalid/,
  );
  await assert.rejects(transport.request("/v1/accounts"), {
    message: "Connector request failed (HTTP 403).",
  });
  assert.deepEqual(requests, [
    { resourceReleaseUid: "release", path: "/v1/accounts" },
  ]);
});
test("exact capabilities override legacy mappings and absent API surfaces stay closed", () => {
  const catalog = {
    capabilities: [{ key: "accounts", actions: ["sync"], surfaces: ["api"] }],
  };
  const legacy = () => ({ list: true, register: true });
  assert.equal(accountCapabilities(catalog).sync, true);
  assert.equal(
    accountCapabilities({ ...catalog, accounts: {} }, legacy).list,
    false,
  );
  assert.equal(
    accountCapabilities(
      { capabilities: [], accounts: { register: true } },
      legacy,
    ).register,
    false,
  );
  assert.equal(accountCapabilities(catalog, legacy).register, true);
});
test("credential-free accounts can sync, inactive accounts and removed credentials cannot", () => {
  const row = {
    account_is_active: true,
    credential_source: "none",
    credentials_stored: false,
  };
  assert(canSync(row));
  assert(!canSync({ ...row, account_is_active: false }));
  assert(
    !canSync({
      ...row,
      credential_source: "managed",
      credentials_removed: true,
    }),
  );
  assert(!canRegister({ unresolved_symbols: [], allowed: false }));
  assert(
    !canRegister({ unresolved_symbols: [], blockers: ["missing permission"] }),
  );
});
test("query encoding preserves false and repeated asset filters", async () => {
  const empty = { items: [], pageInfo };
  const { client, calls } = fixture(empty, empty);
  await client.accounts({
    pageIndex: 2,
    pageSize: 25,
    filters: { account_is_active: false, is_paper: true },
    search: "a & b",
  });
  await client.holdings(account, true, {
    pageIndex: 0,
    pageSize: 25,
    filters: { asset_identifier: ["A", "B"] },
  });
  const params = new URLSearchParams(calls[0][0].split("?")[1]);
  assert.equal(params.get("active"), "false");
  assert.equal(params.get("offset"), "50");
  assert.equal(params.get("search"), "a & b");
  assert.deepEqual(
    new URLSearchParams(calls[1][0].split("?")[1]).getAll("asset_identifier"),
    ["A", "B"],
  );
});
test("cross-account rows, invalid credential states and mixed latest sets fail closed", async () => {
  const row = {
    time_index: now,
    account_uid: identifier,
    holdings_set_uid: snapshot,
    asset_identifier: "ETH",
    quantity: 1,
    direction: -1,
  };
  const other = { ...row, account_uid: account };
  const { client } = fixture(
    { items: [row], pageInfo },
    { items: [other, { ...other, holdings_set_uid: identifier }], pageInfo },
    {
      uid: account,
      account_uid: account,
      unique_identifier: "x",
      account_name: "bad",
      is_paper: true,
      account_is_active: true,
      network: "testnet",
      credential_source: "none",
      credentials_stored: true,
    },
  );
  for (let i = 0; i < 2; i++)
    await assert.rejects(
      client.holdings(account, false, { pageIndex: 0, pageSize: 25 }),
      /Mismatched/,
    );
  await assert.rejects(client.detail(account), /Incompatible/);
});
test("queue polling uses one bodyless POST and preserves a zero-row set", async () => {
  const { calls, client } = fixture(
    queued,
    { ...queued, status: "running" },
    succeeded,
  );
  const statuses = [];
  const result = await trackSync(client, await client.sync(account), {
    onProgress: (op) => statuses.push(op.status),
  });
  assert.deepEqual(statuses, ["queued", "running", "succeeded"]);
  assert.equal(result.result.holdings_set_uid, snapshot);
  assert.deepEqual(calls, [
    ["/v1/accounts/" + account + "/actions/sync", "POST", undefined],
    ...Array(2).fill(["/v1/operations/" + identifier, "GET", undefined]),
  ]);
});
test("a timeout or cancellation stops polling without issuing a second write", async () => {
  const { client, calls } = fixture(queued);
  const first = await client.sync(account);
  await assert.rejects(trackSync(client, first, { timeoutMs: 5 }), {
    name: "TimeoutError",
  });
  await assert.rejects(
    trackSync(client, first, { signal: AbortSignal.abort() }),
    { name: "AbortError" },
  );
  assert.equal(calls.length, 1);
});
test("explicit recovery is a separate bodyless endpoint", async () => {
  const { client, calls } = fixture(succeeded);
  await client.recover(account, identifier);
  assert.deepEqual(calls, [
    ["/v1/operations/" + identifier + "/actions/recover", "POST", undefined],
  ]);
});
test("invalid terminal, request, step and operation identities fail closed", async () => {
  const wrong = [
    { ...succeeded, result: null },
    { ...succeeded, completed_at: null },
    { ...succeeded, status: "failed" },
    { ...succeeded, request: { account_uid: snapshot } },
    { ...succeeded, result: { ...succeeded.result, account_uid: snapshot } },
    { ...succeeded, operation_uid: snapshot },
    { ...succeeded, steps: [] },
    { ...succeeded, steps: [...queued.steps, ...queued.steps] },
  ];
  for (const invalid of wrong)
    await assert.rejects(
      fixture(invalid).client.operation(account, identifier),
    );
});
test("provider check follows renamed OpenAPI references and catches nested drift", () => {
  const schema = JSON.parse(readFileSync("schemas/connector-v1.json"));
  const models = schema.components.schemas;
  models.Alias = models.AccountSyncOperation;
  for (const operation of Object.values(
    schema.paths["/v1/accounts/{account_uid}/actions/sync"].post.responses,
  )) {
    operation.content["application/json"].schema.$ref =
      "#/components/schemas/Alias";
  }
  assert.equal(checkProvider(schema, "reader"), 4);
  schema.components.schemas.AccountSyncResult.properties.holdings_rows.type =
    "string";
  assert.throws(() => checkProvider(schema, "reader"), /schema differs/);
});

test("managed profiles reject a scalar holdings filter and generic page items", () => {
  const schema = JSON.parse(readFileSync("schemas/connector-v1.json"));
  const history = schema.paths["/v1/accounts/{account_uid}/holdings"].get;
  const filter = history.parameters.find((p) => p.name === "asset_identifier");
  assert.equal(filter.schema.type, "array");
  assert.equal(filter.explode, true);
  schema.components.schemas.ConnectorConfiguration.properties.migrated_market_data_profiles =
    {
      type: "array",
      items: { type: "string" },
    };
  // A managed venue returns broker accounts and accepts managed credentials.
  for (const method of [
    schema.paths["/v1/accounts"].post,
    schema.paths["/v1/accounts/{account_uid}"].get,
    schema.paths["/v1/accounts/{account_uid}"].patch,
  ]) {
    const response = method.responses[200] ?? method.responses[201];
    response.content["application/json"].schema.$ref =
      "#/components/schemas/AccountResponse";
  }
  for (const path of ["/v1/accounts", "/v1/accounts/registration/preflight"])
    schema.paths[path].post.requestBody.content["application/json"].schema = {
      $ref: "#/components/schemas/ManagedRegistration",
    };
  assert.equal(checkProvider(schema, "alpaca"), 20);
  const config = schema.components.schemas.ConnectorConfiguration.properties;
  delete config.account_access;
  const wallet = schema.components.schemas.AddressAccountResponse.properties;
  delete wallet.address;
  delete wallet.api_wallet_address;
  const review = schema.components.schemas.RegistrationReview.properties;
  delete review.network;
  delete review.address;
  for (const profile of ["alpaca", "binance"]) {
    assert.equal(checkProvider(schema, profile), 20);
  }
  config.account_access = { type: "string" };
  assert.throws(() => checkProvider(schema, "binance"), assert.AssertionError);
  delete config.account_access;
  wallet.address = { type: "integer" };
  assert.throws(
    () => checkProvider(schema, "alpaca"),
    /accounts response differs at items/,
  );
  delete wallet.address;
  review.network = { type: "integer" };
  assert.throws(
    () => checkProvider(schema, "binance"),
    /preflight response differs at network/,
  );
  delete review.network;
  const original = filter.schema;
  filter.schema = { type: "string" };
  assert.throws(
    () => checkProvider(schema, "alpaca"),
    /repeated asset_identifier/,
  );
  filter.schema = original;
  schema.components.schemas.HoldingsPage.properties.items.items = {};
  assert.throws(
    () => checkProvider(schema, "binance"),
    /response differs at items/,
  );
});

test("account pickers follow validated pages and preserve filters and account identities", async () => {
  const items = Array.from({ length: 101 }, (_, index) => ({
    uid: "row-" + index,
    account_uid: "account-" + index,
    account_name: "Paper " + index,
    unique_identifier: "id-" + index,
    is_paper: true,
    account_is_active: true,
  }));
  const offsets = [];
  const transport = {
    async request(path) {
      const url = new URL(path, "https://example.test");
      assert.equal(url.pathname, "/v1/accounts");
      assert.equal(url.searchParams.get("active"), "true");
      assert.equal(url.searchParams.get("ordering"), "account_name");
      const offset = Number(url.searchParams.get("offset"));
      offsets.push(offset);
      return {
        items: items.slice(offset, offset + 100),
        pageInfo: {
          ...pageInfo,
          totalItems: 101,
          pageSize: 100,
          pageIndex: offset / 100,
          hasNextPage: offset === 0,
          hasPreviousPage: offset > 0,
        },
      };
    },
  };
  const rows = await listAccountOptions(transport, { active: true });
  assert.equal(rows[100].account_uid, "account-100");
  assert.deepEqual(offsets, [0, 100]);
  await assert.rejects(
    listAccountOptions({
      request: async () => ({
        items: [],
        pageInfo: { ...pageInfo, hasNextPage: true },
      }),
    }),
    /pagination/,
  );
  const ctrl = new AbortController();
  ctrl.abort();
  await assert.rejects(listAccountOptions(transport, { signal: ctrl.signal }), {
    name: "AbortError",
  });
  assert.equal(offsets.length, 2);
});
