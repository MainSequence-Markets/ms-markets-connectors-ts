// A consumer compiled against the built package. Test data only. No platform credentials.
import React from "react";
import { createRoot } from "react-dom/client";
import "@dev-mainsequence/command-center-sdk/theme/styles.css";
import "@dev-mainsequence/command-center-sdk/styles.css";
import "@dev-mainsequence/markets-connectors/styles.css";
import { connectorFor } from "../examples/adapters.js";
import {
  ConnectorApplication,
  type ApiTransport,
} from "@dev-mainsequence/markets-connectors";
const transport: ApiTransport = {
  async request(path, init) {
    const response = await fetch(path, init);
    if (!response.ok) throw new Error("Request rejected");
    return response.json();
  },
};
const keyless = location.search.includes("address");
const connector = connectorFor(keyless);
createRoot(document.getElementById("root")!).render(
  <ConnectorApplication
    connector={connector}
    sessionKey="fixture"
    transport={transport}
  />,
);
