import assert from "node:assert/strict";
import test from "node:test";
import { declared, needsPublish, target } from "../scripts/release.mjs";

const version = "1.2.9";
const manifest = { name: "@dev-mainsequence/markets-connectors", version };
const lock = { ...manifest, packages: { "": manifest } };
const stable = target(version, "main", "3");
const preview = target(version, "development", "12");

test("require one stable version across the package and lockfile", () => {
  assert.equal(declared(manifest, lock), version);
  assert.throws(() => declared(manifest, { ...lock, version: "1.2.8" }));
  assert.throws(() =>
    declared(manifest, {
      ...lock,
      packages: { "": { ...manifest, version: "1.2.8" } },
    }),
  );
  for (const invalid of ["v1.2.9", "1.2.9-beta", "01.2.9", "1.2"]) {
    assert.throws(() => declared({ ...manifest, version: invalid }, lock));
  }
});

test("only development receives a prerelease suffix and a separate npm tag", () => {
  assert.deepEqual(stable, { version, tag: "latest" });
  assert.deepEqual(preview, { version: "1.2.9-dev.12", tag: "dev" });
  assert.throws(() => target(version, "feature", "1"));
  for (const invalid of ["", "0", "03", "1.5"]) {
    assert.throws(() => target(version, "development", invalid));
  }
});

test("retry only accepts the identical npm artifact and never rolls a tag back", () => {
  const index = {
    versions: {},
    "dist-tags": { latest: "1.2.8", dev: "1.2.9-dev.9" },
  };
  assert(needsPublish(index, preview, "expected"));
  assert(needsPublish(index, stable, "expected"));
  index.versions[version] = { dist: { integrity: "expected" } };
  index["dist-tags"].latest = version;
  assert.equal(needsPublish(index, stable, "expected"), false);
  assert.throws(() => needsPublish(index, stable, "other"), /Different bytes/);
  index["dist-tags"].latest = "1.2.10";
  index["dist-tags"].dev = "1.2.9-dev.13";
  assert.throws(
    () => needsPublish(index, stable, "expected"),
    /move latest back/,
  );
  assert.throws(
    () => needsPublish(index, preview, "expected"),
    /move dev back/,
  );
});
