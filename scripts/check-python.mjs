import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
const python = process.argv[2] || "python3";
const actual = execFileSync(
  python,
  ["-IB", "-m", "ms_markets_connectors.contracts.explorer"],
  { encoding: "utf8" },
);
assert.deepEqual(
  JSON.parse(actual),
  JSON.parse(readFileSync("schemas/connector-v1.json", "utf8")),
  "Re-export the shared account schema and run npm run generate",
);
console.log("Python and the committed OpenAPI document agree.");
