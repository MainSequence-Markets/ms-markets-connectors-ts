// Compile response validators during packaging. No runtime code generation in Command Center.
import { readFile } from "node:fs/promises";
import Ajv from "ajv/dist/2020.js";
import addFormats from "ajv-formats";
import standalone from "ajv/dist/standalone/index.js";
import { build } from "esbuild";
const schema = JSON.parse(await readFile("schemas/connector-v1.json", "utf8"));
const ajv = new Ajv({
  strict: false,
  code: { source: true, esm: true },
  inlineRefs: false,
});
addFormats(ajv);
const exportsMap = {};
for (const name of [
  "ConnectorConfiguration",
  "AccountDeletionReview",
  "AccountDeleted",
  "AccountKeyRequest",
  "AccountKeyRequests",
  "AccountKeysRemoved",
  "AccountPatch",
  "ManagedRegistration",
  "ManagedCredentials",

  "ExplorerCatalog",
  "AccountPage",
  "AccountRecord",
  "RegistrationReview",
  "HoldingsPage",
  "AccountSyncOperation",
]) {
  const id = "https://schemas.invalid/v1/" + name;
  ajv.addSchema({
    $id: id,
    $ref: "#/components/schemas/" + name,
    components: schema.components,
  });
  exportsMap[name] = id;
}
await build({
  stdin: { contents: standalone(ajv, exportsMap), resolveDir: process.cwd() },
  bundle: true,
  format: "esm",
  outfile: "dist/validators.js",
  minify: true,
  platform: "browser",
});
