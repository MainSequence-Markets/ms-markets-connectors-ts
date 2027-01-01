// Install the exact npm artifact away from the source tree. No workspace links.
import { execFileSync } from "node:child_process";
import {
  copyFileSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { join } from "node:path";
import { tmpdir } from "node:os";
import assert from "node:assert/strict";
const work = mkdtempSync(join(tmpdir(), "markets-consumer-"));
const run = (cmd, args, cwd = work) =>
  execFileSync(cmd, args, { cwd, stdio: "inherit" });
try {
  const [tarball] = JSON.parse(
    execFileSync("npm", ["pack", "--json", "--pack-destination", work], {
      encoding: "utf8",
    }),
  );
  for (const item of tarball.files) {
    assert(
      /^(dist\/|scripts\/check-provider\.mjs$|schemas\/connector-v1\.json$|package\.json$|README\.md$|LICENSE$)/.test(
        item.path,
      ),
      item.path,
    );
  }
  const { devDependencies: versions } = JSON.parse(
    readFileSync("package.json", "utf8"),
  );
  const dependencies = Object.fromEntries(
    [
      "react",
      "react-dom",
      "@dev-mainsequence/command-center-sdk",
      "@types/react",
      "@types/react-dom",
      "typescript",
      "vite",
    ].map((name) => [name, versions[name]]),
  );
  dependencies["@dev-mainsequence/markets-connectors"] =
    "file:./" + tarball.filename;
  writeFileSync(
    join(work, "package.json"),
    JSON.stringify({
      name: "consumer",
      private: true,
      type: "module",
      dependencies,
    }),
  );
  mkdirSync(join(work, "examples"));
  mkdirSync(join(work, "tests"));
  copyFileSync("examples/adapters.tsx", join(work, "examples/adapters.tsx"));
  copyFileSync("tests/example.tsx", join(work, "tests/example.tsx"));
  writeFileSync(
    join(work, "index.html"),
    readFileSync("tests/index.html", "utf8").replace(
      "./example.tsx",
      "./tests/example.tsx",
    ),
  );
  run("npm", [
    "install",
    "--prefer-offline",
    "--ignore-scripts",
    "--no-audit",
    "--no-fund",
  ]);
  run("node_modules/.bin/tsc", [
    "--noEmit",
    "--strict",
    "--skipLibCheck",
    "--module",
    "NodeNext",
    "--jsx",
    "react-jsx",
    "--target",
    "ES2022",
    "tests/example.tsx",
  ]);
  run("node", [
    "--input-type=module",
    "-e",
    'import {routes} from "@dev-mainsequence/markets-connectors/contracts"; if(routes.sync.method!=="POST")throw Error("Missing route");',
  ]);
  run("node", [
    "--input-type=module",
    "-e",
    'import {checkProvider} from "@dev-mainsequence/markets-connectors/check-provider"; if(typeof checkProvider!=="function")throw Error("Missing provider contract check");',
  ]);
  copyFileSync(
    "tests/deployment.test.mjs",
    join(work, "tests/deployment.test.mjs"),
  );
  run("node", ["--test", "tests/deployment.test.mjs"]);
  run("node_modules/.bin/vite", ["build"]);
  // Pass the tested bytes to the release job before removing the temporary project.
  if (process.env.RELEASE_TARBALL)
    copyFileSync(join(work, tarball.filename), process.env.RELEASE_TARBALL);
} finally {
  rmSync(work, { force: true, recursive: true });
}
