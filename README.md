# @dev-mainsequence/markets-connectors

Use the same Command Center account explorer for a brokerage or a public-address
reader. The site supplies its authenticated transport, registration fields and
provider-specific decisions. The library supplies the account list, review and
registration flow, account details, holdings, operation tracking and navigation.

This is a React 19 library. It has no deployable backend and no broker client.
The repository's example and browser tests use fixtures. No existing site
changes behavior by installing the package.

## Use from a connector site

Use Node 24 and install the package alongside React 19 and Command Center SDK
0.5.23 or a compatible version. Install from the public npm registry in the
site checkout and commit both `package.json` and `package-lock.json`.

```sh
npm install --save-exact @dev-mainsequence/markets-connectors@latest
```

Run `npm ci` to reproduce the locked installation in CI and deployments.

Include the SDK theme and styles once, followed by the library CSS.

```tsx
import "@dev-mainsequence/command-center-sdk/theme/styles.css";
import "@dev-mainsequence/command-center-sdk/styles.css";
import "@dev-mainsequence/markets-connectors/styles.css";
import {
  ConnectorApplication, defineConnector, type ApiTransport,
} from "@dev-mainsequence/markets-connectors";

const connector = defineConnector({ id: "my-exchange", name: "My exchange" });

export function App({ transport, sessionKey }: { transport: ApiTransport; sessionKey: string }) {
  return <ConnectorApplication connector={connector} transport={transport} sessionKey={sessionKey} />;
}
```

The example above is read-only. Add a `registration` adapter to enable writes
where supported. [Two tested provider adapters](examples/adapters.tsx) show
the Alpaca paper/live payload and an address-only payload. The latter is a
contract example for readers such as Hyperliquid. Older readers can support
only sync and operation lookup on known accounts.

### Identity and scope

- The host site owns the SDK iframe, first trusted context, theme updates,
  authenticated release selection and context teardown. Use a stable transport.
  After the first context, call `createDelegatedTransport(iframeClient, releaseUid)`
  or pass an existing `request(path, init)` transport. It must return decoded JSON,
  reject HTTP errors, honor the abort signal and never retry writes automatically.
  Keep the Vite development proxy and its credentials server-side.
- Pass an opaque, non-secret `sessionKey`. Change it on caller, tenant, network
  or release changes. Unmounting discards drafts and stops polling. Stopping a
  browser request cannot cancel an accepted server operation.
- Keep owner decisions, address verification, key storage, permission checks
  and audit history on the server. No local storage, user-supplied owner or
  browser token handling is needed. A public address alone cannot establish
  account ownership. The venue network is independent of the platform Environment.

### Capabilities and extensions

The shell gets `GET /v1/project-state/capabilities` once per session. A catalog
needs an `accounts` capability with the `api` surface. The optional sibling
object `accounts` supplies these explicit switches.

```json
{
  "capabilities": [{
    "key": "accounts", "name": "Accounts", "purpose": "Inspect accounts",
    "contents": ["holdings"], "actions": ["list", "sync"],
    "surfaces": ["api"], "availability": "partial"
  }],
  "accounts": {
    "list": true, "detail": true, "register": false,
    "latest": true, "history": false, "sync": true, "recover": false
  }
}
```

Omitted switches are off. When the entire object is absent, a site can map its
legacy labels explicitly with `legacyCapabilities`. Explicit switches always
take precedence. A sync-only reader cannot be browsed without a known account.
Use `createConnectorClient(transport)` for that case. No unsupported endpoint
is probed to discover capabilities. The client also provides an opt-in
`configuration()` read for sites whose provider exposes that route.

| Component | Site integration |
| --- | --- |
| `ConnectorApplication` | SDK navigation and capability loading. Add provider destinations through `pages` with visibility and render callbacks. |
| `AccountExplorer` | Embed in an existing shell. Pass a client, provider name, resolved features and optional provider adapters. |
| `AccountRegistration` | Supply fields and a pure request builder. Edits invalidate the review. The same reviewed payload is submitted on explicit confirmation. Blockers and unresolved assets prevent submission. |
| `AccountDetail` | SDK breadcrumbs and summary with an optional provider details renderer. |
| `HoldingsExplorer` | Separate paginated latest and history views. Discovery uses SDK contracts. Set `discovery: false` for providers without discovery routes. |
| `AccountSync` | One bodyless POST, followed by bounded GET polling. Failed operations, steps, saved flat sets and deferred allocation remain visible. Explicit recovery also requires a provider eligibility callback. |

### Managed accounts

Alpaca and Binance use `AccountWorkspace` under their existing navigation.
Read the account switches from each release. Reserve `managedBrokerCapabilities`
for older providers that do not send switches. `initialAccount` preserves links
from another page within the same authenticated session.

Use `useAccountLookup(transport, { active: true, enabled: isOpen })` for an
active account picker. Omit `active` to include inactive accounts. It reads
validated account pages in name order, cancels outdated requests, and returns
`items`, `byUid`, `loading` and `error`. Use `account_uid` for references.
The non-React equivalent is `listAccountOptions(transport, { active, signal })`.

`AccountPresentation` supports holding labels, quantity and time formatting,
and optional sync progress and error dialogs. Managed options supply provider
copy, Agent names, credential guidance and deletion receipts.

