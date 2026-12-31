// Generated from Python's connector-v1.json. Run npm run generate.
export const routes = {
  "accounts": {
    "method": "GET",
    "path": "/v1/accounts"
  },
  "register": {
    "method": "POST",
    "path": "/v1/accounts"
  },
  "discovery": {
    "method": "GET",
    "path": "/v1/accounts/discovery"
  },
  "keyRequests": {
    "method": "GET",
    "path": "/v1/accounts/key-requests"
  },
  "keyRequest": {
    "method": "GET",
    "path": "/v1/accounts/key-requests/{key_request_uid}"
  },
  "cancelRequest": {
    "method": "POST",
    "path": "/v1/accounts/key-requests/{key_request_uid}/actions/cancel"
  },
  "preflight": {
    "method": "POST",
    "path": "/v1/accounts/registration/preflight"
  },
  "deleteAccount": {
    "method": "DELETE",
    "path": "/v1/accounts/{account_uid}"
  },
  "detail": {
    "method": "GET",
    "path": "/v1/accounts/{account_uid}"
  },
  "update": {
    "method": "PATCH",
    "path": "/v1/accounts/{account_uid}"
  },
  "deletionReview": {
    "method": "POST",
    "path": "/v1/accounts/{account_uid}/actions/delete/preflight"
  },
  "enrollApiWallet": {
    "method": "POST",
    "path": "/v1/accounts/{account_uid}/actions/enroll-api-wallet"
  },
  "removeKeys": {
    "method": "POST",
    "path": "/v1/accounts/{account_uid}/actions/remove-keys"
  },
  "sync": {
    "method": "POST",
    "path": "/v1/accounts/{account_uid}/actions/sync"
  },
  "history": {
    "method": "GET",
    "path": "/v1/accounts/{account_uid}/holdings"
  },
  "historyDiscovery": {
    "method": "GET",
    "path": "/v1/accounts/{account_uid}/holdings/discovery"
  },
  "latest": {
    "method": "GET",
    "path": "/v1/accounts/{account_uid}/holdings/latest"
  },
  "latestDiscovery": {
    "method": "GET",
    "path": "/v1/accounts/{account_uid}/holdings/latest/discovery"
  },
  "operation": {
    "method": "GET",
    "path": "/v1/operations/{operation_uid}"
  },
  "recover": {
    "method": "POST",
    "path": "/v1/operations/{operation_uid}/actions/recover"
  },
  "capabilities": {
    "method": "GET",
    "path": "/v1/project-state/capabilities"
  },
  "configuration": {
    "method": "GET",
    "path": "/v1/project-state/configuration"
  }
} as const;
export interface paths {
    "/v1/accounts": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get: operations["accounts"];
        put?: never;
        post: operations["register"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/v1/accounts/{account_uid}": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get: operations["detail"];
        put?: never;
        post?: never;
        delete: operations["deleteAccount"];
        options?: never;
        head?: never;
        patch: operations["update"];
        trace?: never;
    };
    "/v1/accounts/{account_uid}/actions/delete/preflight": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        post: operations["deletionReview"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/v1/accounts/{account_uid}/actions/enroll-api-wallet": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        post: operations["enrollApiWallet"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/v1/accounts/{account_uid}/actions/remove-keys": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        post: operations["removeKeys"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/v1/accounts/{account_uid}/actions/sync": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        post: operations["sync"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/v1/accounts/{account_uid}/holdings": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get: operations["history"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/v1/accounts/{account_uid}/holdings/discovery": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get: operations["historyDiscovery"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/v1/accounts/{account_uid}/holdings/latest": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get: operations["latest"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/v1/accounts/{account_uid}/holdings/latest/discovery": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get: operations["latestDiscovery"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/v1/accounts/discovery": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get: operations["discovery"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/v1/accounts/key-requests": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get: operations["keyRequests"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/v1/accounts/key-requests/{key_request_uid}": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get: operations["keyRequest"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/v1/accounts/key-requests/{key_request_uid}/actions/cancel": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        post: operations["cancelRequest"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/v1/accounts/registration/preflight": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        post: operations["preflight"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/v1/operations/{operation_uid}": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get: operations["operation"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/v1/operations/{operation_uid}/actions/recover": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        post: operations["recover"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/v1/project-state/capabilities": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get: operations["capabilities"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/v1/project-state/configuration": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get: operations["configuration"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
}
export type webhooks = Record<string, never>;
export interface components {
    schemas: {
        /**
         * AccountAccess
         * @description Authentication for reading and signing are independent capabilities.
         */
        AccountAccess: {
            /**
             * Api Wallet Enrollment
             * @default false
             */
            api_wallet_enrollment?: boolean;
            /** Networks */
            networks?: ("mainnet" | "testnet")[];
            /**
             * Read Auth
             * @enum {string}
             */
            read_auth: "public_address" | "api_key";
            /**
             * Trading Enabled
             * @default false
             */
            trading_enabled?: boolean;
        };
        /**
         * AccountCapabilities
         * @description Exact switches. Servers must also authorize each request.
         */
        AccountCapabilities: {
            /**
             * Activate
             * @default false
             */
            activate?: boolean;
            /**
             * Bulk Capture
             * @default false
             */
            bulk_capture?: boolean;
            /**
             * Bulk Remove Keys
             * @default false
             */
            bulk_remove_keys?: boolean;
            /**
             * Delete
             * @default false
             */
            delete?: boolean;
            /**
             * Detail
             * @default false
             */
            detail?: boolean;
            /**
             * Edit
             * @default false
             */
            edit?: boolean;
            /**
             * History
             * @default false
             */
            history?: boolean;
            /**
             * Key Requests
             * @default false
             */
            key_requests?: boolean;
            /**
             * Latest
             * @default false
             */
            latest?: boolean;
            /**
             * List
             * @default false
             */
            list?: boolean;
            /**
             * Recover
             * @default false
             */
            recover?: boolean;
            /**
             * Register
             * @default false
             */
            register?: boolean;
            /**
             * Remove Keys
             * @default false
             */
            remove_keys?: boolean;
            /**
             * Rotate
             * @default false
             */
            rotate?: boolean;
            /**
             * Sync
             * @default false
             */
            sync?: boolean;
        };
        /** AccountDeleted */
        AccountDeleted: {
            /** Account Uid */
            account_uid: string;
            /** Deleted */
            deleted: boolean;
            /** Deleted Portfolio Uids */
            deleted_portfolio_uids: string[];
            /** Deleted Signal Uids */
            deleted_signal_uids: string[];
            /** Ended Portfolio Count */
            ended_portfolio_count: number;
            /** Kept Portfolio Uids */
            kept_portfolio_uids: string[];
            /** Kept Signal Uids */
            kept_signal_uids: string[];
            /**
             * Markets
             * @default null
             */
            markets?: {
                [key: string]: unknown;
            } | null;
        };
        /** AccountDeletionReview */
        AccountDeletionReview: {
            /** Account Uid */
            account_uid: string;
            /** Allowed */
            allowed: boolean;
            /** Bars Feed Count */
            bars_feed_count: number;
            /** Blockers */
            blockers: string[];
            /** Ended Portfolio Count */
            ended_portfolio_count: number;
            /** Portfolio Count */
            portfolio_count: number;
            /** Signal Definition Count */
            signal_definition_count: number;
            /** Warnings */
            warnings: string[];
        };
        /** AccountHolding */
        AccountHolding: {
            /** Account Uid */
            account_uid: string;
            /** Asset Identifier */
            asset_identifier: string;
            /**
             * Asset Uid
             * @default null
             */
            asset_uid?: string | null;
            /**
             * Direction
             * @enum {integer}
             */
            direction: -1 | 1;
            /**
             * Extra Details
             * @default null
             */
            extra_details?: {
                [key: string]: unknown;
            } | null;
            /** Holdings Set Uid */
            holdings_set_uid: string;
            /**
             * Is Trade Snapshot
             * @default null
             */
            is_trade_snapshot?: boolean | null;
            /** Quantity */
            quantity: number | string | null;
            /**
             * Target Trade Time
             * @default null
             */
            target_trade_time?: string | null;
            /**
             * Time Index
             * Format: date-time
             */
            time_index: string;
        };
        /** AccountKeyRequest */
        AccountKeyRequest: {
            /** Account Name */
            account_name: string | null;
            /** Account Uid */
            account_uid: string | null;
            /**
             * Action
             * @enum {string}
             */
            action: "register" | "rotate";
            /** Completed At */
            completed_at: string | null;
            /**
             * Created At
             * Format: date-time
             */
            created_at: string;
            /**
             * Environment
             * @enum {string}
             */
            environment: "paper" | "live";
            /**
             * Expires At
             * Format: date-time
             */
            expires_at: string;
            /**
             * Status
             * @enum {string}
             */
            status: "pending" | "completed" | "cancelled" | "expired";
            /** Uid */
            uid: string;
        };
        /** AccountKeyRequests */
        AccountKeyRequests: {
            /** Items */
            items: components["schemas"]["AccountKeyRequest"][];
        };
        /** AccountKeysRemoved */
        AccountKeysRemoved: {
            /** Account Uid */
            account_uid: string;
            /** Keys Removed */
            keys_removed: boolean;
        };
        /**
         * AccountOwnerResponse
         * @description Who an account belongs to (ADR 0019): ``(uid, uid)`` for a Main Sequence user, or the
         *     gateway application's workload User UID and its opaque person id for an external person.
         */
        AccountOwnerResponse: {
            /** Gateway Uid */
            gateway_uid: string;
            /** User Uid */
            user_uid: string;
        };
        /** AccountPage */
        AccountPage: {
            /**
             * Bulkactions
             * @default null
             */
            bulkActions?: components["schemas"]["BulkActionDefinition"][] | null;
            /** @default null */
            controls?: components["schemas"]["ResourceListControls"] | null;
            /** Items */
            items: (components["schemas"]["AccountResponse"] | components["schemas"]["AddressAccountResponse"])[];
            pageInfo: components["schemas"]["ResourcePageInfo"];
        };
        /** AccountPatch */
        AccountPatch: {
            /**
             * Account Is Active
             * @default null
             */
            account_is_active?: boolean | null;
            /**
             * Account Name
             * @default null
             */
            account_name?: string | null;
            /** @default null */
            credentials?: components["schemas"]["ManagedCredentials"] | null;
            /**
             * Key Request Uid
             * @default null
             */
            key_request_uid?: string | null;
        };
        /**
         * AccountRecord
         * @description One public record, with provider-specific authentication metadata.
         */
        AccountRecord: components["schemas"]["AccountResponse"] | components["schemas"]["AddressAccountResponse"];
        /**
         * AccountResponse
         * @description Existing broker contract. Legacy producers may omit the managed-key defaults.
         */
        AccountResponse: {
            /** Account Is Active */
            account_is_active: boolean;
            /** Account Name */
            account_name: string;
            /** Account Uid */
            account_uid: string;
            /**
             * Buying Power
             * @default null
             */
            buying_power?: unknown | null;
            /**
             * Cash
             * @default null
             */
            cash?: unknown | null;
            /**
             * Credential Source
             * @default managed
             * @enum {string}
             */
            credential_source?: "managed" | "imported";
            /**
             * Credentials Removed
             * @default false
             */
            credentials_removed?: boolean;
            /**
             * Credentials Stored
             * @default true
             */
            credentials_stored?: boolean;
            /**
             * Credentials Updated At
             * @default null
             */
            credentials_updated_at?: unknown | null;
            /**
             * Credentials Updated By User Uid
             * @default null
             */
            credentials_updated_by_user_uid?: string | null;
            /**
             * Currency
             * @default null
             */
            currency?: string | null;
            /**
             * Equity
             * @default null
             */
            equity?: unknown | null;
            /** Is Paper */
            is_paper: boolean;
            /** @default null */
            owner?: components["schemas"]["AccountOwnerResponse"] | null;
            /**
             * Snapshot Time
             * @default null
             */
            snapshot_time?: unknown | null;
            /**
             * Status
             * @default null
             */
            status?: string | null;
            /** Uid */
            uid: string;
            /** Unique Identifier */
            unique_identifier: string;
        };
        /**
         * AccountSyncAllocationDeferred
         * @description Why a sync that published the holdings allocated nothing yet. It is not an error.
         */
        AccountSyncAllocationDeferred: {
            /**
             * Code
             * @description The reason. `portfolio_rebalance_pending`: portfolios of the account target wait for their first rebalance.
             */
            code: string;
            /**
             * Message
             * @description The reason in words, for a person.
             */
            message: string;
            /**
             * Portfolios
             * @description The portfolios the allocation waits for.
             */
            portfolios?: components["schemas"]["AccountSyncPendingRebalance"][];
        };
        /**
         * AccountSyncOperation
         * @description ``ObservableOperation`` answered by ``POST /v1/accounts/{account_uid}/actions/sync``.
         */
        AccountSyncOperation: {
            /**
             * Action
             * @default account_sync
             * @constant
             */
            action?: "account_sync";
            /**
             * Completed At
             * @default null
             */
            completed_at?: string | null;
            /**
             * Created At
             * Format: date-time
             */
            created_at: string;
            /** Current Step */
            current_step: string | null;
            /** @default null */
            error?: components["schemas"]["OperationError"] | null;
            /** Operation Uid */
            operation_uid: string;
            /**
             * Poll After Ms
             * @default 500
             */
            poll_after_ms?: number;
            request: components["schemas"]["AccountSyncRequest"];
            /** @default null */
            result?: components["schemas"]["AccountSyncResult"] | null;
            /**
             * Started At
             * @default null
             */
            started_at?: string | null;
            /**
             * Status
             * @enum {string}
             */
            status: "queued" | "running" | "succeeded" | "failed";
            /** Steps */
            steps: components["schemas"]["OperationStep"][];
            /**
             * Updated At
             * Format: date-time
             */
            updated_at: string;
        };
        /**
         * AccountSyncPendingRebalance
         * @description A portfolio of the account target that waits for its first rebalance.
         */
        AccountSyncPendingRebalance: {
            /**
             * First Rebalance At
             * Format: date-time
             * @description When its first rebalance is due, in UTC. It can be before the sync, when no portfolio run has recorded it yet.
             */
            first_rebalance_at: string;
            /**
             * Portfolio Uid
             * @description ms-markets `Portfolio.uid` of the portfolio the account target names.
             */
            portfolio_uid: string;
            /**
             * Recorded
             * @description Whether a portfolio run has recorded that first rebalance.
             * @default false
             */
            recorded?: boolean;
        };
        /**
         * AccountSyncRequest
         * @description The account one sync operation captures; the endpoint itself takes no body.
         */
        AccountSyncRequest: {
            /**
             * Account Uid
             * @description ms-markets `Account.uid` of the synced account.
             */
            account_uid: string;
        };
        /**
         * AccountSyncResult
         * @description What a succeeded account sync published, and what it allocated to the account's funds.
         *
         *     Fields this release does not know are ignored, so a connector on a newer release does
         *     not break its callers.
         */
        AccountSyncResult: {
            /**
             * Account Uid
             * @description ms-markets `Account.uid` of the synced account.
             */
            account_uid: string;
            /**
             * Allocation Applied
             * @description True when this sync wrote the allocation. False when the same allocation was already written, or nothing was allocated.
             * @default false
             */
            allocation_applied?: boolean;
            /**
             * @description Why nothing was allocated yet, or `null` when no allocation is waiting.
             * @default null
             */
            allocation_deferred?: components["schemas"]["AccountSyncAllocationDeferred"] | null;
            /**
             * Extra
             * @description Anything one venue adds, such as `unresolved_symbols`. Callers never depend on it.
             */
            extra?: {
                [key: string]: unknown;
            };
            /**
             * Holdings Rows
             * @description How many holding rows the snapshot has.
             */
            holdings_rows: number;
            /**
             * Holdings Set Uid
             * @description The `AccountHoldingsSet` the sync published, or `null` when it published none.
             */
            holdings_set_uid: string | null;
            /**
             * Lines
             * @description The snapshot's allocation, per owner and asset: the target, what was assigned and `delta = target - assigned`.
             */
            lines?: components["schemas"]["AccountVirtualFundAllocationLine"][];
            /**
             * Position Set Uid
             * @description The `PositionSet` the snapshot was allocated against: the account target in force. `null` when the sync allocated against none.
             * @default null
             */
            position_set_uid?: string | null;
            /**
             * Time Index
             * Format: date-time
             * @description The holdings snapshot's time, in UTC.
             */
            time_index: string;
        };
        /**
         * AccountVirtualFundAllocationLine
         * @description What one owner should hold of one asset, what it gets, and the difference, in units.
         *
         *     ``delta = target - assigned``. Positive: units are missing. Negative: there are more
         *     units than the target asks for.
         */
        AccountVirtualFundAllocationLine: {
            /** Asset Identifier */
            asset_identifier: string;
            /** Asset Uid */
            asset_uid: string;
            /** Assigned */
            assigned: number;
            /** Delta */
            delta: number;
            /**
             * Owner
             * @enum {string}
             */
            owner: "fund" | "direct";
            /** Target */
            target: number;
            /**
             * Target Portfolio Uid
             * @default null
             */
            target_portfolio_uid?: string | null;
            /**
             * Virtual Fund Unique Identifier
             * @default null
             */
            virtual_fund_unique_identifier?: string | null;
        };
        /**
         * AddressAccountResponse
         * @description Public-address reader. Require an explicit discriminator on the wire.
         */
        AddressAccountResponse: {
            /** Account Is Active */
            account_is_active: boolean;
            /** Account Name */
            account_name: string;
            /** Account Uid */
            account_uid: string;
            /**
             * Address
             * @default null
             */
            address?: string | null;
            /**
             * Api Wallet Address
             * @default null
             */
            api_wallet_address?: string | null;
            /**
             * Buying Power
             * @default null
             */
            buying_power?: unknown | null;
            /**
             * Cash
             * @default null
             */
            cash?: unknown | null;
            /**
             * Credential Source
             * @constant
             */
            credential_source: "none";
            /**
             * Credentials Removed
             * @default false
             * @constant
             */
            credentials_removed?: false;
            /**
             * Credentials Stored
             * @default false
             * @constant
             */
            credentials_stored?: false;
            /**
             * Currency
             * @default null
             */
            currency?: string | null;
            /**
             * Equity
             * @default null
             */
            equity?: unknown | null;
            /** Is Paper */
            is_paper: boolean;
            /** Network */
            network: string;
            /** @default null */
            owner?: components["schemas"]["AccountOwnerResponse"] | null;
            /**
             * Snapshot Time
             * @default null
             */
            snapshot_time?: unknown | null;
            /**
             * Status
             * @default null
             */
            status?: string | null;
            /** Uid */
            uid: string;
            /** Unique Identifier */
            unique_identifier: string;
        };
        /**
         * AddressRegistration
         * @description Example request for a public EVM address. Enrollment policy is server-owned.
         */
        AddressRegistration: {
            /** Account Name */
            account_name: string;
            /** Address */
            address: string;
            /**
             * Network
             * @enum {string}
             */
            network: "testnet" | "mainnet";
        };
        /**
         * ApiWalletEnrollment
         * @description Write-only delegated EVM credential, submitted separately from registration.
         */
        ApiWalletEnrollment: {
            /** Address */
            address: string;
            /** Api Wallet Address */
            api_wallet_address: string;
            /**
             * Api Wallet Private Key
             * Format: password
             */
            api_wallet_private_key: string;
            /**
             * Network
             * @enum {string}
             */
            network: "testnet" | "mainnet";
        };
        /** BulkActionConfirmation */
        BulkActionConfirmation: {
            /** Button Label */
            button_label: string;
            /** Title */
            title: string;
            /** Warning */
            warning: string;
            /** Word */
            word: string;
        };
        /**
         * BulkActionDefinition
         * @description One action a resource list offers on a selection.
         */
        BulkActionDefinition: {
            /** @default null */
            confirmation?: components["schemas"]["BulkActionConfirmation"] | null;
            /** Endpoint */
            endpoint: string;
            /** Id */
            id: string;
            /** Label */
            label: string;
            /**
             * Method
             * @constant
             */
            method: "POST";
            /** Options */
            options: components["schemas"]["BulkActionOption"][];
            /**
             * Preflight Endpoint
             * @default null
             */
            preflight_endpoint?: string | null;
            /** Selection Modes */
            selection_modes: ("explicit" | "all_matching")[];
            /**
             * Tone
             * @default null
             */
            tone?: ("default" | "primary" | "warning" | "danger") | null;
        };
        /** BulkActionOption */
        BulkActionOption: {
            /** Default */
            default: boolean;
            /** Description */
            description: string;
            /** Key */
            key: string;
            /** Label */
            label: string;
            /**
             * Type
             * @constant
             */
            type: "boolean";
        };
        /**
         * CapabilityFeature
         * @description One capability as a feature flag: ``id`` is the capability key.
         */
        CapabilityFeature: {
            /** Id */
            id: string;
            /**
             * Status
             * @enum {string}
             */
            status: "available" | "partial";
        };
        /** CapabilitySummary */
        CapabilitySummary: {
            /** Actions */
            actions: string[];
            /**
             * Availability
             * @enum {string}
             */
            availability: "available" | "partial";
            /** Contents */
            contents: string[];
            /** Key */
            key: string;
            /** Name */
            name: string;
            /** Purpose */
            purpose: string;
            /** Surfaces */
            surfaces: string[];
        };
        /**
         * ConnectorConfiguration
         * @description Optional server-supplied project metadata. Callers never choose the acting user.
         */
        ConnectorConfiguration: {
            /** @default null */
            account_access?: components["schemas"]["AccountAccess"] | null;
            /**
             * Account Family
             * @default null
             */
            account_family?: string | null;
            /**
             * Agent Uid
             * @default null
             */
            agent_uid?: string | null;
            /**
             * Migrated Market Data Profiles
             * @default null
             */
            migrated_market_data_profiles?: string[] | null;
            /**
             * Organization Environment Name
             * @default null
             */
            organization_environment_name?: string | null;
            /**
             * Organization Environment Uid
             * @default null
             */
            organization_environment_uid?: string | null;
            /**
             * Paper Environment
             * @default null
             */
            paper_environment?: string | null;
            /**
             * Request User Uid
             * @default null
             */
            request_user_uid?: string | null;
        };
        /**
         * ExplorerCatalog
         * @description Omission preserves older catalogs. An explicit empty object disables everything.
         */
        ExplorerCatalog: {
            /** @default null */
            accounts?: components["schemas"]["AccountCapabilities"] | null;
            /** Capabilities */
            capabilities: components["schemas"]["CapabilitySummary"][];
            /**
             * Features
             * @description The same catalog as feature flags, for callers that probe one capability.
             */
            features?: components["schemas"]["CapabilityFeature"][];
        };
        /** HoldingsPage */
        HoldingsPage: {
            /**
             * Bulkactions
             * @default null
             */
            bulkActions?: components["schemas"]["BulkActionDefinition"][] | null;
            /** @default null */
            controls?: components["schemas"]["ResourceListControls"] | null;
            /** Items */
            items: components["schemas"]["AccountHolding"][];
            pageInfo: components["schemas"]["ResourcePageInfo"];
        };
        /** ManagedCredentials */
        ManagedCredentials: {
            /**
             * Api Key
             * Format: password
             */
            api_key: string;
            /**
             * Secret Key
             * Format: password
             */
            secret_key: string;
            /**
             * Source
             * @constant
             */
            source: "managed";
        };
        /** ManagedRegistration */
        ManagedRegistration: {
            /** Account Name */
            account_name: string;
            credentials: components["schemas"]["ManagedCredentials"];
            /**
             * Environment
             * @enum {string}
             */
            environment: "paper" | "live";
            /**
             * Key Request Uid
             * @default null
             */
            key_request_uid?: string | null;
        };
        /** OperationError */
        OperationError: {
            /** Code */
            code: string;
            /** Message */
            message: string;
            /**
             * Retryable
             * @default false
             */
            retryable?: boolean;
        };
        /** OperationStep */
        OperationStep: {
            /**
             * Completed At
             * @default null
             */
            completed_at?: string | null;
            /** Key */
            key: string;
            /** Label */
            label: string;
            /**
             * Message
             * @default null
             */
            message?: string | null;
            /**
             * Started At
             * @default null
             */
            started_at?: string | null;
            /**
             * Status
             * @default pending
             * @enum {string}
             */
            status?: "pending" | "running" | "succeeded" | "failed" | "skipped";
        };
        /**
         * RegistrationReview
         * @description Public preflight summary. Credentials are only in the provider's request.
         */
        RegistrationReview: {
            /**
             * Account Number
             * @default null
             */
            account_number?: string | null;
            /** Account Unique Identifier */
            account_unique_identifier: string;
            /**
             * Address
             * @default null
             */
            address?: string | null;
            /**
             * Allowed
             * @default true
             */
            allowed?: boolean;
            /** Blockers */
            blockers?: string[];
            /**
             * Cash
             * @default null
             */
            cash?: number | string | null;
            /** Cash Asset Identifiers To Ensure */
            cash_asset_identifiers_to_ensure?: string[];
            /**
             * Credential Source
             * @default null
             */
            credential_source?: string | null;
            /**
             * Equity
             * @default null
             */
            equity?: number | string | null;
            /** Is Paper */
            is_paper: boolean;
            /**
             * Network
             * @default null
             */
            network?: ("mainnet" | "testnet") | null;
            /**
             * Status
             * @default null
             */
            status?: string | null;
            /** Unresolved Symbols */
            unresolved_symbols: string[];
            /** Would Write Holdings */
            would_write_holdings: number;
        };
        /** ResourceBooleanFilter */
        ResourceBooleanFilter: {
            /** Key */
            key: string;
            /** Label */
            label: string;
            /**
             * @description discriminator enum property added by openapi-typescript
             * @enum {string}
             */
            type: "boolean";
        };
        /**
         * ResourceColumn
         * @description One column. Without ``value_path`` the frontend renders it with its own column of that id.
         */
        ResourceColumn: {
            /**
             * Align
             * @default null
             */
            align?: ("start" | "center" | "end") | null;
            /**
             * Data Type
             * @default null
             */
            data_type?: ("text" | "number" | "boolean" | "date" | "datetime" | "badge" | "list" | "json") | null;
            /**
             * Default Visible
             * @default true
             */
            default_visible?: boolean;
            /**
             * Extensions
             * @default null
             */
            extensions?: {
                [key: string]: unknown;
            } | null;
            /**
             * Filter Key
             * @default null
             */
            filter_key?: string | null;
            /** Header */
            header: string;
            /**
             * Hideable
             * @default true
             */
            hideable?: boolean;
            /** Id */
            id: string;
            /**
             * Importance
             * @default null
             */
            importance?: ("primary" | "secondary" | "tertiary") | null;
            /**
             * Sortable Key
             * @default null
             */
            sortable_key?: string | null;
            /**
             * Value Path
             * @default null
             */
            value_path?: string | null;
        };
        /** ResourceDescriptor */
        ResourceDescriptor: {
            /**
             * Extensions
             * @default null
             */
            extensions?: {
                [key: string]: unknown;
            } | null;
            /** Id */
            id: string;
            identity: components["schemas"]["ResourceIdentity"];
            /** Item Label */
            item_label: string;
            /** Label */
            label: string;
        };
        /**
         * ResourceDiscoveryResponse
         * @description API schema name for the shared resource discovery contract.
         */
        ResourceDiscoveryResponse: {
            /** Bulk Actions */
            bulk_actions: components["schemas"]["BulkActionDefinition"][];
            /**
             * Contract
             * @default command-center.resource_discovery@v1
             * @constant
             */
            contract?: "command-center.resource_discovery@v1";
            /**
             * Extensions
             * @default null
             */
            extensions?: {
                [key: string]: unknown;
            } | null;
            list: components["schemas"]["ResourceListDiscovery"];
            resource: components["schemas"]["ResourceDescriptor"];
        };
        /** ResourceFilterOption */
        ResourceFilterOption: {
            /** Label */
            label: string;
            /** Value */
            value: boolean | number | string;
        };
        /** ResourceIdentity */
        ResourceIdentity: {
            /** Fields */
            fields: string[];
        };
        /** ResourceListControls */
        ResourceListControls: {
            /** Filters */
            filters: (components["schemas"]["ResourceTextFilter"] | components["schemas"]["ResourceBooleanFilter"] | components["schemas"]["ResourceSelectFilter"])[];
            /** Ordering */
            ordering: string[];
            search: components["schemas"]["ResourceSearchControl"] | null;
        };
        /** ResourceListDiscovery */
        ResourceListDiscovery: {
            /** Columns */
            columns: components["schemas"]["ResourceColumn"][];
            controls: components["schemas"]["ResourceListControls"];
        };
        /** ResourcePageInfo */
        ResourcePageInfo: {
            /** Hasnextpage */
            hasNextPage: boolean;
            /** Haspreviouspage */
            hasPreviousPage: boolean;
            /** Pageindex */
            pageIndex: number;
            /** Pagesize */
            pageSize: number;
            /** Totalitems */
            totalItems: number;
        };
        /** ResourceSearchControl */
        ResourceSearchControl: {
            /** Fields */
            fields: string[];
            /** Placeholder */
            placeholder: string;
        };
        /** ResourceSelectFilter */
        ResourceSelectFilter: {
            /** Key */
            key: string;
            /** Label */
            label: string;
            /** Options */
            options: components["schemas"]["ResourceFilterOption"][];
            /**
             * @description discriminator enum property added by openapi-typescript
             * @enum {string}
             */
            type: "select";
        };
        /** ResourceTextFilter */
        ResourceTextFilter: {
            /** Key */
            key: string;
            /** Label */
            label: string;
            /**
             * @description discriminator enum property added by openapi-typescript
             * @enum {string}
             */
            type: "text";
        };
    };
    responses: never;
    parameters: never;
    requestBodies: never;
    headers: never;
    pathItems: never;
}
export type $defs = Record<string, never>;
export interface operations {
    accounts: {
        parameters: {
            query?: {
                active?: boolean;
                is_paper?: boolean;
                limit?: number;
                offset?: number;
                ordering?: string;
                search?: string;
            };
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Account connector response */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["AccountPage"];
                };
            };
        };
    };
    register: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** @description Provider-defined registration fields. Never include an owner. */
        requestBody: {
            content: {
                "application/json": {
                    [key: string]: unknown;
                };
            };
        };
        responses: {
            /** @description Account connector response */
            201: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["AccountRecord"];
                };
            };
        };
    };
    detail: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                account_uid: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Account connector response */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["AccountRecord"];
                };
            };
        };
    };
    deleteAccount: {
        parameters: {
            query: {
                /** @description Exactly DELETE followed by a space and the account UID. */
                confirm: string;
            };
            header?: never;
            path: {
                account_uid: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Account connector response */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["AccountDeleted"];
                };
            };
        };
    };
    update: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                account_uid: string;
            };
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["AccountPatch"];
            };
        };
        responses: {
            /** @description Account connector response */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["AccountRecord"];
                };
            };
        };
    };
    deletionReview: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                account_uid: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Account connector response */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["AccountDeletionReview"];
                };
            };
        };
    };
    enrollApiWallet: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                account_uid: string;
            };
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["ApiWalletEnrollment"];
            };
        };
        responses: {
            /** @description Account connector response */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["AddressAccountResponse"];
                };
            };
        };
    };
    removeKeys: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                account_uid: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Account connector response */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["AccountKeysRemoved"];
                };
            };
        };
    };
    sync: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                account_uid: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Account connector response */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["AccountSyncOperation"];
                };
            };
            /** @description Account connector response */
            202: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["AccountSyncOperation"];
                };
            };
        };
    };
    history: {
        parameters: {
            query?: {
                asset_identifier?: string[];
                limit?: number;
                offset?: number;
                ordering?: string;
            };
            header?: never;
            path: {
                account_uid: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Account connector response */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["HoldingsPage"];
                };
            };
        };
    };
    historyDiscovery: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                account_uid: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Account connector response */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ResourceDiscoveryResponse"];
                };
            };
        };
    };
    latest: {
        parameters: {
            query?: {
                asset_identifier?: string[];
                limit?: number;
                offset?: number;
                ordering?: string;
            };
            header?: never;
            path: {
                account_uid: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Account connector response */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["HoldingsPage"];
                };
            };
        };
    };
    latestDiscovery: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                account_uid: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Account connector response */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ResourceDiscoveryResponse"];
                };
            };
        };
    };
    discovery: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Account connector response */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ResourceDiscoveryResponse"];
                };
            };
        };
    };
    keyRequests: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Account connector response */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["AccountKeyRequests"];
                };
            };
        };
    };
    keyRequest: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                key_request_uid: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Account connector response */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["AccountKeyRequest"];
                };
            };
        };
    };
    cancelRequest: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                key_request_uid: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Account connector response */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["AccountKeyRequest"];
                };
            };
        };
    };
    preflight: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** @description Provider-defined registration fields. Never include an owner. */
        requestBody: {
            content: {
                "application/json": {
                    [key: string]: unknown;
                };
            };
        };
        responses: {
            /** @description Account connector response */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["RegistrationReview"];
                };
            };
        };
    };
    operation: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                operation_uid: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Account connector response */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["AccountSyncOperation"];
                };
            };
        };
    };
    recover: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                operation_uid: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Account connector response */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["AccountSyncOperation"];
                };
            };
        };
    };
    capabilities: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Account connector response */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ExplorerCatalog"];
                };
            };
        };
    };
    configuration: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Account connector response */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ConnectorConfiguration"];
                };
            };
        };
    };
}
