# Journey Alerts Client API

The Journey Alerts Client API lets your systems register journeys for your users and receive live information about them. Journey Alerts monitors each journey from before the user sets off until after they arrive, and sends your system an event, carrying the journey's live status, whenever something changes or a set point in the journey is reached.

**On this page**

- [About Journey Alerts](#about-journey-alerts)
  - [Using only the journey planner](#using-only-the-journey-planner)
- [Capabilities](#capabilities)
- [How it works](#how-it-works)
- [Documentation structure](#documentation-structure)
- [Endpoints](#endpoints)
- [Authentication](#authentication)
- [For AI agents](#for-ai-agents)
- [Support](#support)

## About Journey Alerts

Journey Alerts sends people automatic, real-time alerts about the journeys they make on public transport. A person tells Journey Alerts which journey they are making, and Journey Alerts follows it from before they set off until after they arrive, and tells them what they need to know at each point:

- before they leave: whether their service is on time, and which platform or stop it leaves from
- when something changes: a delay, a cancellation, a change of platform, and the reason where one is given
- as they travel: when they are due to arrive, and their next connection

The person does not have to keep checking a departure board or an app: the information reaches them when it matters. Journey Alerts covers many kinds of public transport, including trains, buses, trams and metro services, in a growing number of regions.

There are two ways to bring this to your users:

| Option | How your users are informed |
|--------|-----------------------------|
| Journey Alerts' messaging | Journey Alerts messages each user itself, on a messaging service that they already use, such as WhatsApp. There is no app to install. [www.journey-alerts.com](https://www.journey-alerts.com) shows the service in this form |
| Your own systems, with this API | Your system registers each user's journey and receives its live information as events. You inform the user in your own app, on your own website or in your own messages |

The two can be combined: with this API you can also register journeys for Journey Alerts to message about.

**Journey Alerts is not primarily a journey planner.** It follows a journey that has already been chosen. To help you choose one, the API includes a full journey planner, with live information: use it to find the stops and services your users travel on, so that you can register their journeys.

### Using only the journey planner

The journey planner is designed to produce the details of a trip for Journey Alerts to follow, and Journey Alerts recommends using the two together. It is also a capable planner in its own right, and you can use it alone, for example for an internal tool or a planning page of your own. It plans by departure or arrival time, from door to door, across the kinds of public transport that the region covers, with control over the kinds of transport, operators, changes and places visited on the way.

If that is what you need, go straight to the [Journey planner](journey-planner/README.md) section, which can be read on its own. You need an API key, but no messaging channel, and you do not register any journeys.

## Capabilities

With an API key you can:

- find stops, plan journeys and read departure boards, with live information
- register a journey for one of your users, once or as a regular journey on chosen days of the week
- read a journey's live status
- receive a journey's events as they happen, over a WebSocket connection or at an HTTPS address of your own
- receive an event ahead of each day a regular journey is made, listing the services the user could take with their live status, and further events when one of those services is cancelled or delayed
- pause, restart or stop a journey's notifications, and remove a journey

What your system does with the events is for you to decide: show them in your own app, send your own messages, or both. Journey Alerts can also message your users for you, on a messaging channel that you provide. Messaging is optional: an events-only integration never contacts the user, and needs no phone number or other contact details. See [Events and messages](guides/02-key-concepts.md#events-and-messages).

## How it works

```mermaid
flowchart LR
    Y[Your system]
    P[Journey planner API]
    G[GraphQL API]
    M((Journey Alerts<br/>monitors<br/>the journey))
    E[Events API]
    U[Your user]

    Y -- "1. find a journey" --> P
    Y -- "2. register it" --> G
    G --> M
    M -- "3. events, with<br/>live information" --> E
    E -- "as they happen" --> Y
    Y -- "4. your own app<br/>or messages" --> U
    M -. "optional: Journey Alerts<br/>messages the user for you" .-> U
```

1. Your system finds the service the user is taking, with the journey planner API.
2. Your system registers the journey with the GraphQL API.
3. Journey Alerts monitors the journey and publishes its events on the Events API. It can also send them to a [webhook](guides/receiving-events-by-webhook.md).
4. Your system receives the events and keeps the user informed.

## Documentation structure

| Section | Contents | Start here |
|---------|----------|------------|
| Guides | Step-by-step instructions, with complete requests and responses, for each stage of an integration | [Integration guide](guides/README.md) |
| Journey planner | A complete guide to finding stops, planning journeys, departure boards and live information, with a reference. It can be read on its own | [Journey planner](journey-planner/README.md) |
| Client Tools | How to sign in to the Journey Alerts website for clients, issue and manage API keys, and see how your keys and webhooks are used | [Client Tools](client-tools/README.md) |
| Reference | Every operation, argument, type, field, event, error and limit of the GraphQL API and the Events API, and every kind of live alert | [API reference](reference/README.md) |
| Examples | Programs you can run: a browser demo of the whole API, scripts that register and follow a journey, receive events over a connection or a webhook, and turn events into notifications, and sample events | [Examples](examples/README.md) |
| Changelog | Changes to the API and to this documentation, recorded by date. The API has no version number | [Changelog](CHANGELOG.md) |
| PDF | This documentation in one file, for download and circulation. The changelog is at the end | [Journey Alerts Client API (PDF)](pdf/journey-alerts-client-api.pdf) |

If you are new to the API, read the guides in order; they take about half an hour. If you only want to plan journeys, get a key ([Step 1](guides/01-getting-access.md)) and then read the [Journey planner](journey-planner/README.md) section instead. To see the API working before you read, run the [ticket desk demo](examples/ticket-desk/README.md) on your own machine.

## Endpoints

There are three endpoints. All three accept the same API key.

| Endpoint | Test environment | Production environment |
|----------|------------------|------------------------|
| GraphQL API | `https://staging-client-api.journey-alerts.com/graphql` | `https://client-api.journey-alerts.com/graphql` |
| Journey planner API | `https://planner.staging-client-api.journey-alerts.com/otp/{region}/gtfs/v1` | `https://planner.client-api.journey-alerts.com/otp/{region}/gtfs/v1` |
| Events API | `wss://events.staging-client-api.journey-alerts.com/event/realtime` | `wss://events.client-api.journey-alerts.com/event/realtime` |

The test environment accepts only test keys, which begin `ja_test_`, and the production environment only production keys, which begin `ja_live_`. See [Environments](guides/01-getting-access.md#environments).

## Authentication

Every request to the GraphQL API and the journey planner API carries your API key in the `Authorization` header:

```text
Authorization: Bearer YOUR_API_KEY
```

The Events API takes the same key when you connect and when you subscribe. See [Open a connection](reference/events-api.md#open-a-connection).

To request a key, see [Step 1: Get access](guides/01-getting-access.md). To issue and manage your own, see [Client Tools](client-tools/README.md).

## For AI agents

If you are a software agent reading or using this repository, start with [`AGENTS.md`](AGENTS.md). It lists the repository's contents, the rules an integration must follow, and how to run and test the examples.

## Support

For help with an integration, or to have one set up, contact api-support@journey-alerts.com.
