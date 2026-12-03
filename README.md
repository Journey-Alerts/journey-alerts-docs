# Journey Alerts Client API

The Journey Alerts Client API lets your systems register journeys for your users. Journey Alerts then monitors each journey, from before the user sets off until after they arrive, and sends your system an event, with the live information behind it, whenever something worth knowing happens.

What you do with the events is up to you: show them in your own app, send your own messages, or both. Journey Alerts can also message the user for you, on a messaging channel you provide. That part is optional: an events-only integration never contacts the user, and needs no phone number or other contact details for them.

With an API key you can:

- find stops, plan journeys and read departure boards, with live information
- register a journey for one of your users, once or as a regular journey on chosen days of the week
- read a journey's live status
- receive a journey's events as they happen
- receive an event ahead of each day a regular journey is made
- pause, restart or stop a journey's notifications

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

## How this documentation is organised

| | What it is | Start here |
|---|---|---|
| **Guides** | Step-by-step instructions, with complete examples, for each stage of an integration | [Integration guide](guides/README.md) |
| **Reference** | Every operation, argument, type and field, for looking things up | [API reference](reference/README.md) |
| **Examples** | Things you can run: a demo for your browser that shows the whole API working, scripts that receive events, register and follow a journey, and turn events into notifications, and sample events to try them on | [Examples](examples/README.md), [Ticket desk demo](examples/ticket-desk/README.md) |

If you are new to the API, read the guides in order. They take about half an hour.

If you would sooner see it working first, run the [ticket desk](examples/ticket-desk/README.md): a demo on your own machine that sells a pretend ticket, registers the journey, and shows its events arriving, with every request and response in view.

## Endpoints

There are three endpoints. All three use the same API key.

| Endpoint | Test | Production |
|----------|------|------------|
| GraphQL API | `https://staging-client-api.journey-alerts.com/graphql` | `https://client-api.journey-alerts.com/graphql` |
| Journey planner API | `https://planner.staging-client-api.journey-alerts.com/otp/{region}/gtfs/v1` | `https://planner.client-api.journey-alerts.com/otp/{region}/gtfs/v1` |
| Events API | `wss://events.staging-client-api.journey-alerts.com/event/realtime` | `wss://events.client-api.journey-alerts.com/event/realtime` |

Every request to the GraphQL API and the journey planner API carries your key in a header:

```
Authorization: Bearer YOUR_API_KEY
```

The Events API takes the same key when you connect and subscribe ([Events API](reference/events-api.md#connecting)).

To get a key, see [Getting access](guides/01-getting-access.md).

## Support

For help with an integration, or to ask for an API key, contact api-support@journey-alerts.com.
