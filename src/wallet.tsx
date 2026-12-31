import { useState, useEffect, type FormEvent, type ReactNode } from "react";
import {
  Button,
  Input,
  Field,
  Label,
} from "@dev-mainsequence/command-center-sdk/controls";
import type {
  Account,
  AccountAccess,
  AddressRegistration,
  RegistrationReview,
} from "./contracts.js";
import type { ConnectorClient } from "./client.js";
import type { RegistrationAdapter } from "./registration.js";
import { useAccountAction } from "./session.js";

const label = (paper: boolean) => (paper ? "Testnet" : "Mainnet");

export function addressRegistration(
  options: {
    help?: ReactNode;
    review?: (plan: RegistrationReview) => ReactNode;
    networks?: AddressRegistration["network"][];
  } = {},
): RegistrationAdapter<AddressRegistration> {
  const networks = options.networks ?? ["mainnet", "testnet"];
  const first = networks[0];
  if (!first) throw new Error("Select at least one network.");
  const request = ({
    account_name,
    address,
    network,
  }: AddressRegistration) => ({
    account_name: account_name.trim(),
    address: address.trim().toLowerCase(),
    network,
  });
  return {
    initial: () => ({ account_name: "", address: "", network: first }),
    environmentLabel: label,
    request,
    review: options.review,
    validate(draft) {
      const value = request(draft);
      if (!value.account_name) return "Enter an account name.";
      if (!networks.includes(value.network))
        return "Select a supported network.";
      if (
        !/^0x[0-9a-f]{40}$/.test(value.address) ||
        /^0x0{40}$/.test(value.address)
      )
        return "Enter a public account address starting with 0x followed by 40 hexadecimal digits.";
    },
    matchesReview: (draft, plan) =>
      plan.address === request(draft).address &&
      plan.network === draft.network &&
      plan.is_paper === (draft.network === "testnet") &&
      plan.credential_source === "none" &&
      plan.would_write_holdings === 0,
    matchesAccount: (draft, plan, row) =>
      row.credential_source === "none" &&
      row.network === draft.network &&
      row.address === request(draft).address &&
      row.unique_identifier === plan.account_unique_identifier &&
      row.account_name === request(draft).account_name &&
      row.is_paper === plan.is_paper,
    Fields: ({ value, onChange, disabled }) => (
      <>
        {options.help}
        <Field label="Account name">
          <Input
            required
            maxLength={100}
            disabled={disabled}
            value={value.account_name}
            onChange={(e) =>
              onChange({ ...value, account_name: e.target.value })
            }
          />
        </Field>
        <Label className="msc-environment">
          Network
          <select
            value={value.network}
            disabled={disabled || networks.length === 1}
            onChange={(e) =>
              onChange({
                ...value,
                network: e.target.value === "testnet" ? "testnet" : "mainnet",
              })
            }
          >
            {networks.map((n) => (
              <option key={n} value={n}>
                {label(n === "testnet")}
              </option>
            ))}
          </select>
        </Label>
        <Field label="Public address">
          <Input
            required
            autoComplete="off"
            spellCheck={false}
            placeholder="0x…"
            disabled={disabled}
            value={value.address}
            onChange={(e) => onChange({ ...value, address: e.target.value })}
          />
        </Field>
      </>
    ),
  };
}

