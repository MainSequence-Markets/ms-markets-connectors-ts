import test from "node:test";
import assert from "node:assert/strict";
import {
  addressRegistration,
  createConnectorClient,
  canSync,
} from "../dist/index.js";

const address = "0x" + "ab".repeat(20);
const agent = "0x" + "cd".repeat(20);
const draft = { account_name: "Watch", address, network: "testnet" };
const row = {
  ...draft,
  uid: "id",
  account_uid: "id",
  unique_identifier: "watch",
  account_is_active: true,
  credential_source: "none",
  is_paper: true,
  credentials_stored: false,
};
const review = {
  address,
  network: "testnet",
  is_paper: true,
  account_unique_identifier: "watch",
  credential_source: "none",
  would_write_holdings: 0,
};
test("watch registration excludes credentials and binds review and receipt to the selection", () => {
  const form = addressRegistration();
  assert.deepEqual(
    form.request({ ...draft, owner: "other", api_wallet_private_key: "x" }),
    draft,
  );
  assert.equal(form.validate(draft), undefined);
  assert.ok(form.validate({ ...draft, address: "0x" + "0".repeat(40) }));
  assert.equal(form.matchesReview(draft, review), true);
  assert.equal(form.matchesAccount(draft, review, row), true);
  for (const mismatch of [
    { address: agent },
    { network: "mainnet" },
    { is_paper: false },
    { credential_source: "managed" },
  ]) {
    assert.equal(form.matchesReview(draft, { ...review, ...mismatch }), false);
    assert.equal(
      form.matchesAccount(draft, review, { ...row, ...mismatch }),
      false,
    );
  }
  assert.equal(
    form.matchesAccount(draft, review, { ...row, unique_identifier: "other" }),
    false,
  );
});
test("wallet enrollment has a separate route and rejects a different account, network or agent", async () => {
  const input = {
    network: "testnet",
    address,
    api_wallet_address: agent,
    api_wallet_private_key: "a".repeat(64),
  };
  const saved = { ...row, api_wallet_address: agent };
  let response = saved,
    calls = 0;
  const client = createConnectorClient({
    async request(path, init) {
      calls++;
      assert.equal(path, "/v1/accounts/id/actions/enroll-api-wallet");
      assert.equal(init.method, "POST");
      assert.deepEqual(JSON.parse(init.body), input);
      return response;
    },
  });
  await assert.rejects(
    client.enrollApiWallet("id", { ...input, api_wallet_address: address }),
  );
  await assert.rejects(
    client.enrollApiWallet("id", {
      ...input,
      api_wallet_private_key: "invalid",
    }),
  );
  assert.equal(calls, 0);
  assert.equal(
    canSync(await client.enrollApiWallet("id", { ...input, owner: "other" })),
    true,
  );
  for (const change of [
    { account_uid: "other" },
    { network: "mainnet" },
    { address: agent },
    { api_wallet_address: address },
  ]) {
    response = { ...saved, ...change };
    await assert.rejects(client.enrollApiWallet("id", input));
  }
});
