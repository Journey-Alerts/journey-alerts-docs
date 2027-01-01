# Ticket desk demo

The ticket desk is a web application that you run on your own machine with your own API key. It simulates a ticket retailer: you search for a journey and sell a ticket for it, and the desk registers the journey with Journey Alerts and displays each event that Journey Alerts sends back. An API log beside it records every request the desk makes and every event it receives, in full.

Use the desk to see the Client API working end to end before you write any code, to inspect real requests, responses and events, and as a reference implementation. It is written in plain JavaScript with no dependencies, and the code that calls Journey Alerts follows the order of the [integration guide](../../guides/README.md). It works in every region your API key covers, in the test environment and in production.

![The ticket desk in production: the search form on the left, a sold ticket with its live events on the right, and the API log below](screenshot.png)

**On this page**

- [What the demo covers](#what-the-demo-covers)
- [Before you begin](#before-you-begin)
- [Install and run](#install-and-run)
- [Walkthrough](#walkthrough)
- [Environments](#environments)
- [Regions](#regions)
- [Configuration](#configuration)
- [Using a messaging platform](#using-a-messaging-platform)
- [The API log](#the-api-log)
- [Rate-limit usage](#rate-limit-usage)
- [Data stored locally](#data-stored-locally)
- [Security](#security)
- [Code structure](#code-structure)
- [Troubleshooting](#troubleshooting)
- [Next steps](#next-steps)

## What the demo covers

Each action on the desk performs one step of the integration guide.

| Action on the desk | Requests made | Guide section |
|--------------------|---------------|---------------|
| Starting the desk | `apiClient`, to check the key and find its platform, channel and events channel | [Check that your key works](../../guides/01-getting-access.md#check-that-your-key-works) |
| Typing in **From** and **To** | The journey planner's `stops` query | [Find stops](../../guides/03-finding-a-journey.md#find-stops) |
| **Find journeys** | The journey planner's `planConnection` query | [Option A: Plan a journey](../../guides/03-finding-a-journey.md#option-a-plan-a-journey) |
| **Simulate purchase** | `createJourney`, with the planner's ids for each leg and a booking reference in `customData`; then `journey` and `journeyStatus`, to check that each leg is matched to a service | [Step 4: Register a journey](../../guides/04-registering-a-journey.md) |
| Events appearing under a ticket | A subscription to the Events API, opened when the desk starts | [Receive events](../../guides/05-following-a-journey.md#receive-events) |
| The sentence beside each event | [`notifications.mjs`](../notifications.mjs), which turns an event into text for a passenger | [Build notifications from events](../../guides/building-notifications.md) |
| Opening a ticket after a restart | `journeyStatus`, whose history supplies the events produced while the desk was not running | [Catch up on missed events](../../guides/05-following-a-journey.md#catch-up-on-missed-events) |
| **Stop notifications** and **Restart notifications** | `updateJourneyNotification` | [Stop and restart notifications](../../guides/06-managing-journeys.md#stop-and-restart-notifications) |
| The bin beside a ticket | `deleteJourney`, as for a refund | [Remove a journey](../../guides/06-managing-journeys.md#remove-a-journey) |

```mermaid
flowchart LR
    B[Your browser<br/>the ticket desk page]
    S[The desk's server<br/>on your machine<br/>holds your API key]
    P[Journey planner API]
    G[GraphQL API]
    E[Events API]

    B <-- "this machine only" --> S
    S -- "find stops, plan journeys" --> P
    S -- "register, read status, manage" --> G
    E -- "events, as they happen" --> S
```

## Before you begin

| Requirement | Details |
|-------------|---------|
| [Node.js](https://nodejs.org/) 22 or later | The desk has no dependencies, so nothing else is installed. Run `node --version` to check your version |
| A Journey Alerts API key | A test key (`ja_test_…`) or a production key (`ja_live_…`). See [Step 1: Get access](../../guides/01-getting-access.md). Its integration must include events. No one is messaged unless you choose a messaging platform |
| A copy of this repository | Clone it as shown below, or download it as an archive |

## Install and run

1. Clone the repository and create the settings file:

   ```bash
   git clone https://github.com/Zipabout/journey-alerts-docs.git
   cd journey-alerts-docs/examples/ticket-desk
   npm run setup
   ```

   `npm run setup` copies `.env.example` to `.env`. It does not overwrite an existing `.env`.

2. Open `.env` in an editor and set `API_KEY` to your API key. If your region is not Great Britain, also set `REGION` (see [Regions](#regions)).

3. Start the desk:

   ```bash
   npm start
   ```

   The desk prints its address and the result of checking your key:

   ```text
   Ticket desk: http://127.0.0.1:8787
   Key AbCdEfGhIjKl accepted: test environment, region GB (Europe/London), platform crm.
   Subscribed to events.
   ```

4. Open the address in a browser. To stop the desk, press Ctrl+C.

`npm` is used only to run these two commands. Without it, copy `.env.example` to `.env` and run `node server.mjs`.

## Walkthrough

1. **Play a recording.** Select **A service that runs late**. A recorded journey appears, and its events arrive one at a time, each with the sentence that could be sent to a passenger. Recordings are tagged **Recorded**. Nothing is registered, and recordings work with any key. They are the [sample events](../events).
2. **Open the API log** at the bottom of the page. Each event appears exactly as the Events API delivered it. Select an event under a ticket to show it in the log.
3. **Sell a ticket.** Type a stop's name in **From** and choose it from the list, then do the same for **To**, and select **Find journeys**. Select a journey; no journey is selected until you choose one. Select **Simulate purchase**. The ticket appears on the right, and the log shows the requests it took: the plan, `createJourney`, and the two requests that check what was registered.
4. **Follow the journey.** With a production key, events arrive under the ticket, tagged **Live**, as the departure approaches and as live information changes. Choose a journey that leaves within the hour to see several. With a test key, no live events arrive: see [Environments](#environments).

A journey's results are listed in order of expected departure. Where a service is running late, its card shows the expected time below the scheduled one, and a delayed service scheduled before the time you searched for can appear first. See [How results are ordered](../../journey-planner/plan-journeys.md#how-results-are-ordered).

The **Passenger** box is filled with a sample name. The desk uses the name that is in the box when you select **Simulate purchase**, and then fills the box with a different sample name for the next sale. To use a name of your own, type it before you sell the ticket.

## Environments

The API key determines which environment the desk uses. No other setting is needed.

| Behaviour | With a test key (`ja_test_…`) | With a production key (`ja_live_…`) |
|-----------|-------------------------------|--------------------------------------|
| Searching, registering, reading status, stopping notifications and removing journeys | Available | Available |
| Live events | None. Journeys registered in the test environment are not monitored ([Environments](../../guides/01-getting-access.md#environments)). Play a recording to see events | Delivered as they are produced |
| Label on a sold ticket | **Registered** | **Watching** |
| Who is contacted | No one | No one, on the events-only platform, `crm`, which the desk uses unless you choose another. On a messaging platform, the person whose address you enter is messaged. See [Using a messaging platform](#using-a-messaging-platform) |

> [!IMPORTANT]
> A journey registered in production is a real registration. Remove each ticket you no longer need with the bin, which calls `deleteJourney`. Stopping the desk does not remove its journeys.

## Regions

Set `REGION` in `.env` to the region's code in lower case, for example `gb` or `fr`. Your Journey Alerts account manager can tell you which regions are available to you. The desk then uses that region's journey planner and registers journeys in that region.

| Aspect | Behaviour |
|--------|-----------|
| Time zone | The desk asks the region's journey planner for the time zone of its timetable, and displays and interprets every time as clock time in that zone. To set the zone yourself, set `TIMEZONE` |
| Stops and stations | The desk offers every kind of stop the region has, stations first. Where each platform of a station is a stop of its own, the desk offers the station once and plans from the station as a whole |
| Kinds of transport | The desk plans with every kind of transport. To restrict it, set `MODES`, for example `MODES=RAIL` or `MODES=RAIL,SUBWAY`. The setting applies to the stop search and to the plans |
| Stored tickets | Tickets are stored separately for each region and each environment |

Example journeys:

| `REGION` | From | To |
|----------|------|----|
| `gb` | Coventry | Birmingham New Street |
| `fr` | Gare de Lyon | Versailles Chantiers |

To run desks for two regions at the same time, start the second with its settings on the command line, which take precedence over `.env`:

```bash
REGION=fr PORT=8788 npm start
```

In PowerShell on Windows, set the variables first: `$env:REGION="fr"; $env:PORT="8788"; npm start`.

The recordings are of a journey in Great Britain, whatever the region, and their times are shown in Great Britain's time zone.

## Configuration

All settings are in `.env`. Only `API_KEY` is required.

| Setting | Default | Description |
|---------|---------|-------------|
| `API_KEY` | None | Your API key. Its prefix, `ja_test_` or `ja_live_`, selects the environment |
| `REGION` | `gb` | The region's code |
| `PLATFORM`, `CHANNEL_ID` | Selected automatically | The platform and channel pair to register journeys on. When they are not set, the desk uses the events-only pair, `crm`, which every key that registers journeys has. Set them to register on a messaging platform instead. The pairs a key has are shown in the **Check the key** entry of the API log |
| `MODES` | All kinds of transport | Kinds of transport to restrict the desk to, separated by commas |
| `PORT` | `8787` | The port the desk listens on |
| `TIMEZONE` | Reported by the journey planner | The region's time zone, for example `Europe/Paris` |

## Using a messaging platform

To use a messaging platform that your integration has, such as `whatsapp`, set `PLATFORM` and `CHANNEL_ID` to it. The **Passenger** box is relabelled **Send messages to**. The value you enter is the `userChannelId`: the person's address on that platform, for example a mobile number with its country code.

> [!WARNING]
> In production, the person whose address you enter is messaged about the journey. Enter your own address. The desk displays a warning in red while it is in this state.

On the events-only platform, the box takes a name, and the desk derives an identifier from it, for example `cust-alex-morgan`. No one is contacted. See [Events and messages](../../guides/02-key-concepts.md#events-and-messages).

## The API log

The panel at the bottom of the page records everything exchanged between the desk and Journey Alerts. Drag its top edge to resize it.

| Label | Entry |
|-------|-------|
| **GraphQL** | A request to the GraphQL API: the headers, the `query` and `variables` sent, and the response |
| **Planner** | A request to the journey planner API, in the same form |
| **Events** | A message on the Events API connection (`connection_init`, `subscribe` and their replies), or an event as it was delivered. Entries marked `(recording)` were played from a sample file |

**Copy** places an entry on the clipboard as JSON. Your API key never appears in the log: the desk's server replaces it with `ja_test_…` or `ja_live_…` before it sends anything to the browser.

Each event under a ticket carries a tag that shows its source:

| Tag | Source |
|-----|--------|
| **Live** | Received from the Events API while the desk was running |
| **Status** | Read from the journey's status history, for an event produced while the desk was not running |
| **Recorded** | Played from a sample file |

## Rate-limit usage

Each API key has a budget of request units for each minute ([Rate limits](../../reference/errors-and-limits.md#rate-limits)). A key with the default budget can run out if you search in quick succession.

| Action | Requests | Units |
|--------|----------|-------|
| Starting the desk | `apiClient`, and one planner request for the time zone | 6 |
| Each new stop search, made when you pause typing | One planner request. A repeated search is answered from memory for ten minutes | 5 |
| **Find journeys** | One planner request | 5 |
| **Simulate purchase** | `createJourney`, `journey` and `journeyStatus` | 5 |
| Each ticket, when the page loads, to read its status and history | `journey` and `journeyStatus` | 2 |
| Stopping or restarting notifications, or removing a ticket | One mutation | 1 |

Receiving events uses no units. When the budget is exhausted, the desk says so, and works again when the next minute begins.

## Data stored locally

| Location | Contents | How to clear it |
|----------|----------|-----------------|
| `.env` | Your settings, including your API key | Delete the file |
| `.data/` | The tickets sold, so that they survive a restart. One file for each environment and region | Delete the folder |
| Your browser's storage for the desk's address | The tickets, the API log, and the stops you chose most recently | Clear the site's data in your browser |

`.env` and `.data/` are listed in the repository's `.gitignore`, so they are not committed. Clearing them does not remove journeys from Journey Alerts; use the bin on each ticket for that.

## Security

- **Your API key stays on the desk's server.** The server reads it from `.env`, sends it only to Journey Alerts, and never sends it to the browser.
- **The desk listens on this machine only** (`127.0.0.1`). It answers only its own page, and refuses requests from pages on other sites.
- **Do not expose the desk on a network.** It has no sign-in: anyone who can reach it can register journeys with your key. It is a demonstration for one developer, not a service to host.
- **Use the events-only platform, `crm`, or a test key** unless you intend to message someone.

## Code structure

| File | Contents |
|------|----------|
| [`server.mjs`](server.mjs) | Everything that calls Journey Alerts, in sections that follow the guide: check the key, find a journey, register it, follow it, manage it. Start here |
| [`public/app.js`](public/app.js) | The page. It calls only `server.mjs` |
| [`public/index.html`](public/index.html), [`public/styles.css`](public/styles.css) | The page's layout and appearance |
| [`../notifications.mjs`](../notifications.mjs) | Turns an event into a sentence. Shared with the other examples |
| [`setup.mjs`](setup.mjs), [`.env.example`](.env.example) | Creates your `.env`, and the settings it starts from |

The functions to read first, all in `server.mjs`:

| Function | Demonstrates |
|----------|--------------|
| `graphql` | The request format that both the GraphQL API and the journey planner API accept, and which failures are retried |
| `searchStops`, `findJourneys` | Searching for stops, and planning between them with `planConnection` |
| `serviceEntry`, `purchase` | Converting a planned leg into a registration, and checking afterwards that the correct service is followed |
| `connectEvents`, `takeEvent` | Connecting to the Events API, subscribing, reconnecting, and ignoring an event delivered twice |
| `journeyHistory` | Reading what happened to a journey from its status |

The desk is written to be read, not to be operated as a service. A production integration places events on a queue of its own, stores its tickets in a database, and confirms journeys registered well ahead before they travel. See [Run in production](../../guides/running-in-production.md).

## Troubleshooting

| Symptom | Cause | Resolution |
|---------|-------|------------|
| `The ticket desk needs Node.js 22 or later` | Your Node.js is older than version 22 | Install Node.js 22 or later |
| `Port 8787 is in use` | Another program is listening on the port | Set `PORT` in `.env` to another port, such as `8788` |
| "Add your API key to examples/ticket-desk/.env" | `API_KEY` is not set | Set `API_KEY` in `.env`, then restart the desk |
| "The API key was not accepted" | The key is incomplete, mistyped or revoked. The desk selects the environment from the key's prefix, so an environment mismatch cannot cause this | Copy the key again in full. If it still fails, request a new key |
| "There is no journey planner for that region" | `REGION` is not a region that Journey Alerts covers | Correct the region code |
| "This key has several platforms and channels" | The key has more than one platform and channel pair | Set `PLATFORM` and `CHANNEL_ID` in `.env` to one of the pairs listed |
| "Too many requests this minute" | The key's budget for the minute is exhausted | Wait for the next minute. See [Rate-limit usage](#rate-limit-usage) |
| No stops are offered while typing | Fewer than three characters typed, or `MODES` excludes the stop's kind of transport | Type at least three characters and pause. Check `MODES` |
| A ticket shows "no service matched" | The leg has no `tripId` in its status, so no service is followed | See [Check that the right service is followed](../../guides/04-registering-a-journey.md#check-that-the-right-service-is-followed) |
| A production ticket shows only `journeycreate` | The next set-point event is produced two hours before departure | Choose a journey that leaves sooner, and check that the header reads **Subscribed to events** |
| The header reads **Events reconnecting** | The connection to the Events API closed | No action is needed. The desk reconnects automatically, and reads any missed events from the status when you open a ticket |

## Next steps

- [Integration guide](../../guides/README.md): build the same integration in your own system, step by step.
- [Build notifications from events](../../guides/building-notifications.md): decide which events to forward to passengers.
- [Run in production](../../guides/running-in-production.md): prepare an integration for live use.
