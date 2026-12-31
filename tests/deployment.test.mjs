import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import test from "node:test";
import {
  connectorEmbedSettings,
  connectorSessionKey,
} from "@dev-mainsequence/markets-connectors";

test("the same site binds to two independent installations", () => {
  const user = randomUUID();
  const keys = ["https://command.example", "http://127.0.0.1:5112"].map(
    (hostOrigin) => {
      const release = randomUUID();
      const settings = connectorEmbedSettings({ release, hostOrigin });
      assert.deepEqual(settings, { release, hostOrigins: [hostOrigin] });
      return connectorSessionKey({
        provider: "demo",
        market: "perpetuals",
        user,
        release: settings.release,
      });
    },
  );
  assert.notEqual(keys[0], keys[1]);
});

test("explicit origins supersede the legacy single host without widening access", () => {
  const release = randomUUID();
  const input = { release, hostOrigin: "http://old.example" };
  assert.deepEqual(
    connectorEmbedSettings({
      ...input,
      hostOrigins: " https://a.example,https://b.example, https://a.example/ ",
    }),
    { release, hostOrigins: ["https://a.example", "https://b.example"] },
  );
  for (const origin of [
    "*",
    "https://*.example",
    "https://a.example/path",
    "data:x",
    "https://a@b",
    "https://a?x",
    "https://a\\b",
    "https://a:70000",
  ]) {
    assert.equal(
      connectorEmbedSettings({
        ...input,
        hostOrigins: ["https://a.example", origin],
      }),
      null,
    );
  }
  assert.equal(connectorEmbedSettings({ release }), null);
  for (const uid of ["", "placeholder", "00000000-0000-0000-0000-000000000000"])
    assert.equal(connectorEmbedSettings({ ...input, release: uid }), null);
});
