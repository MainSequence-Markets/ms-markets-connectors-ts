import { sessionTransport } from "./session.js";
import { useEffect, useState, type ReactNode } from "react";
import {
  ApplicationNavigationPanel,
  type NavigationApplicationDefinition,
  type NavigationDestinationDefinition,
} from "@dev-mainsequence/command-center-sdk/navigation";
import { Button } from "@dev-mainsequence/command-center-sdk/controls";
import {
  accountCapabilities,
  createConnectorClient,
  type ApiTransport,
  type ConnectorClient,
  type LegacyCapabilities,
} from "./client.js";
import type { Catalog, AccountCapabilities } from "./contracts.js";
import { AccountExplorer, type AccountExplorerProps } from "./explorer.js";

export interface ConnectorPage extends NavigationDestinationDefinition {
  visible: (catalog: Catalog) => boolean;
  render: (client: ConnectorClient, catalog: Catalog) => ReactNode;
}
export interface ConnectorDefinition<Draft extends object> {
  id: string;
  name: string;
  accounts?: Omit<
    AccountExplorerProps<Draft>,
    "client" | "provider" | "features"
  >;
  /** A compatibility adapter for human-readable legacy catalogs only. */
  legacyCapabilities?: LegacyCapabilities;
  /** Optional restrictions can only turn off capabilities. */
  disabled?: readonly (keyof AccountCapabilities)[];
  pages?: readonly ConnectorPage[];
}
export function defineConnector<Draft extends object>(
  config: ConnectorDefinition<Draft>,
) {
  const ids = new Set(["accounts"]);
  for (const page of config.pages ?? []) {
    if (ids.has(page.id)) throw new Error("Duplicate connector destination.");
    ids.add(page.id);
  }
  return config;
}
export interface ApplicationProps<Draft extends object> {
  connector: ConnectorDefinition<Draft>;
  transport: ApiTransport;
  /** Change on caller, tenant, network or release changes to discard view state. */
  sessionKey: string;
}
export function ConnectorApplication<Draft extends object>(
  props: ApplicationProps<Draft>,
) {
  return (
    <Session
      key={JSON.stringify([props.connector.id, props.sessionKey])}
      {...props}
    />
  );
}
function Session<Draft extends object>({
  connector,
  transport,
}: ApplicationProps<Draft>) {
  const [client, setClient] = useState<ConnectorClient>();
  const [catalog, setCatalog] = useState<Catalog>();
  const [failed, setFailed] = useState(false);
  const [revision, retry] = useState(0);
  const [route, navigate] = useState("accounts");
  useEffect(() => {
    setFailed(false);
    setCatalog(undefined);
    const request = new AbortController();
    const scoped = createConnectorClient(
      sessionTransport(transport, request.signal),
    );
    setClient(scoped);
    scoped
      .capabilities(request.signal)
      .then((result) => {
        if (!request.signal.aborted) setCatalog(result);
      })
      .catch(() => {
        if (!request.signal.aborted) setFailed(true);
      });
    return () => request.abort();
  }, [transport, revision]);
  if (failed)
    return (
      <div role="alert">
        Could not load connector capabilities.{" "}
        <Button type="button" onClick={() => retry((n) => n + 1)}>
          Retry
        </Button>
      </div>
    );
  if (!client || !catalog)
    return <p role="status">Loading connector capabilities…</p>;
  const features = accountCapabilities(
    catalog,
    connector.legacyCapabilities,
    connector.disabled,
  );
  const showAccounts =
    features.list || (features.register && connector.accounts?.registration);
  const pages = connector.pages?.filter((page) => page.visible(catalog)) ?? [];
  const destinations: NavigationDestinationDefinition[] = [
    ...(showAccounts
      ? [
          {
            id: "accounts",
            label: "Accounts",
            description: "Inspect accounts and holdings",
          },
        ]
      : []),
    ...pages,
  ];
  if (!destinations.length)
    return (
      <p role="status">No account explorer is available for this connector.</p>
    );
  const page =
    pages.find((p) => p.id === route) ?? (showAccounts ? undefined : pages[0]);
  const navigation: NavigationApplicationDefinition = {
    id: connector.id,
    label: connector.name,
    defaultDestinationId: destinations[0]!.id,
    subApplications: [{ id: "workflows", label: "Workflows", destinations }],
  };
  return (
    <div className="cc-application-navigation-shell">
      <ApplicationNavigationPanel
        application={navigation}
        activeDestinationId={page?.id ?? "accounts"}
        onNavigate={(intent) => navigate(intent.destinationId)}
        panelWidth="248px"
        showDestinationDescriptions
      />
      <div className="cc-application-navigation-shell__content">
        {page ? (
          page.render(client, catalog)
        ) : (
          <AccountExplorer
            {...connector.accounts}
            provider={connector.name}
            client={client}
            features={features}
          />
        )}
      </div>
    </div>
  );
}
