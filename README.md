# AI Customer Support Copilot

**Soundline** is an independent support workspace for a fictional audio retailer. Open a customer ticket, verify the order, check store policies, then draft a reply using your own AI account through [TensorPass AI Connect](https://github.com/tensorpass/aiconnect). An agent reviews and copies the result. The application never sends email or changes orders.

![Soundline support inbox with order status for Maya Chen](docs/inbox.png)

[Shipping policy lookup](docs/policy.png) · [Mobile inventory check](docs/mobile.png)

## Run locally

Use Node.js 26 with npm. The server runs TypeScript directly and uses Node’s built-in SQLite. No separate database, provider API key or cloud service is needed for the inbox or manual tools.

```sh
git clone https://github.com/bankking00/ai-support-copilot.git
cd ai-support-copilot
npm ci
npm run dev
```

Open **http://127.0.0.1:4173** in a browser tab. On Windows use `npm.cmd` if PowerShell blocks npm scripts. Stop the server with Ctrl+C. To test the production assets, run `npm run build` followed by `npm start` from the repository root.

### Try a support case

1. Open Maya Chen’s ticket. The order card calls MCP to retrieve order 10482.
2. Expand **Policies**, choose Shipping and click the arrow. Compare the policy with the delivery estimate.
3. Search **Products** for Arc to compare colors. Check **Inventory** for H02 or S01 to see available and out-of-stock examples.
4. Write a reply, switch tickets, then return. Each ticket keeps its own draft in memory until reload. **Copy reply** places the text on the clipboard for human review.

### Generate a real reply

Install [AI Wallet](https://tensorpass.app/wallet) in a supported browser, connect a model account and allow access to the local site. Reload after installation. Select **Connect wallet**, approve the connection, then choose **Draft with AI**. Provider usage limits and fees may apply. Check the facts against the order and policy before using the draft.

The application also accepts an optional public TensorPass site key for a registered site. Set `VITE_TENSORPASS_SITE_KEY` in an untracked `.env.local` before starting Vite or building. Vite exposes these values to the browser. Never put provider credentials or private tokens there. Leave this unset for wallet-only use. An SDK warning about a missing key is expected in that mode.

Without a connected account or eligible site session, the UI offers connection guidance. There is no simulated reply. Draft requests time out after 90 seconds. Stop or switch tickets to cancel a request. On failure the existing draft stays intact.

## How it works

- **React 19, Vite and TypeScript** render the searchable inbox, editor and order context in `main.tsx`. The mobile layout starts with the inbox and opens one ticket at a time.
- **TensorPass AI Connect** manages account state with `AiConnect` and `answeringState`. Each draft starts a fresh `runConversation` with the selected ticket’s name, message and order ID. The model can call the same `McpToolSource` used by the manual controls. Only a completed answer replaces the editor contents.
- **Express** serves the UI and `GET /api/tickets` on one loopback origin. `server.ts` creates a stateless MCP server for each `POST /api/mcp` using Streamable HTTP with JSON responses. Zod checks inputs and parameterized SQLite queries return records.
- **SQLite** seeds five customers, five orders, five tickets, five products and three policies on startup. All dates and records are fictional snapshots. Restarting resets the database.

| MCP tool | Example input | Result |
| --- | --- | --- |
| `check_order` | `{"orderId":"10482"}` | Item, price in USD, order status and delivery |
| `search_products` | `{"query":"arc"}` | Products matching a name, color or SKU |
| `check_inventory` | `{"sku":"S01"}` | Available units, including zero |
| `get_policy` | `{"topic":"Returns"}` | Shipping, Returns or Warranty policy |

No matches yield an empty array. A tool error is distinct from an empty result. The inbox and order card offer retries, and each manual lookup can be resubmitted.

## Verification

```sh
npm test
npm run build
npm run browser
npm audit
```

The Node suite starts an ephemeral HTTP server and exercises discovery, all four tools, invalid input, literal SQL characters, missing records and zero stock via the real TensorPass SDK. The browser suite requires the production build and installed Google Chrome. For Playwright Chromium, run `npx playwright install chromium` and set `BROWSER_CHANNEL=chromium` in your shell. Use a build without a site key for the disconnected-wallet scenario.

Playwright launches a clean browser, checks failure recovery by interrupting HTTP requests, tests ticket switching and tool results, checks seven viewport widths and refreshes the PNGs in `docs/`. It does not sign in to a provider. To verify generation manually, connect an account and compare a draft for ticket 2841 against the shipping policy and order card. Also test cancellation and confirm the previous draft remains.

## Scope and privacy

This portfolio demo is designed for local use with fictional data. Drafting shares ticket details and requested tool results with the selected AI service. The read-only tools can access any sample order. The server has no agent authentication or tenant isolation. Before using real customer records, enforce identity and record-level authorization on the server, minimize model inputs, and add audit, retention and rate-limit controls. Model output always needs human review.

Independent project by [bankking00](https://github.com/bankking00). No affiliation with TensorPass is implied.
