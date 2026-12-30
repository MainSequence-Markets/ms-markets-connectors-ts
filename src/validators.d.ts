// The OpenAPI document supplies both the generated types and compiled validators.
import type { components } from "./generated.js";
type Guard<T extends keyof components["schemas"]> = (
  value: unknown,
) => value is components["schemas"][T];
export const ConnectorConfiguration: Guard<"ConnectorConfiguration">;
export const ExplorerCatalog: Guard<"ExplorerCatalog">;
export const AccountPage: Guard<"AccountPage">;
export const HoldingsPage: Guard<"HoldingsPage">;
export const AccountRecord: Guard<"AccountRecord">;
export const RegistrationReview: Guard<"RegistrationReview">;
export const AccountSyncOperation: Guard<"AccountSyncOperation">;
export const AccountDeletionReview: Guard<"AccountDeletionReview">;
export const AccountDeleted: Guard<"AccountDeleted">;
export const AccountKeyRequest: Guard<"AccountKeyRequest">;
export const AccountKeyRequests: Guard<"AccountKeyRequests">;
export const AccountKeysRemoved: Guard<"AccountKeysRemoved">;
export const AccountPatch: Guard<"AccountPatch">;
export const ManagedRegistration: Guard<"ManagedRegistration">;
export const ManagedCredentials: Guard<"ManagedCredentials">;
