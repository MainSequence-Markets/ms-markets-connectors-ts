// Consumer-owned field definitions. Only the Alpaca example maps legacy action labels.
// The address variant illustrates a future account API. It does not enable any venue endpoint.
import React from "react";
import { Field, Input } from "@dev-mainsequence/command-center-sdk/controls";
import {
  defineConnector,
  type AddressRegistration,
} from "@dev-mainsequence/markets-connectors";
type Draft = {
  name: string;
  identifier: string;
  secret: string;
  environment: "paper" | "live";
};
export const connectorFor = (keyless: boolean) =>
  defineConnector<Draft>({
    id: "test-connector",
    name: keyless ? "Testnet reader" : "Alpaca",
    legacyCapabilities(catalog) {
      const account = catalog.capabilities.find((c) => c.key === "accounts")!;
      const holdings = catalog.capabilities.some(
        (c) =>
          c.key === "holdings" &&
          c.actions.includes("list") &&
          c.surfaces.includes("api"),
      );
      return {
        list: account.actions.includes("list"),
        detail: account.actions.includes("list"),
        register:
          account.actions.includes("plan registration") &&
          account.actions.includes("register"),
        latest: holdings,
        history: holdings,
        sync: account.actions.includes("sync holdings"),
      };
    },
    accounts: {
      discovery: !keyless,
      registration: {
        initial: () => ({
          name: "",
          identifier: "",
          secret: "",
          environment: "paper",
        }),
        Fields({ value, onChange, disabled }) {
          return (
            <>
              <Field label="Account name">
                <Input
                  value={value.name}
                  disabled={disabled}
                  onChange={(e) => onChange({ ...value, name: e.target.value })}
                />
              </Field>
              {!keyless && (
                <label>
                  Environment{" "}
                  <select
                    value={value.environment}
                    disabled={disabled}
                    onChange={(e) =>
                      onChange({
                        ...value,
                        environment:
                          e.target.value === "live" ? "live" : "paper",
                      })
                    }
                  >
                    <option value="paper">Paper</option>
                    <option value="live">Live</option>
                  </select>
                </label>
              )}
              <Field label={keyless ? "Public address" : "API key"}>
                <Input
                  autoComplete="off"
                  type={keyless ? "text" : "password"}
                  spellCheck={false}
                  value={value.identifier}
                  disabled={disabled}
                  onChange={(e) =>
                    onChange({ ...value, identifier: e.target.value })
                  }
                />
              </Field>
              {!keyless && (
                <Field label="Secret key">
                  <Input
                    type="password"
                    autoComplete="off"
                    spellCheck={false}
                    value={value.secret}
                    disabled={disabled}
                    onChange={(e) =>
                      onChange({ ...value, secret: e.target.value })
                    }
                  />
                </Field>
              )}
            </>
          );
        },
        validate: (d) =>
          !d.name.trim() || !d.identifier || (!keyless && !d.secret)
            ? "Complete the required fields."
            : keyless && !/^0x[0-9a-fA-F]{40}$/.test(d.identifier)
              ? "Use a public account address."
              : undefined,
        request: (d) =>
          keyless
            ? ({
                account_name: d.name,
                network: "testnet",
                address: d.identifier,
              } satisfies AddressRegistration)
            : {
                account_name: d.name,
                environment: d.environment,
                credentials: {
                  source: "managed",
                  api_key: d.identifier,
                  secret_key: d.secret,
                },
              },
      },
    },
  });
