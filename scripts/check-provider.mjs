// Compare a provider's actual FastAPI document to the shared surface. Never contact a release.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { pathToFileURL } from "node:url";
const read = (path) => JSON.parse(readFileSync(path, "utf8"));
const contract = read(new URL("../schemas/connector-v1.json", import.meta.url));
function resolve(doc, shape) {
  if (!shape?.$ref) return shape;
  const prefix = "#/components/schemas/";
  assert(
    shape.$ref.startsWith(prefix),
    "Expected an internal schema reference",
  );
  const model = doc.components.schemas[shape.$ref.slice(prefix.length)];
  assert(model, "Missing schema " + shape.$ref);
  return model;
}
function jsonBody(content) {
  return content?.content?.["application/json"]?.schema;
}
function success(operation) {
  return jsonBody(
    operation.responses["200"] ??
      operation.responses["201"] ??
      operation.responses["202"],
  );
}
function project(doc, ref, depth = 0) {
  const shape = resolve(doc, ref);
  if (!shape || depth > 12) return null;
  const result = {};
  for (const key of [
    "type",
    "format",
    "const",
    "pattern",
    "minimum",
    "minItems",
  ])
    if (shape[key] !== undefined) result[key] = shape[key];
  for (const key of ["enum", "required"])
    if (shape[key]) result[key] = [...shape[key]].sort();
  if (shape.oneOf)
    result.oneOf = shape.oneOf.map((s) => project(doc, s, depth + 1));
  if (shape.anyOf)
    result.anyOf = shape.anyOf.map((s) => project(doc, s, depth + 1));
  if (shape.items) result.items = project(doc, shape.items, depth + 1);
  if (shape.properties)
    result.properties = Object.fromEntries(
      Object.entries(shape.properties).map(([k, v]) => [
        k,
        project(doc, v, depth + 1),
      ]),
    );
  return result;
}
const common = [
  "configuration",
  "capabilities",
  "accounts",
  "discovery",
  "detail",
  "preflight",
  "register",
  "latest",
  "history",
  "latestDiscovery",
  "historyDiscovery",
  "sync",
  "operation",
];
const managed = [
  ...common,
  "update",
  "removeKeys",
  "deletionReview",
  "deleteAccount",
  "keyRequests",
  "keyRequest",
  "cancelRequest",
];
const profiles = {
  alpaca: managed,
  binance: managed,
  hyperliquid: [...common.filter((id) => id !== "configuration"), "recover"],
  reader: ["capabilities", "sync", "operation", "recover"],
};
export function checkProvider(doc, profile) {
  const names = profiles[profile];
  assert(names, "Choose alpaca, binance, hyperliquid or reader");
  // The 0.1.4 managed APIs use the shared account union, before the optional
  // public-wallet fields were added. Validate any declared field in full.
  const expectedDoc = structuredClone(contract);
  function allowOmitted(model, actual, fields) {
    const expected = expectedDoc.components.schemas[model];
    for (const field of fields) {
      if (!expected.required?.includes(field) && !actual?.properties?.[field])
        delete expected.properties[field];
    }
  }
  if (names === managed) {
    allowOmitted(
      "AddressAccountResponse",
      doc.components.schemas.AddressAccountResponse,
      ["address", "api_wallet_address"],
    );
  }
  const observed = {};
  for (const [path, route] of Object.entries(contract.paths)) {
    for (const [method, shared] of Object.entries(route)) {
      const id = shared.operationId;
      if (!names.includes(id)) continue;
      const provider = doc.paths[path]?.[method];
      assert(provider, "Missing " + method + " " + path);
      for (const p of shared.parameters) {
        const actual = provider.parameters?.find(
          (q) => q.name === p.name && q.in === p.in,
        );
        assert(actual, id + " missing " + p.name);
        if (p.in === "query" && p.schema.type === "array") {
          const options = actual.schema.anyOf ?? [actual.schema];
          assert(
            options.some(
              (shape) => shape.type === "array" && shape.items?.type === p.schema.items.type,
            ) && (actual.style ?? "form") === "form" && actual.explode !== false,
            id + " must accept repeated " + p.name,
          );
        }
      }
      const model = resolve(doc, success(provider));
      assert(model, id + " missing success response");
      observed[id] = provider;
      if (["sync", "operation", "recover"].includes(id)) {
        assert(!provider.requestBody, id + " must be bodyless");
        for (const [code, response] of Object.entries(provider.responses)) {
          if (code.startsWith("2"))
            assert.deepEqual(
              project(doc, jsonBody(response)),
              project(contract, success(shared)),
              id + " " + code + " operation schema differs",
            );
        }
      } else if (["detail", "register", "update"].includes(id)) {
        assert.deepEqual(
          project(doc, model),
          project(
            contract,
            contract.components.schemas[
              profile === "hyperliquid"
                ? "AddressAccountResponse"
                : "AccountResponse"
            ],
          ),
          id + " account shape differs",
        );
      } else if (id === "configuration") {
        allowOmitted("ConnectorConfiguration", model, ["account_access"]);
        for (const field of Object.keys(
          expectedDoc.components.schemas.ConnectorConfiguration.properties,
        )) {
          if (field === "account_family" || field === "paper_environment") {
            if (profile === "binance")
              assert(
                model.properties?.[field],
                "Missing Binance market guard " + field,
              );
            continue;
          }
          if (field === "migrated_market_data_profiles") {
            assert.equal(model.properties?.[field]?.type, "array");
            continue;
          }
          assert.deepEqual(
            project(doc, model.properties?.[field]),
            project(
              contract,
              contract.components.schemas.ConnectorConfiguration.properties[
                field
              ],
            ),
          );
        }
      } else if (id === "capabilities") {
        assert.deepEqual(
          project(doc, model.properties?.capabilities),
          project(
            contract,
            contract.components.schemas.ExplorerCatalog.properties.capabilities,
          ),
        );
      } else if (["accounts", "latest", "history"].includes(id)) {
        assert.equal(model.properties?.items?.type, "array");
        assert.deepEqual(
          project(doc, model.properties.pageInfo),
          project(contract, contract.components.schemas.ResourcePageInfo),
        );
      } else if (id.endsWith("iscovery")) {
        for (const field of ["resource", "list", "bulk_actions"])
          assert(model.properties?.[field], id + " missing " + field);
      }
    }
  }
  assert.equal(Object.keys(observed).length, names.length);
  if (profile === "alpaca" || profile === "binance") {
    const patch = resolve(doc, jsonBody(observed.update.requestBody));
    for (const field of [
      "credentials",
      "account_is_active",
      "account_name",
      "key_request_uid",
    ])
      assert(patch.properties[field], "Missing patch field " + field);
    // Check the shared fields while permitting venue-specific preflight details.
    for (const [id, name] of Object.entries({
      capabilities: "ExplorerCatalog",
      accounts: "AccountPage",
      latest: "HoldingsPage",
      history: "HoldingsPage",
      preflight: "RegistrationReview",
      keyRequests: "AccountKeyRequests",
      keyRequest: "AccountKeyRequest",
      cancelRequest: "AccountKeyRequest",
      removeKeys: "AccountKeysRemoved",
      deletionReview: "AccountDeletionReview",
      deleteAccount: "AccountDeleted",
    })) {
      const actual = resolve(doc, success(observed[id]));
      if (id === "preflight")
        allowOmitted(name, actual, ["address", "network"]);
      const expected = expectedDoc.components.schemas[name];
      for (const [field, shape] of Object.entries(expected.properties))
        assert.deepEqual(
          project(doc, actual.properties?.[field]),
          project(expectedDoc, shape),
          id + " response differs at " + field,
        );
    }
    assert(
      observed.deleteAccount.parameters.some(
        (p) => p.name === "confirm" && p.required && p.in === "query",
      ),
    );

    const input = resolve(doc, jsonBody(observed.register.requestBody));
    assert(
      input?.properties?.credentials &&
        input.properties.environment &&
        input.properties.account_name,
      "Missing managed registration fields",
    );
    assert.deepEqual(
      input,
      resolve(doc, jsonBody(observed.preflight.requestBody)),
      "Registration and review must accept the same body",
    );
  }
  return names.length;
}
if (
  process.argv[1] &&
  import.meta.url === pathToFileURL(process.argv[1]).href
) {
  const [, , profile, path] = process.argv;
  console.log(
    profile,
    checkProvider(read(path), profile),
    "operations checked",
  );
}
