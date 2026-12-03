# Ticket desk: a demo you can run

The ticket desk is a small web app that you run on your own machine, with your own API key. It pretends to be a ticket retailer: you search for a journey, "sell" a ticket for it, and the desk registers the journey with Journey Alerts and shows you every event that comes back. Beside it, an API log shows every request the desk made and every event it received, in full.

Use it to see the API working end to end before you write any code, to see what real requests, responses and events look like, and as a worked example to read: it is about two thousand lines of plain JavaScript with no dependencies, and the part that talks to Journey Alerts is laid out in the same order as the [integration guide](../../guides/README.md).

![The ticket desk: a search on the left, tickets and their events on the right, and the API log underneath](screenshot.png)

It works in any region your key covers, in the test environment and in production.

## What it shows

Everything the desk does is one of the steps of the integration guide.

| On the desk | What it calls | In the guide |
|-------------|---------------|--------------|
| Starting up | `apiClient`, to check the key and find its platform, channel and events channel | [Step 1: Getting access](../../guides/01-getting-access.md#check-that-your-key-works) |
| Typing in **From** and **To** | The journey planner's `stops` | [Step 3: Find stops](../../guides/03-finding-a-journey.md#find-stops) |
| **Find journeys** | The journey planner's `planConnection` | [Step 3: Plan a journey](../../guides/03-finding-a-journey.md#option-a-plan-a-journey) |
| **Simulate purchase** | `createJourney`, with the planner's ids for each leg and a booking reference in `customData`. Then `journey` and `journeyStatus`, to check that each leg is tied to a service | [Step 4: Registering a journey](../../guides/04-registering-a-journey.md) |
| Events appearing under a ticket | A subscription to the Events API, opened when the desk starts | [Step 5: Receiving events](../../guides/05-following-a-journey.md#receiving-events) |
| The sentence beside each event | [`notifications.mjs`](../notifications.mjs), which turns an event into words for a passenger | [Building notifications from events](../../guides/building-notifications.md) |
| Opening a ticket after a restart | `journeyStatus`, whose history fills in the events that were missed | [Step 5: Catching up on missed events](../../guides/05-following-a-journey.md#catching-up-on-missed-events) |
| **Stop notifications**, **Restart notifications** | `updateJourneyNotification` | [Step 6: Stop and restart notifications](../../guides/06-managing-journeys.md#stop-and-restart-notifications) |
| The bin beside a ticket | `deleteJourney`, as for a refund | [Step 6: Remove a journey](../../guides/06-managing-journeys.md#remove-a-journey) |

```mermaid
flowchart LR
    B[Your browser<br/>the ticket desk page]
    S[The desk's server<br/>on your machine<br/>holds your API key]
    P[Journey planner API]
    G[GraphQL API]
    E[Events API]

    B <-- "localhost only" --> S
    S -- "find stops, plan journeys" --> P
    S -- "register, read status, manage" --> G
    E -- "events, as they happen" --> S
```

## Before you start

| You need | Notes |
|----------|-------|
| [Node.js](https://nodejs.org/) 22 or later | Nothing else is installed: the desk has no dependencies. `node --version` shows what you have |
| A Journey Alerts API key | A test key (`ja_test_…`) or a production key (`ja_live_…`). See [Getting access](../../guides/01-getting-access.md). An events-only key is the best choice: nobody is ever messaged |
| A copy of this repository | Clone it as below, or download it |

## Run it

```bash
git clone https://github.com/Zipabout/journey-alerts-docs.git
cd journey-alerts-docs/examples/ticket-desk

npm run setup     # creates .env from .env.example
```

Open `.env` in an editor and set `API_KEY` to your key. Set `REGION` too if it is not `gb`. Then:

```bash
npm start
```

```
Ticket desk: http://127.0.0.1:8787
Key AbCdEfGhIjKl accepted: test environment, region GB (Europe/London), platform crm.
Subscribed to events.
```

Open the address it prints. Stop the desk with Ctrl+C.

There is nothing to build, and `npm` is only used to run the two commands. Without it, copy `.env.example` to `.env` yourself and run `node server.mjs`.

## A first look round

1. **Play a recording.** Press **A service that runs late**, on the right. A recorded journey appears, and its events arrive one by one, each with the sentence you might send a passenger. Nothing is registered, and it works with any key. The recordings are the sample events in [`examples/events`](../events).
2. **Open the API log**, at the bottom. Every event is there exactly as the Events API delivered it. Press an event under the ticket to jump to it in the log.
3. **Sell a ticket.** Type a stop's name in **From** and choose it from the list, do the same for **To**, and press **Find journeys**. Choose one and press **Simulate purchase**. The ticket appears on the right, and the log shows the four requests it took: the plan, `createJourney`, and the two that check what was registered.
4. **Watch it.** With a production key, events arrive under the ticket as the journey gets nearer and as things change. Choose a journey that leaves within the hour to see several. With a test key, read on.

## Test and production

The key decides which environment the desk uses. There is nothing else to set.

| | With a test key (`ja_test_…`) | With a production key (`ja_live_…`) |
|---|---|---|
| Searching, registering, reading status, stopping and removing | All work | All work |
| Live events | None. Journeys registered in the test environment are not monitored ([Environments](../../guides/01-getting-access.md#environments)). Play the recordings to see what events look like | Arrive as they happen |
| A ticket's label | **Registered** | **Watching** |
| Who is contacted | Nobody | Nobody, with an events-only key. With a key for a messaging platform, the person whose address you enter is messaged: see [below](#with-a-messaging-platform) |

A journey you register in production is a real registration. Remove the tickets you no longer want with the bin: that calls `deleteJourney`. Stopping the desk does not remove them.

## Regions

Set `REGION` in `.env` to the region's code, in lower case: `gb`, `fr`, and so on. Your account manager can tell you which regions your key covers. Nothing else changes: the desk asks the journey planner for that region, and registers journeys in it.

| | What the desk does |
|---|---|
| Time zone | Asks the region's journey planner which time zone its timetable is in, and shows and reads every time as the clock reads there. Set `TIMEZONE` to choose it yourself |
| Stops and stations | Offers every kind of stop the region has, stations first. Where a station's platforms are stops of their own, it offers the station once, and plans from the station as a whole |
| Kinds of transport | Plans with all of them. Set `MODES` to keep to some, for example `MODES=RAIL`, or `MODES=RAIL,SUBWAY`. It applies to the stop search and to the plans |
| What you remember | The tickets of each region, and of each environment, are kept apart |

Some journeys to try:

| `REGION` | From | To |
|----------|------|----|
| `gb` | Coventry | Birmingham New Street |
| `fr` | Gare de Lyon | Versailles Chantiers |

To run desks for two regions side by side, start a second one with its own settings on the command line. They override `.env`:

```bash
REGION=fr PORT=8788 npm start
```

In PowerShell on Windows, set them first: `$env:REGION="fr"; $env:PORT="8788"; npm start`.

The recordings are of a journey in Great Britain whatever the region, and are shown in the time of the place where they were made.

## Settings

All of them are in `.env`. Only `API_KEY` is needed.

| Setting | Default | What it is |
|---------|---------|------------|
| `API_KEY` | None | Your API key. Its beginning (`ja_test_` or `ja_live_`) chooses the environment |
| `REGION` | `gb` | The region's code |
| `PLATFORM`, `CHANNEL_ID` | Chosen for you | The platform and channel pair to register journeys on. Left empty, the desk uses the key's events-only pair (`crm`) if it has one, and otherwise its only pair. Set them when the key has several. The pairs a key has are in the `Check the key` entry of the API log |
| `MODES` | All | Kinds of transport to keep to, separated by commas |
| `PORT` | `8787` | The port the desk listens on |
| `TIMEZONE` | From the planner | The region's time zone, for example `Europe/Paris` |

## With a messaging platform

If your key registers journeys on a messaging platform, such as `whatsapp`, the **Passenger** box becomes **Send messages to**, and what you type there is the `userChannelId`: the person's address on that platform, for example a mobile number with its country code.

**In production, that person is messaged about the journey.** Enter your own address. The desk shows a warning in red while it is in this state.

With an events-only key the box takes a name, and the desk makes up an identifier of its own from it (`cust-alex-morgan`). Nobody is contacted. See [Events and messages](../../guides/02-key-concepts.md#events-and-messages).

## The API log

The dark panel at the bottom records everything that passes between the desk and Journey Alerts. Drag its top edge to resize it.

| Mark | What it is |
|------|------------|
| **GraphQL** | A request to the GraphQL API: the headers, the `query` and `variables` sent, and the response |
| **Planner** | A request to the journey planner API, in the same form |
| **Events** | The messages of the Events API connection (`connection_init`, `subscribe`, and their answers), and then each event as it was delivered. Entries marked `(recording)` came from a sample file, not from Journey Alerts |

**Copy** puts an entry on the clipboard as JSON. Your API key is never in the log: it is replaced with `ja_test_…` or `ja_live_…` before anything leaves the server.

Under a ticket, each event is tagged with where the desk learnt of it:

| Tag | Meaning |
|-----|---------|
| **Event** | Received from the Events API while the desk was running |
| **Status** | Read back from the journey's status history, for an event produced while the desk was not listening |
| **Recorded** | Played from a sample file |

## What it costs from your budget

Each key has a budget of requests for each minute ([Rate limits](../../reference/errors-and-limits.md#rate-limits)). The desk is light, but a key with the default budget can run out if you search quickly.

| Action | Requests | Cost |
|--------|----------|------|
| Starting the desk | `apiClient`, and one planner request for the time zone | 6 |
| Each new search for a stop, once you pause typing | One planner request. Repeated searches are remembered for ten minutes | 5 |
| **Find journeys** | One planner request | 5 |
| **Simulate purchase** | `createJourney`, `journey`, `journeyStatus` | 5 |
| Each ticket, when the page loads, to read its status and history | `journey`, `journeyStatus` | 2 |
| Stopping or restarting notifications, or removing a ticket | One mutation | 1 |

Receiving events costs nothing. If the budget runs out, the desk says so, and works again when the next minute starts.

## What the desk keeps

| Where | What | To clear it |
|-------|------|-------------|
| `.env` | Your settings, with your API key | Delete the file |
| `.data/` | The tickets sold, so that a restart does not lose them. One file for each environment and region | Delete the folder |
| Your browser's storage, for the desk's address | The tickets, the API log, and the stops you chose last | Clear the site's data in the browser |

`.env` and `.data/` are in this repository's `.gitignore`, so they are not committed if you work in a clone. Clearing them does not remove the journeys from Journey Alerts: use the bin on each ticket for that.

## Keeping it safe

- **Your key stays in the desk's server.** It is read from `.env`, sent only to Journey Alerts, and never sent to the browser.
- **The desk listens on your own machine only** (`127.0.0.1`). It answers only its own page, and refuses requests that come from a page on another site.
- **Do not put it on a network.** The desk has no sign-in: anyone who can reach it can register journeys with your key. It is a demo for one developer, not a service to host.
- **Use an events-only key, or a test key, unless you mean to message someone.**

## Reading the code

| File | What is in it |
|------|---------------|
| [`server.mjs`](server.mjs) | Everything that talks to Journey Alerts. It is in sections, in the guide's order: check the key, find a journey, register it, follow it, manage it. Start here |
| [`public/app.js`](public/app.js) | The page. It talks only to `server.mjs` |
| [`public/index.html`](public/index.html), [`public/styles.css`](public/styles.css) | The page's layout and looks |
| [`../notifications.mjs`](../notifications.mjs) | Turns an event into a sentence. Shared with the other examples |
| [`setup.mjs`](setup.mjs), [`.env.example`](.env.example) | Creates your `.env`, and the settings it starts from |

The parts worth reading first, all in `server.mjs`:

| Function | Shows |
|----------|-------|
| `graphql` | The one form of request both APIs take, and which failures are worth trying again |
| `searchStops`, `findJourneys` | Finding stops, and planning between them with `planConnection` |
| `serviceEntry`, `purchase` | Turning a planned leg into a registration, and checking afterwards that the right service is followed |
| `connectEvents`, `takeEvent` | Connecting to the Events API, subscribing, staying connected, and ignoring an event delivered twice |
| `journeyHistory` | Reading what happened to a journey from its status |

The desk is written to be read, not to be run as a service. A real integration would put events on a queue of its own, keep its tickets in a database, and check journeys registered well ahead before they travel: see [Running in production](../../guides/running-in-production.md).

## If something is not right

| What you see | What to do |
|--------------|------------|
| `The ticket desk needs Node.js 22 or later` | Install a newer Node.js |
| `Port 8787 is in use` | Set `PORT` in `.env` to another, such as `8788` |
| "Add your API key to examples/ticket-desk/.env" | Set `API_KEY` in `.env`, and restart the desk |
| "The API key was not accepted" | Check the key was copied whole. A test key does not work in production, nor a production key in test: the desk chooses the environment from the key, so this means the key itself is wrong or has been revoked |
| "There is no journey planner for that region" | `REGION` is not a region Journey Alerts covers. Check the code |
| "This key has several platforms and channels" | Set `PLATFORM` and `CHANNEL_ID` in `.env` to one of the pairs it lists |
| "Too many requests this minute" | Wait for the next minute. See [What it costs from your budget](#what-it-costs-from-your-budget) |
| No stops are offered as you type | Type at least three letters and pause. If `MODES` is set, only stops of those kinds are offered |
| A ticket says "no service matched" | The leg has no `tripId` in its status, so nothing is followed. See [Checking that the right service is followed](../../guides/04-registering-a-journey.md#checking-that-the-right-service-is-followed) |
| A production ticket shows only `journeycreate` | The next events start about two hours before departure. Choose a journey that leaves sooner, and check the header says **Subscribed to events** |
| The page says "Events reconnecting" | The connection to the Events API dropped. The desk reconnects by itself, and fills in what it missed when you open a ticket |