/** The password input is uncontrolled and cleared before the asynchronous call. */
export function ApiWalletPanel({
  client,
  account,
  onChanged,
}: {
  client: ConnectorClient;
  account: Account;
  onChanged: () => void;
}) {
  const [access, setAccess] = useState<AccountAccess>();
  const [mode, setMode] = useState<"save" | "remove">();
  const [pending, setPending] = useState(false);
  const [notice, setNotice] = useState("");
  const action = useAccountAction();
  useEffect(() => {
    const ctrl = new AbortController();
    setAccess(undefined);
    client
      .configuration(ctrl.signal)
      .then((config) => {
        if (!ctrl.signal.aborted && config.account_access)
          setAccess(config.account_access);
      })
      .catch(() => {});
    return () => ctrl.abort();
  }, [client, account.account_uid]);
  if (
    (location.protocol !== "https:" &&
      !["localhost", "127.0.0.1", "[::1]"].includes(location.hostname)) ||
    account.credential_source !== "none" ||
    !account.address ||
    (account.network !== "mainnet" && account.network !== "testnet") ||
    account.is_paper !== (account.network === "testnet") ||
    !access?.api_wallet_enrollment ||
    access.read_auth !== "public_address" ||
    access.trading_enabled !== false ||
    !access.networks?.includes(account.network)
  )
    return null;
  const {
    address,
    network,
    account_uid: uid,
    api_wallet_address: agent,
  } = account;
  const start = (next?: typeof mode) => {
    setNotice("");
    setMode(next);
  };
  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (pending || !mode) return;
    const data = new FormData(event.currentTarget);
    event.currentTarget.reset();
    setNotice("");
    setPending(true);
    void action(
      async (signal) => {
        if (mode === "remove")
          await client.removeKeys(uid, String(data.get("confirm")), signal);
        else
          await client.enrollApiWallet(
            uid,
            {
              network,
              address,
              api_wallet_address: String(data.get("agent")).trim(),
              api_wallet_private_key: String(data.get("private")).trim(),
            },
            signal,
          );
        if (signal.aborted) return;
        setMode(undefined);
        setNotice(
          mode === "remove"
            ? "Stored API wallet removed."
            : "API wallet saved. Trading remains disabled.",
        );
        onChanged();
      },
      () =>
        setNotice(
          mode === "remove"
            ? "Removal was not confirmed. Refresh and check the account."
            : "Enrollment was not confirmed. Check the key, network and active delegation.",
        ),
      () => setPending(false),
    );
  }
  return (
    <section aria-label="API wallet" className="msc-fields">
      <strong>API wallet · Optional</strong>
      <div>
        {agent ? (
          <>
            Stored address <code>{agent}</code>
          </>
        ) : (
          "Public monitoring works without a key."
        )}{" "}
        Trading is disabled.
      </div>
      {notice && <div role="status">{notice}</div>}
      {mode ? (
        <form
          className="msc-fields"
          key={mode}
          onSubmit={submit}
          autoComplete="off"
          method="post"
        >
          {mode === "save" ? (
            <>
              <div>
                Use a named API wallet already authorized for{" "}
                <code>{address}</code> on {label(network === "testnet")}. Its
                key can authorize trades on the exchange. Never enter your main
                private key or recovery phrase.
              </div>
              <Field label="API wallet address">
                <Input
                  name="agent"
                  required
                  disabled={pending}
                  autoComplete="off"
                  spellCheck={false}
                  pattern="0x[0-9a-fA-F]{40}"
                />
              </Field>
              <Field label="API wallet private key">
                <Input
                  name="private"
                  type="password"
                  autoComplete="new-password"
                  spellCheck={false}
                  required
                  disabled={pending}
                  pattern="(0x)?[0-9a-fA-F]{64}"
                />
              </Field>
            </>
          ) : (
            <>
              <div>
                Monitoring stays active. Revoke the delegation separately on the
                exchange.
              </div>
              <Field label="Type REMOVE to confirm">
                <Input
                  name="confirm"
                  required
                  pattern="REMOVE"
                  disabled={pending}
                />
              </Field>
            </>
          )}
          <div className="msc-actions">
            <Button type="submit" disabled={pending}>
              {mode === "save" ? "Save API wallet" : "Confirm removal"}
            </Button>
            <Button
              type="button"
              variant="secondary"
              disabled={pending}
              onClick={() => start()}
            >
              Cancel
            </Button>
          </div>
        </form>
      ) : (
        <div className="msc-actions">
          <Button
            type="button"
            variant="secondary"
            onClick={() => start("save")}
          >
            {agent ? "Replace API wallet" : "Add API wallet"}
          </Button>
          {agent && (
            <Button
              type="button"
              variant="secondary"
              onClick={() => start("remove")}
            >
              Remove API wallet
            </Button>
          )}
        </div>
      )}
    </section>
  );
}