Hyperliquid uses `ConnectorApplication` with `addressRegistration` for mainnet
and testnet. Its optional API wallet panel is independent of broker key requests.
Use a separate authenticated
transport for each release. Disable automatic write retries at the bridge.
`requestWithStartupRetry` retries only an explicitly retryable GET returning
503 with `dependency_starting`. It honors cancellation and a bounded Retry-After.

```tsx
requireMarket(configuration, market, "binance_demo");
const sessionKey = connectorSessionKey({
  provider: "binance", market, release, user, tenant,
});
return <AccountWorkspace sessionKey={sessionKey} transport={transport}
  provider={market === "spot" ? "Binance Spot" : "Binance USD-M Futures"}
  managed={{paperLabel: "Binance Demo (paper)", liveLabel: "Live"}}
  presentation={presentation} />;
```

Render `MarketSelector` outside the session. Reconnect and verify configuration
before rendering the workspace after a change. The optional `disabled` list can only remove features.
Supply `AccountPresentation` callbacks for metrics, summary fields, access,
timestamps and environment labels. Set `environments: false` for a single network.

A managed connector may explicitly enable `edit`, `activate`, `rotate`,
`remove_keys`, `delete`, `key_requests`, `bulk_capture` and `bulk_remove_keys`.
The last two also require matching discovery endpoints and preflights. The
workspace uses write-only inputs, discards them on environment changes, and
requires review before registration. A pending Agent request is checked again
before opening the corresponding form. Key removal preserves the account.
Deletion requires an allowed review and the exact confirmation word. The
server must recheck ownership, request scope, expiry and blockers at write time.

## Contracts

The Python package owns the Pydantic response models and route manifest.
[The versioned OpenAPI document](schemas/connector-v1.json) describes the union
of capabilities. Registration inputs are provider-defined. Regenerate the
TypeScript types and route constants from the reviewed snapshot. Response
validators compile at build time without dynamic evaluation in the browser.

```sh
python -IB -m ms_markets_connectors.contracts.explorer > schemas/connector-v1.json
npm run generate
npm run contracts:python -- /path/to/python
npm run contracts:provider -- alpaca /path/to/alpaca-openapi.json
npm run contracts:provider -- binance /path/to/spot-openapi.json
npm run contracts:provider -- binance /path/to/usdm-openapi.json
npm run contracts:provider -- hyperliquid /path/to/hyperliquid-openapi.json
```

The Node-only `@dev-mainsequence/markets-connectors/check-provider` export
provides `checkProvider(openapi, "alpaca")` and `checkProvider(openapi, "binance")`
for site integration tests. Each profile checks the routes that provider needs.
Managed brokers may omit wallet fields. Any wallet fields they declare must
match the shared contract.

Use a Python installation containing the companion exporter. Supply each
provider's local FastAPI `app.openapi()` JSON. These checks do not contact
production. The profiles cover 20 managed operations for Alpaca and Binance,
13 for Hyperliquid and four for the older `reader` profile.
The managed profiles target `ms-markets-connectors` 0.1.4 or newer. They check
account capabilities, page item types, review and deletion summaries, key
requests and repeated `asset_identifier` filters. A provider can add fields
such as the asset IDs it would register. Use the actual capability switches
to decide which actions to show for a release.

## Releases

A push to `development` publishes a preview under the npm `dev` tag. Merge the
checked `development` pull request into `main` to publish the stable version
under `latest`. GitHub Actions then tags that commit and advances the patch
version on `development`. See the [release guide](https://github.com/MainSequence-Markets/ms-markets-connectors-ts/blob/main/docs/releasing.md)
for publisher settings, verification and recovery.

## Local verification

```sh
npm ci --ignore-scripts
npm run check
npm test
npm run test:consumer
npx playwright install chromium
npm run test:e2e
```

The browser tests bind a local Vite fixture and intercept all connector routes.
Use synthetic values only. The consumer check installs the npm tarball into a
temporary directory, checks its public types and builds the example with Vite.
No provider checkout or service is required for the default checks.


### Public address accounts

Use `addressRegistration({ networks: ["mainnet", "testnet"] })` as the
registration adapter. The review and confirmation must agree on address,
network, paper status and identifier. The adapter sends only the account name,
public address and network. Calls to the Info endpoint are the provider's job.

Set `accounts.apiWallet` to true only for providers supporting separate delegated
credentials. The panel checks the authenticated configuration for public reads,
enrollment, network support and disabled trading. Use a named delegated wallet
only. A saved API wallet is distinct from the credentials used for monitoring.
The panel never stores a private key in browser storage or registration state.
Removal requires typing REMOVE and leaves public monitoring available.

### Installation-specific configuration

Resolve the API by repository and resource key in the site's workflow. Pass
the injected release and Command Center origin inputs to
`connectorEmbedSettings({ release, hostOrigin, hostOrigins })`. A missing
release or an invalid host returns `null`. Show the unavailable state and
wait for a verified SDK handshake before using delegated access. An embed
host and the API's allowed site origin are two different settings.

`npm run test:consumer` runs the relocation tests against the packed artifact.
Run it before publishing a release to npm.
