# Guide for AI agents

This page is for software agents, such as coding assistants, that read this repository to build or test an integration with the Journey Alerts Client API. It lists where each kind of information is, the rules an integration must follow, and how to run and test the examples without guessing. People are welcome to read it too.

**On this page**

- [What this repository is](#what-this-repository-is)
- [Repository map](#repository-map)
- [Where to find each fact](#where-to-find-each-fact)
- [Rules for an integration](#rules-for-an-integration)
- [Run the examples](#run-the-examples)
- [Test without registering a journey](#test-without-registering-a-journey)
- [Questions that need a person](#questions-that-need-a-person)
- [Editing this repository](#editing-this-repository)

## What this repository is

The public documentation of the Journey Alerts Client API, and runnable examples. The API has three endpoints, all authenticated with one API key:

| Endpoint | Protocol | Use |
|----------|----------|-----|
| GraphQL API | GraphQL over HTTPS `POST` | Register, read and manage journeys; look up stops by code, with the weather at each |
| Journey planner API | GraphQL over HTTPS `POST`, one endpoint for each region | Find stops, plan journeys, read departure boards, with live information |
| Events API | WebSocket, using the AWS AppSync Events protocol | Receive the events of your journeys as they happen |

Hostnames are in the [root README](README.md#endpoints). There is no SDK and no software to install.

## Repository map

| Path | Contents | Read it when |
|------|----------|--------------|
| [`README.md`](README.md) | Overview, endpoints, authentication | First |
| [`CHANGELOG.md`](CHANGELOG.md) | Changes to the API and to this documentation, by date. There is no version number | Seeing what changed |
| [`guides/`](guides/README.md) | The integration guide, steps 1 to 7, and pages on notifications and production | Implementing an integration, in order |
| [`journey-planner/`](journey-planner/README.md) | The journey planner API, complete on its own: finding stops, planning, departure boards, live information, and its reference | Building anything that plans journeys or shows departures, with or without registering them |
| [`client-tools/`](client-tools/README.md) | The website in which a person issues and manages API keys and sees how they are used. Nothing in it can be done with the API, except managing webhooks | Telling a person how to get, replace or revoke a key |
| [`guides/02-key-concepts.md`](guides/02-key-concepts.md) | Terms, identifiers, dates and times, and a glossary | Before writing any code |
| [`reference/`](reference/README.md) | Every operation, argument, type, field, event, error and limit of the GraphQL API, the Events API and webhooks, and every live alert | Looking up an exact name, type or behaviour |
| [`examples/ticket-desk/`](examples/ticket-desk/README.md) | A complete reference implementation: a local web application | Seeing the API work end to end, or copying a working pattern |
| [`examples/register-and-follow.mjs`](examples/register-and-follow.mjs) | The shortest complete integration, in one file | Copying the core sequence |
| [`examples/events.mjs`](examples/events.mjs) | An Events API client that stays connected | Implementing event delivery |
| [`examples/webhook-receiver.mjs`](examples/webhook-receiver.mjs) | An endpoint that receives events from a webhook and checks their signatures | Implementing event delivery without a connection |
| [`examples/notifications.mjs`](examples/notifications.mjs) | Turns an event into a sentence for a passenger | Implementing notifications |
| [`examples/events/`](examples/events) | Sample events: two one-off journeys and one day of a regular journey | Testing event handling offline |
| [`CONTRIBUTING.md`](CONTRIBUTING.md) | How the documentation is structured and written | Editing this repository |
| [`pdf/journey-alerts-client-api.pdf`](pdf/journey-alerts-client-api.pdf) | The customer documentation as one PDF, with the changelog at the end. Generated from the guides, the journey planner section, the Client Tools section, the reference, the example guides and the changelog | Sharing the documentation |

Every page starts with a summary and an **On this page** list of its sections, so a page can be scanned before it is read.

## Where to find each fact

| You need | Look in |
|----------|---------|
| The arguments and result of an operation | [GraphQL API](reference/graphql-api.md) |
| The fields of a type, and what each holds | [GraphQL types](reference/graphql-types.md) |
| The exact current schema | Introspection on either GraphQL endpoint, with an API key. Introspection is enabled on both |
| How a planned leg becomes a registration | [Step 4: Register a journey](guides/04-registering-a-journey.md) |
| Event types, when each is produced, and its payload | [Events API](reference/events-api.md) |
| How to receive events at an HTTPS address, and check that they are genuine | [Receive events by webhook](guides/receiving-events-by-webhook.md) and [Webhooks](reference/webhooks.md) |
| What an alert means, such as `platform`, `carriages` or `delay_reason`, in a plan, a status or an event | [Live alerts](reference/alerts.md) |
| Error codes and what to do about each | [Errors and limits](reference/errors-and-limits.md) |
| Rate limits and the cost of each request | [Rate limits](reference/errors-and-limits.md#rate-limits) |
| How to filter, page and shape a journey plan | [Plan journeys](journey-planner/plan-journeys.md) |
| How to build a departure board | [Read departures](journey-planner/departures.md) |
| The weather at a stop, now or at a time | [Get the weather at a stop](journey-planner/find-stops.md#get-the-weather-at-a-stop), and [Weather](reference/graphql-api.md#weather) for when it is `null` and what a request may ask for |
| Where your own `customData` is returned, for a one-off and for a regular journey | [`customData`](reference/graphql-types.md#customdata) |
| Whether a planned service is late or cancelled | [Get live information](journey-planner/live-information.md) |
| The arguments and fields of a planner query | [Planner reference](journey-planner/reference.md) |
| Planner queries beyond those documented here | [Use OpenTripPlanner's documentation](journey-planner/README.md#use-opentripplanners-documentation), which links to the documentation of the version in use |
| What changed, and when | [Changelog](CHANGELOG.md). Record a new change there by its date |

## Rules for an integration

These are the rules that most often decide whether an integration registers and follows the right journey. Each links to its full explanation.

1. **The key's prefix selects the environment.** A key that begins `ja_test_` works only on the test hosts, and one that begins `ja_live_` only on the production hosts. Choose the hosts from the prefix. A key sent to the other environment's hosts is refused with HTTP `401`, which does not mean the key is wrong. See [Environments](guides/01-getting-access.md#environments).
2. **The test environment produces no events.** Journeys registered there are not monitored. To see events, use production and register on the events-only platform, `crm`, or use the sample events.
3. **Register on the events-only platform unless the user is to be messaged.** It is always `crm`, and every integration that registers journeys has it. Choose the pair from `apiClient.channels` by its `platform`, not by its position. On platform `crm`, with the `channelId` that `apiClient` returns for it, journeys produce events and no one is contacted. `userChannelId` is then your own identifier for the user. Send a phone number or other address only on a messaging platform, and only for a person who has agreed to be messaged. See [Events and messages](guides/02-key-concepts.md#events-and-messages).
4. **Do not send the recorded examples unchanged.** The guides' requests and responses were recorded for one journey on 3 December 2026. Plan again for a departure that is still ahead. See [About the examples](guides/README.md#about-the-examples).
5. **Write times with the region's offset.** A clock time from a timetable is local to the region. Write it with that zone's UTC offset on that date; do not append `Z`. Work out a departure board's service date in the region's time zone, not in UTC. See [Converting a local time](guides/02-key-concepts.md#converting-a-local-time).
6. **Planner results are in order of expected departure.** A delayed service scheduled before the requested time can come first. It can still be caught. To keep only services scheduled at or after a time, filter on the first transit leg's `start.scheduledTime`. See [How results are ordered](journey-planner/plan-journeys.md#how-results-are-ordered).
7. **Send `searchWindow` when planning.** `first` is a maximum within the window the planner searches, which is often under an hour when not given. With `latestArrival`, a window shorter than the journey returns no itineraries and no error. See [Set the search window](journey-planner/plan-journeys.md#set-the-search-window).
8. **Show cancelled services as cancelled.** The planner deliberately keeps them in plans and on departure boards, at their scheduled times, and `realtimeState` does not change. Do not remove them. Ask for `alerts`, and mark a leg as cancelled when there is a `cancellation` for the stop where the user boards or gets off. See [Recognise a cancellation](journey-planner/live-information.md#recognise-a-cancellation).
9. **Register with the planner's ids.** For each leg, send `legId`, `tripId`, `legReference` (the same value as `tripId`) and `routeId` in `schedule[0].customData`. See [Step 4: Register a journey](guides/04-registering-a-journey.md).
10. **Check every registration.** Read `journeyStatus` straight afterwards and require a `tripId` and the intended departure time on each leg. In a status, `tripId` is the region, a `|` and the service's id. See [Check that the right service is followed](guides/04-registering-a-journey.md#check-that-the-right-service-is-followed).
11. **`createJourney` is not idempotent.** Sending the same registration twice registers two journeys. An empty result means nothing was registered and the request can be sent again; a lost response does not. See [Retrying](reference/errors-and-limits.md#retrying).
12. **Identifiers have two parts.** A leg id is the journey id, a `|`, and a part of its own. Each operation says which it takes. See [Journey ids and leg ids](guides/02-key-concepts.md#journey-ids-and-leg-ids).
13. **`customData` changes form.** On the GraphQL API it is a string containing a JSON object whose values are strings; in events it is an object. See [`customData`](reference/graphql-types.md#customdata).
14. **Events are delivered at least once, and are not replayed.** Ignore an event whose `id` you have handled. After a disconnection, read `journeyStatus` and replay its history (`_updatedDiff`). See [Catch up on missed events](guides/05-following-a-journey.md#catch-up-on-missed-events).
15. **A cancellation ends a leg's events; a withdrawn service does not.** After a cancellation event, no further events arrive for that leg or later legs. A service retimed or withdrawn from the timetable before the day produces no event at all, and its set-point events continue at the old times. Detecting a retimed service, and registering its replacement, is your system's job. See [A journey registered well ahead](guides/04-registering-a-journey.md#a-journey-registered-well-ahead).
16. **A regular journey's status is that of the services monitored for it each day.** `journeyhealthcheck` lists them in `detail.monitoredJourneys`, each with its live status, and `journeyhealthcheck_update` carries them again when one is cancelled or delayed, with what changed in `detail.monitoredTriggerReasons`. `journeyStatus`, given the regular journey's leg id, returns the same statuses as one list. The identifiers inside `monitoredJourneys` are not leg ids: only `journeyStatus` accepts them, with `userId`. See [Events for regular journeys](reference/events-api.md#events-for-regular-journeys) and [Status of a regular journey](reference/graphql-api.md#status-of-a-regular-journey).
17. **Check every webhook request before using it.** Calculate the signature from the body as it was received, before parsing it, and refuse a request with an old timestamp. Respond with a `2xx` status within 10 seconds, and only when the event has been stored. See [Signatures](reference/webhooks.md#signatures).
18. **Ignore what you do not recognise.** New event types, fields and enumeration values are added over time.
19. **Keep the key on a server.** Read it from an environment variable or a secrets store. Never place it in a browser, a mobile app, a log or source control.

## Run the examples

All examples need Node.js 22 or later and install nothing. Run them from the repository root unless stated.

| Task | Command | Notes |
|------|---------|-------|
| Run the reference implementation | `cd examples/ticket-desk && npm run setup`, set `API_KEY` in `examples/ticket-desk/.env`, then `npm start` | Opens on `http://127.0.0.1:8787`. See the [ticket desk README](examples/ticket-desk/README.md) |
| Run the complete example | `API_KEY=YOUR_API_KEY node examples/register-and-follow.mjs` | Registers a real journey. See [Step 7](guides/07-complete-example.md) |
| Receive events | `API_KEY=YOUR_API_KEY node examples/events.mjs` | Prints each event of the journeys registered with your keys |
| Receive events from a webhook | `SIGNING_SECRET=YOUR_SIGNING_SECRET node examples/webhook-receiver.mjs` | Listens on `http://127.0.0.1:8080`. Needs a public HTTPS address in front of it |
| Turn sample events into sentences | `node examples/notifications.mjs` | No key or network needed |

In the ticket desk, the functions to copy are, in `server.mjs`: `graphql` (request format and retries), `findJourneys` (planning), `serviceEntry` and `purchase` (registration and checking), `connectEvents` and `takeEvent` (event delivery). The desk listens on `127.0.0.1` only and has no sign-in; it is not a service to host.

## Test without registering a journey

- **Notification text:** run `notifications.mjs` against the files in [`examples/events/`](examples/events). They are in exactly the form the Events API delivers, and cover a delayed journey, a cancelled journey and one day of a regular journey. The expected output is in [Run the example](guides/building-notifications.md#run-the-example).
- **Event handling:** feed the same files to your own handler. Each entry is what you get by parsing the `event` member of a `data` message.
- **Requests:** validate operations against the schema by introspection, or against the GraphQL examples in the reference, which are checked against the schema.

## Questions that need a person

These cannot be settled from the repository. Ask your Journey Alerts account manager, or api-support@journey-alerts.com:

- which regions are available to you, and which kinds of transport in them are monitored
- how long journeys and their events are kept
- who is the data controller for the identifiers you send as `userChannelId`
- how to set up delivery to an event bus in your own AWS account, if you want it ([Higher volumes and event delivery options](guides/running-in-production.md#higher-volumes-and-event-delivery-options))

## Editing this repository

If you are changing the documentation rather than using it, follow [`CONTRIBUTING.md`](CONTRIBUTING.md): the page templates, heading and table rules, terminology, and what must never appear. An example program is the source of truth for its code; a guide that shows a whole program marks it with `<!-- embed: examples/<file> -->`, and the block must match the file exactly. A change to a page that is part of the customer PDF must include a rebuilt PDF in the same commit. The pre-commit hook does that. See [Customer PDF](CONTRIBUTING.md#customer-pdf).
