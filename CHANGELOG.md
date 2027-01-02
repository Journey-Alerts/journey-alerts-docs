# Changelog

Changes to the Journey Alerts Client API and to this documentation, newest first. The API is not published as numbered releases. Each change is identified by its date, which is the record the API itself keeps.

**On this page**

- [How changes are recorded](#how-changes-are-recorded)
- [Changes](#changes)

## How changes are recorded

There is no version number. A change is recorded by the date it was made, written as 4 December 2026. This documentation uses those same dates. The date on the PDF is the date that copy was produced. The table below is the record of what changed.

## Changes

| Date | Change |
|------|--------|
| 2 January 2027 | A section on [Client Tools](client-tools/README.md), the Journey Alerts website for clients, with screenshots: how to get a login, [manage API keys](client-tools/api-keys.md) and [see your usage](client-tools/usage.md) |
| 2 January 2027 | Clients with a Journey Alerts login can see what each webhook was sent, by type of event, with what was not delivered and why. See [See how your keys are used](guides/running-in-production.md#see-how-your-keys-are-used) |
| 1 January 2027 | The stop lookup, `locations`, returns the weather at each stop, now or at a time you give: an observation, or a forecast up to about 15 days ahead. Asking for it does not change the cost of the lookup. See [Get the weather at a stop](journey-planner/find-stops.md#get-the-weather-at-a-stop) |
| 1 January 2027 | A regular journey can carry values of your own in `customData`, under the same rules as a one-off journey. They are returned when you read the journey and in its two events, and changing its days and time keeps them. See [Your own data on a regular journey](guides/04-registering-a-journey.md#your-own-data-on-a-regular-journey) |
| 1 January 2027 | Clients with a Journey Alerts login can delete a revoked key, so that it is no longer shown. See [API keys for a production service](guides/running-in-production.md#api-keys-for-a-production-service) |
| 1 January 2027 | What a key can do is set on its integration, and is the same for all of its keys: the journey planner only, or events as well, with any messaging platforms. The platform for events only is always `crm`, and every integration that registers journeys has it. `apiClient` can therefore list `crm` beside a messaging platform, so choose a pair by its `platform`. No request has changed. See [Ask for a key](guides/01-getting-access.md#ask-for-a-key) |
| 1 January 2027 | Clients with a Journey Alerts login can see how each integration and API key is used. See [See how your keys are used](guides/running-in-production.md#see-how-your-keys-are-used). Corrected: [Step 1](guides/01-getting-access.md) no longer says that managing your own keys is planned, because it is available |
| 31 December 2026 | API keys belong to an integration: one system that you connect. An integration's keys see the same journeys, and those of another integration do not. Clients with a Journey Alerts login can issue, extend, replace and revoke keys themselves. See [API keys for a production service](guides/running-in-production.md#api-keys-for-a-production-service) |
| 31 December 2026 | Webhooks: Journey Alerts can send your journeys' events to an HTTPS address of yours, signed, as an alternative to a WebSocket connection. Events that are not taken are sent again for 60 seconds and kept for 24 hours. See [Receive events by webhook](guides/receiving-events-by-webhook.md) and [Webhooks](reference/webhooks.md) |
| 23 December 2026 | Corrected: the platform and the number of carriages where a user boards are in the alerts of the leg's `trip`, and are usually missing from the alerts of the leg itself. The platform is always an alert, not a stop's `platformCode`. See [Show the platform](journey-planner/live-information.md#show-the-platform) |
| 22 December 2026 | The journey planner API leaves out alerts that no longer apply. On a leg or a service it returns the latest alert of each kind. See [What the planner leaves out](reference/alerts.md#what-the-planner-leaves-out) |
| 22 December 2026 | Every kind of live alert is defined in one place, [Live alerts](reference/alerts.md), for the journey planner, a journey's status and events. It adds what a reason contains in France, how to recognise a disruption that has ended or has not begun, and the languages available. The notifications example leaves out a reason that has ended |
| 22 December 2026 | The journey planner has a section of its own, [Journey planner](journey-planner/README.md), which can be read without the rest of the documentation. It covers finding stops, planning, departure boards and live information, and includes the planner reference, which has moved there. It adds paging, filters, places on the way, platforms on a departure board, arrivals and nearby stops, and links to the documentation of the OpenTripPlanner version in use. A planner-only key can be requested |
| 22 December 2026 | Corrected: the journey planner keeps a cancelled service in its results, with a `cancellation` alert, so that you can show it as cancelled. Its `realtimeState` is not `CANCELED`. See [Recognise a cancellation](journey-planner/live-information.md#recognise-a-cancellation) |
| 11 December 2026 | This documentation is published as one PDF for download, and this changelog is added |
| 4 December 2026 | A regular journey's events list the services monitored for that day and their live status. `journeyStatus`, given the regular journey's leg id, returns the same list |
| 4 December 2026 | An update to a regular journey carries what changed, including the reason. When a reason is known before a new time, a notification says the service may be delayed |
| 4 December 2026 | The overview describes what Journey Alerts does |
| 3 December 2026 | Regular journeys can be registered in the test environment and in production |
| 3 December 2026 | `journeyStatus` returns one leg when given a leg id, and every leg when given a journey id together with `userId`. A status keeps a typed history of its changes |
| 3 December 2026 | The language is sent with every registration. An events-only registration produces events and messages no one. Return journeys, and the fixed fields of a registration, are described |
| 3 December 2026 | A service you already know is confirmed with the journey planner before it is registered, and the limits of matching a service by its stops and time are described |
| 3 December 2026 | A journey registered well ahead is looked up again about two hours before departure, whether or not a service was found at registration. A service withdrawn from the timetable is distinguished from a cancellation. Noticing that a service has been retimed, and registering its replacement, is your system's responsibility |
| 3 December 2026 | The ticket desk demo is added, a local application that runs the whole API in any region. The documentation is arranged as guides, a reference and examples |
| 2 December 2026 | The API is available in production as well as the test environment. Events are received on the Events API. A key can read and receive events only for journeys registered with keys of the same owner |
| 2 December 2026 | Messaging is optional. An events-only integration sends no phone number. Where a phone number is sent, it includes its country code |
| 2 December 2026 | Leg ids, live information on the journey planner, and catching up on events missed while disconnected are described. A departure board can be used to choose a service, and `legReference` is sent when registering |
| 2 December 2026 | When Journey Alerts messages a user for you, it also sends its own follow-up messages. The documentation is rewritten as guides, a reference and runnable examples |
| 1 December 2026 | The first edition of this documentation, describing the Client API in the test environment |
