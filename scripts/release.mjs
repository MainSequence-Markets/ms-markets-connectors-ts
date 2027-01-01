import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import { appendFileSync, readFileSync } from "node:fs";
import { setTimeout as sleep } from "node:timers/promises";

const packageName = "@dev-mainsequence/markets-connectors";
const registry = "https://registry.npmjs.org/";
const stable = /^(0|[1-9]\d*)\.(0|[1-9]\d*)\.(0|[1-9]\d*)$/;

export function declared(manifest, lock) {
  assert.equal(manifest.name, packageName);
  assert.match(manifest.version, stable, "Declare a stable X.Y.Z version");
  for (const entry of [lock, lock.packages[""]]) {
    assert.equal(entry.name, manifest.name);
    assert.equal(
      entry.version,
      manifest.version,
      "Update package-lock.json too",
    );
  }
  return manifest.version;
}

export function target(base, branch, number) {
  if (branch === "main") return { version: base, tag: "latest" };
  assert.equal(branch, "development");
  assert.match(number, /^[1-9]\d*$/);
  return { version: `${base}-dev.${number}`, tag: "dev" };
}

function compare(a, b) {
  const parts = (s) => {
    const [base, run] = s.split("-dev.");
    assert.match(base, stable);
    if (run !== undefined) assert.match(run, /^\d+$/);
    return [...base.split(".").map(Number), run ? Number(run) : Infinity];
  };
  const x = parts(a),
    y = parts(b);
  for (let i = 0; i < x.length; i++) if (x[i] !== y[i]) return x[i] - y[i];
  return 0;
}

export function needsPublish(index, { version, tag }, integrity) {
  const existing = index.versions[version];
  const current = index["dist-tags"][tag];
  if (current)
    assert(
      compare(version, current) >= 0,
      `Refusing to move ${tag} back from ${current}`,
    );
  if (!existing) return true;
  assert.equal(
    existing.dist.integrity,
    integrity,
    `Different bytes already published as ${version}`,
  );
  return false;
}

const json = (file) => JSON.parse(readFileSync(file, "utf8"));
const readVersion = () =>
  declared(json("package.json"), json("package-lock.json"));
const run = (cmd, ...args) => execFileSync(cmd, args, { stdio: "inherit" });
const setVersion = (value) =>
  run("npm", "version", value, "--ignore-scripts", "--no-git-tag-version");

async function getIndex() {
  const response = await fetch(registry + packageName.replace("/", "%2f"), {
    cache: "no-store",
    signal: AbortSignal.timeout(15000),
  });
  assert(response.ok, `npm registry returned ${response.status}`);
  return response.json();
}

async function publish(file, release) {
  const { version, tag } = release;
  const manifest = JSON.parse(
    execFileSync("tar", ["-xOf", file, "package/package.json"]),
  );
  assert.equal(manifest.name, packageName);
  assert.equal(manifest.version, version);
  const integrity =
    "sha512-" +
    createHash("sha512").update(readFileSync(file)).digest("base64");
  if (needsPublish(await getIndex(), release, integrity)) {
    run(
      "npm",
      "publish",
      file,
      "--ignore-scripts",
      "--access=public",
      "--provenance",
      "--registry=" + registry,
      "--tag=" + tag,
    );
  }
  // The public registry may lag a successful upload. Never retry the write here.
  for (let attempt = 0; attempt < 48; attempt++) {
    const index = await getIndex().catch((error) =>
      console.warn(error.message),
    );
    if (
      index &&
      !needsPublish(index, release, integrity) &&
      index["dist-tags"][tag] === version
    ) {
      console.log(`Verified ${packageName}@${version} (${tag}) ${integrity}`);
      appendFileSync(process.env.GITHUB_OUTPUT, `version=${version}\n`);
      return;
    }
    await sleep(10000);
  }
  throw Error(`Timed out verifying ${version} on npm under ${tag}`);
}

if (import.meta.main) {
  const [, , command, argument] = process.argv;
  const base = readVersion();
  const { GITHUB_REF_NAME, GITHUB_RUN_NUMBER } = process.env;
  switch (command) {
    case "check":
      break;
    case "prepare": {
      const { version } = target(base, GITHUB_REF_NAME, GITHUB_RUN_NUMBER);
      if (base !== version) setVersion(version);
      break;
    }
    case "publish":
      await publish(argument, target(base, GITHUB_REF_NAME, GITHUB_RUN_NUMBER));
      break;
    case "next":
      assert.match(argument, stable);
      assert(
        compare(base, argument) >= 0,
        "Development version is behind the release",
      );
      if (base === argument) setVersion("patch");
      break;
    default:
      throw Error("Expected check, prepare, publish or next");
  }
}
