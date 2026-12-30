import { readFile, writeFile } from "node:fs/promises";
import openapiTS, { astToString } from "openapi-typescript";
const schema = JSON.parse(await readFile("schemas/connector-v1.json", "utf8"));
const paths = {};
for (const [path, route] of Object.entries(schema.paths)) {
  for (const [method, operation] of Object.entries(route)) {
    paths[operation.operationId] = { method: method.toUpperCase(), path };
  }
}
const result =
  "// Generated from Python's connector-v1.json. Run npm run generate.\n" +
  "export const routes = " +
  JSON.stringify(paths, null, 2) +
  " as const;\n" +
  astToString(
    await openapiTS(schema, { defaultNonNullable: false, alphabetize: true }),
  );
const file = "src/generated.ts";
if (process.argv.includes("--check")) {
  if ((await readFile(file, "utf8")) !== result)
    throw new Error("Run npm run generate to refresh the wire contracts.");
} else await writeFile(file, result);
