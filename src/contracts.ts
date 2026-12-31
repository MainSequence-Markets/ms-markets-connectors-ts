import type { components } from "./generated.js";
export { routes } from "./generated.js";
export type { paths, components, operations } from "./generated.js";
type S = components["schemas"];
export type Account = S["AccountRecord"];
export type Holding = S["AccountHolding"];
export type AccountPage = S["AccountPage"];
export type HoldingsPage = S["HoldingsPage"];
export type AccountSyncOperation = S["AccountSyncOperation"];
export type ConnectorConfiguration = S["ConnectorConfiguration"];
export type Catalog = S["ExplorerCatalog"];
export type RegistrationReview = S["RegistrationReview"];
export type ApiWalletEnrollment = S["ApiWalletEnrollment"];
export type AccountAccess = S["AccountAccess"];
export type AddressRegistration = S["AddressRegistration"];
export type AccountCapabilities = S["AccountCapabilities"] &
  Required<
    Pick<
      S["AccountCapabilities"],
      "list" | "detail" | "register" | "sync" | "latest" | "history" | "recover"
    >
  >;
export type AccountDeletionReview = S["AccountDeletionReview"];
export type AccountDeleted = S["AccountDeleted"];
export type AccountKeyRequest = S["AccountKeyRequest"];
export type AccountKeyRequests = S["AccountKeyRequests"];
export type AccountKeysRemoved = S["AccountKeysRemoved"];
export type AccountPatch = S["AccountPatch"];
export type ManagedRegistration = S["ManagedRegistration"];
export type ManagedCredentials = S["ManagedCredentials"];
