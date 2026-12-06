# Shopify agent team: virtual employees inside the Shopify admin

An embedded Shopify app that opens a ready-made team of AI agents inside the Shopify admin of a French food e-shop:
the agents on the left, a conversation on the right, threads, scheduled routines, and a **validation card for every
change**. Agents read the shop freely; nothing is written to Shopify until a human clicks "Validate".

Pilot built in November 2026 on a Shopify development store with a fictional catalogue. Interface in French.

![The team in the app](docs/preview.png)

## The team

Sixteen agents, grouped by department (Sales and customers, Catalogue, Site and design, Steering). A team lead,
Xipi, routes vague requests to the right colleague and summarises. Examples:

| Agent | Job | Reads | Can propose (human validation) |
|---|---|---|---|
| Margot | customer service and orders | orders, customer notes | a reply to a customer (kept as a draft, never sent) |
| Léon | product pages and SEO | catalogue | description, title, SEO title, meta description |
| Rose | stock and stock-outs | stock + 30-day sales | restock, set a sold-out product to draft |
| Paul | sales reporting | orders | nothing (read-only) |
| Hugo, Iris, Max, Lina, Théo, Sam, Alma, Nina, Victor, Jade, Jules | quality checks, design, theme dev, conversion, speed, tracking, AI visibility (GEO), content, ads, B2B, shipping | depends on the job | depends on the job |

Each agent has a job sheet (`competences/<key>.md`, in French) written from real field work on French food e-shops
(client names replaced by "Boutique A", "Chocolatier B"...) and current rules (EU Omnibus price display, INCO food
labelling, GPSR, accessibility act, Consent Mode v2, Core Web Vitals). Each agent also has a placeholder identity
(`example.com` e-mail, phone numbers from the range reserved for fiction) and routines that ship switched off.

## Safety model

1. **Agents never write to Shopify.** Each turn runs `claude -p` with `--strict-mcp-config`, no shell, no file tools
   and a single MCP server (`agent_mcp.py`) that only has read tools and `proposer_action`. A proposal becomes a
   before/after card; only the Validate click triggers the mutation, executed by the server (`boutique.py`), which
   re-reads the object afterwards.

   ![A validation card, applied on the development store](docs/validation-card.png)

2. **Some mutations are refused even after validation**: billing, app and staff plumbing, access tokens, publishing
   or deleting a theme, bulk operations (`MUTATIONS_INTERDITES` in `boutique.py`). Irreversible ones are flagged.
3. **The Shopify token never leaves the server.** Offline token obtained by token exchange on first load, stored
   outside Git (chmod 600), never logged nor shown to an agent. The app secret comes from `shopify app dev`
   environment variables.
4. **Nothing goes through the tunnel without a session token.** Relayed requests must carry an App Bridge session
   token signed with the app secret; webhooks are checked by HMAC. The demo script refuses any shop that is not a
   development store.
5. **Theme changes go to a draft copy only.** The Admin API refuses theme writes to an app without a Shopify
   exemption, so validated theme edits go through the operator's Shopify CLI (`theme duplicate`, `push --only`);
   `--allow-live` and `--publish` are refused in code.

Event triggers without an LLM: the `orders/create` webhook routes a customer note to Margot and a low stock (≤ 5) on
an ordered item to Rose.

## Run it (on a development store, never a client store)

Requirements: Shopify CLI, Python 3.11+, Claude Code logged in (`claude`), a Shopify Partner account.

```sh
shopify app dev                     # log in, create the app, pick the development store, tunnel
python3 scripts/catalogue_demo.py   # 12 fictional delicatessen products + 18 test orders (no e-mails sent)
```

Then open Apps → *Équipe e-commerce* in the Shopify admin. Without the admin: `AGENT_PORT=8794 python3 serveur.py`
and http://127.0.0.1:8794 (read-only until the app is installed). Set `client_id` in `shopify.app.toml` to your own app.

## Files

| File | Role |
|---|---|
| `serveur.py` | agent server: `claude -p` turns, threads, SSE streaming, routines, Shopify auth, proposals, webhooks |
| `boutique.py` | session token, token exchange, Admin GraphQL, reads, validated writes, forbidden mutations |
| `agent_mcp.py` | agent tools: catalogue, orders, stock, sales, checks, themes, page weight, proposals, memory, colleagues |
| `equipe.py` | the preconfigured team (missions, identities, routines) |
| `competences/` | one job sheet per agent + a shared base |
| `magasin.py`, `web/` | storage and interface (vanilla JS, no build step) |
| `scripts/catalogue_demo.py` | deliberately imperfect test catalogue (empty descriptions, low stock, stock-out, notes) |

## Stack

Python 3 standard library HTTP server, Shopify Admin GraphQL API, App Bridge session tokens, Shopify CLI, Claude
Code in headless mode with MCP (Anthropic models, or an Anthropic-compatible endpoint), vanilla JS front end.

## Known limits

The engine runs on the operator's Claude subscription on his own Mac; a client deployment would need an API key in
the client's name or dedicated hosting. Validated customer replies stay drafts. Abandoned carts are not covered yet.

## Human × AI

Bertrand Vernot set the brief (food e-commerce, validation before any write, development store only), the team and
its departments, and wrote down the field lessons the job sheets are built on. Claude Code sessions built the app,
the safety rules in code and the test catalogue, and checked the flows on the development store.

Licence: MIT.
