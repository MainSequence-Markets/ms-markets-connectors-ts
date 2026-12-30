# @dev-mainsequence/markets-connectors

Use the same Command Center account explorer for a brokerage or a public-address
reader. The site supplies its authenticated transport, registration fields and
provider-specific decisions. The library supplies the account list, review and
registration flow, account details, holdings, operation tracking and navigation.

This is a React 19 library. It has no deployable backend and no broker client.
The repository's example and browser tests use fixtures. No existing site
changes behavior by installing the package.

## Use from a connector site

Use Node 24. Until a registry release is available, run `npm ci --ignore-scripts`
and `npm pack` in this checkout, then install the resulting tarball into the
consuming site alongside the peer dependencies. Match its React and Command
Center SDK versions. The reference build uses SDK 0.5.23.

```sh
npm install /path/to/dev-mainsequence-markets-connectors-0.1.0.tgz
```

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
contract example. The current Hyperliquid API supports operations on known
accounts and has no registration or account list route.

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

For Alpaca, keep the current site-owned assistant, key requests, rotation,
delete preflight, assets, bars and portfolios in place. The safest migration
starts by composing individual components under the site's existing transport.
The example adapter demonstrates direct registration only. Installing this
library does not replace Alpaca's full accounts page.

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
npm run contracts:provider -- reader /path/to/hyperliquid-openapi.json
```

Use a Python installation containing the companion exporter. Supply each
provider's local FastAPI `app.openapi()` JSON. These checks do not contact
production. The profiles cover 13 Alpaca operations and four reader operations.
Alpaca publishes generic page rows and preflight dictionaries. Its OpenAPI
document alone cannot verify their contents. Runtime validation and browser
tests exercise those payloads with the actual discovery metadata.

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
