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
