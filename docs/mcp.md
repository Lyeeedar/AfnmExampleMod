---
layout: default
title: Game MCP server
nav_order: 12
description: 'Connect a local MCP client to Ascend from Nine Mountains and use its game state, screen and loadout tools.'
permalink: /mcp/
---

# Game MCP server

Ascend from Nine Mountains includes a Model Context Protocol (MCP) server. A client on the same computer can read the loaded character, inspect the current screen and take actions such as buying items or changing a combat style. You can use it without installing a mod.

**Actions affect your normal save.** The server requires no password or token. While it is enabled, other software on your computer can also connect. Enable it only when you trust the local software and the agent you connect. Keep the port private.

## Connect a client

1. Load a save and open **Settings → MCP**.
2. Leave the port at `39922` or choose an available port from `1024` to `65535`. Select **Enable MCP**.
3. Add a **Streamable HTTP** server to your MCP client. Copy the URL shown in the game. The default is `http://127.0.0.1:39922/mcp`.
4. Close Settings. Ask the client to call `get_game_state` with `{}`. Check the character name and location before allowing any changes.

Select **Disable MCP** or quit the game to stop access. Disable the server before changing ports. Returning to the main menu leaves the server running, so check the active character again after switching saves.

If your client is already connected, skip to [reading game data](#read-game-data), [using the current screen](#use-the-current-screen) or [configuring combat and crafting](#configure-combat-and-crafting).

## HTTP endpoint

All ten tools share **`POST /mcp`**. The server accepts stateless JSON-RPC requests and returns JSON responses. There are no separate URLs for individual tools, resources or prompts.

| Request setting | Value |
| --- | --- |
| URL | `http://127.0.0.1:39922/mcp` with the port shown in Settings |
| Host | `127.0.0.1:<port>` exactly. Use the numeric address even on the same machine. |
| Content-Type | `application/json` |
| Accept | `application/json, text/event-stream` |
| Origin | Omit this header. The server rejects requests that include it. |

MCP clients handle initialization and discovery automatically. For a direct HTTP integration, send each of the following JSON objects in a separate POST. Start with `initialize` and use the returned protocol version in the `MCP-Protocol-Version` header on subsequent requests.

```json
{
  "jsonrpc": "2.0",
  "id": 1,
  "method": "initialize",
  "params": {
    "protocolVersion": "2025-11-25",
    "capabilities": {},
    "clientInfo": { "name": "afnm-example", "version": "1.0.0" }
  }
}
```

Confirm initialization, then request the available tools and their input schemas.

```json
{ "jsonrpc": "2.0", "method": "notifications/initialized" }
```

```json
{ "jsonrpc": "2.0", "id": 2, "method": "tools/list" }
```

Use `tools/call` with a tool name and its arguments. This request reads the current character overview.

```json
{
  "jsonrpc": "2.0",
  "id": 3,
  "method": "tools/call",
  "params": { "name": "get_game_state", "arguments": {} }
}
```

Check for a JSON-RPC `error` or `result.isError` before using the response. Successful tool calls return JSON encoded as text in `result.content[0].text`. Errors can also contain plain text. The examples below show just the `arguments` object.

## Read game data

| Tool | What it returns |
| --- | --- |
| `get_game_state` | A snapshot of one `section`. With no arguments it returns `overview`. |
| `search_game_data` | Matching entries from a searchable section. Supply both `section` and a nonempty `query`. All search terms must match, regardless of case. |

The game exposes selected fields from the loaded save and live screen. It does not return a raw save or a catalogue of all game content.

| Section | What you can read | Searchable |
| --- | --- | --- |
| `overview`, `character`, `location` | Character, realm, resources, current location and character details | No |
| `cultivation`, `innerWorld` | Breakthrough progress, bottlenecks, aspects, figments and rewards | No |
| `expedition`, `sect` | Expedition team, exploration and loot, sect rank, services and disciples | No |
| `inventory`, `recipes` | Carried and stored items, quantities and known recipes | Yes |
| `skills`, `craftingSkills` | Learned combat and crafting techniques, costs and effects | Yes |
| `stances`, `craftingLoadout` | Active configurations, saved combat style IDs, slot limits and revisions | No |
| `stanceConditions` | Condition keys and units for stance rules | Yes |
| `quests`, `calendar` | Quest progress, revealed steps and scheduled events | Yes |
| `combat`, `combatSummary` | Current combatants and round, or the latest completed fight and its outcome | No |
| `crafting` | Active recipe, progress, condition and crafting stats | No |
| `combatLog`, `craftingLog` | Log entries, newest first | Yes |
| `screen`, `event` | Active screen, event step, speaker and recent text | No |
| `screenText`, `screenTooltips` | Visible text and tooltip labels on the active screen or top dialog | Yes |

For example, call `search_game_data` to find learned techniques with healing effects.

```json
{ "section": "skills", "query": "heal", "limit": 5 }
```

Copy a result's `id` into `get_game_state` to inspect that technique. Use the ID exactly as returned, even if its display name is translated.

```json
{ "section": "skills", "id": "<technique ID>" }
```

- **Detail.** Use `detail: true` for expanded rows or mechanics such as combat buffs. Use `compact: true` on `crafting` for turn progress, resources, buff stacks and quality tiers.
- **Pagination.** Start at `offset: 0`. The default `limit` is 10 and the maximum is 25. Pages can shrink to fit the 12,000-character budget. Use the returned `nextOffset` until it is `null`.
- **Nested fields.** Follow omission markers with a `path` of field names or string indices. For collections, supply an `id` first. For example, use `{"section":"screenTooltips","id":"<tooltip ID>","path":["text"]}` to read a long tooltip. When `unit` is `characters`, offsets count characters.

## Use the current screen

Start with a **flow** when the screen offers one. A flow lets you submit a complete decision, such as a basket of purchases, an equipment loadout, a garden planting plan or a crafting turn. Use individual actions for navigation, event choices and other available controls.

| Tool | Arguments and behaviour |
| --- | --- |
| `get_screen_flows` | Call with `{}` to list available flows. Inspect one with `id` and `detail: true` for its `revision`, `inputSchema`, state and options. |
| `perform_screen_flow` | Supply the inspected `id`, `revision` and an `input` object matching that flow's schema. Set `dryRun: true` to validate without acting. |
| `list_game_actions` | Call with `{}` or filter by `query`. Each entry in `actions` has an `id` and a `label`. |
| `perform_game_action` | Supply only the `id` from the latest action list. This immediately requests the action, including normal costs. It has no dry run. |

Both listing tools accept `query`, `offset` and `limit`. When inspecting a flow by ID, `query` filters its options. Use `optionId` to expand one option or `target: "state"` or `target: "schema"` to inspect those fields separately. Each supports `path` and pagination.

### Preview a purchase

Open a shop with an empty basket. Call `get_screen_flows` with `{}`, then inspect the purchase flow with `{"id":"<flow ID>","detail":true}`. Pick an available item from `options.data` and check its price and quantity. For one unbundled item costing at most 10 units of the shop's currency, call `perform_screen_flow` with the values from that inspection.

```json
{
  "id": "<flow ID>",
  "revision": "<flow revision>",
  "input": {
    "items": [{ "id": "<item option ID>", "quantity": 1 }],
    "maxTotalCost": 10
  },
  "dryRun": true
}
```

Review the quoted total. To buy, repeat the call with `dryRun: false`. Omitting `dryRun` also commits the purchase. Refresh the game state and discover available flows and actions again.

### Play a crafting turn

Inspect the `crafting_turn` flow with `detail: true` and `compact: true` to see progress, resources and technique options. You can submit one technique or a sequence of up to 12. A dry run checks all technique IDs and the first turn. Later turns depend on the results of earlier ones. If the response contains a `newRevision`, use it with the same flow ID for the next turn. Otherwise inspect the screen again.

### Choose an individual action

While inspecting an unknown recipe in English, call `list_game_actions` with `{"query":"Learn"}`. Check the label carefully. **Learn 1** and **Learn All** have different effects. To learn just the selected recipe, pass the ID for **Learn 1** to `perform_game_action` as `{"id":"<action ID>"}`. Read the game state and list actions again after the screen updates.

Only controls exposed by the game are available. The client cannot send arbitrary keystrokes, clicks or Redux actions, or change MCP settings through these tools.

## Configure combat and crafting

Read `get_game_state` with `{"section":"stances"}` for combat or `{"section":"craftingLoadout"}` for crafting. Copy **`data.revision`** into **`expectedRevision`** for each tool below. Check slot limits and use learned technique IDs from `skills` or `craftingSkills`.

| Tool | Arguments in addition to `expectedRevision` |
| --- | --- |
| `configure_stance` | Supply a complete `stance` with `name`, ordered `techniques` and optional `stanceRule`. Omit `index` to append or supply a zero-based index to replace a stance. |
| `configure_combat_style` | Supply `name`, all `stances` and any conditional `cycles`. Omitting `cycles` clears them. Set `createNew: true` to create and activate a new style. The default replaces the active style. |
| `switch_combat_style` | Pass a `styleId` from `data.styles`. Switching applies the bound auto-use loadout when available. This tool has no dry run. |
| `configure_crafting_loadout` | Supply `name` and the complete ordered list of unique, eligible `techniques`. The active loadout keeps its auto-use binding. |

All three `configure_*` tools support `dryRun: true`. The default is `false`. For example, validate a new manual stance with `configure_stance` before adding it.

```json
{
  "expectedRevision": "<combat revision>",
  "stance": {
    "name": "Guard",
    "techniques": ["<learned combat technique ID>"],
    "stanceRule": null
  },
  "dryRun": true
}
```

An empty string in a combat technique slot means Wait. A `null` rule means manual selection. Automatic rule kinds are `opener`, `rotation`, `conditional` and `conditionalRotation`. Positions start at zero. Look up condition keys in `stanceConditions` and the exact rule shapes in `tools/list`.

## Troubleshooting

| Symptom | What to check |
| --- | --- |
| Connection refused or port in use | Check **Settings → MCP**. Choose a free port, enable the server and copy the displayed URL again. |
| HTTP 403 | Use the exact numeric host and port and omit `Origin`. |
| HTTP 404 or 405 | POST to `/mcp` without a trailing slash or query string. Opening the URL in a browser sends a GET. |
| HTTP 400 or 413 | Send valid JSON and keep the request body within 65,536 characters. |
| HTTP 406 or 415 | Check the `Accept` and `Content-Type` headers in the [endpoint table](#http-endpoint). |
| Game unavailable or timeout | Load a save and let the current action finish. **Read state before retrying a write.** The original action may already have succeeded. |
| `stale_revision`, unavailable flow or action | Read the configuration or inspect the screen again. Use the current IDs and revision. Allow at least 350 ms between screen actions or committed flows. |
| `activity_in_progress` or `validation_failed` | Finish the current activity before editing a loadout. Check the reported fields, learned IDs and slot limits, then validate again. |
