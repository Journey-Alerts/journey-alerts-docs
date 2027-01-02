# Integration guide

This guide takes you from having no access to a working integration. Each step is a page of its own, with complete requests and responses.

**On this page**

- [Steps](#steps)
- [Further guides](#further-guides)
- [Choose your path](#choose-your-path)
- [Integration overview](#integration-overview)
- [About the examples](#about-the-examples)
- [Before you begin](#before-you-begin)
- [Next steps](#next-steps)

## Steps

| Step | Page | Outcome |
|------|------|---------|
| 1 | [Get access](01-getting-access.md) | You have an API key and have made your first request |
| 2 | [Key concepts](02-key-concepts.md) | You know the terms the rest of the guide uses |
| 3 | [Find a journey](03-finding-a-journey.md) | You can find stops, plan a journey or read a departure board, and read live information |
| 4 | [Register a journey](04-registering-a-journey.md) | You can register a one-off or a regular journey for a user, and check what was registered |
| 5 | [Follow a journey](05-following-a-journey.md) | You can read a journey's live status and receive its events |
| 6 | [Manage journeys](06-managing-journeys.md) | You can stop and restart a journey's notifications, change it and remove it |
| 7 | [Run the complete example](07-complete-example.md) | You have run one program that performs every step above |

## Further guides

| Page | Contents |
|------|----------|
| [Journey planner](../journey-planner/README.md) | A section of its own, with more about step 3: every way to find stops, plan journeys, read departures and get live information |
| [Build notifications from events](building-notifications.md) | Which events to forward to your users, which fields to use, and a tested example with sample events |
| [Receive events by webhook](receiving-events-by-webhook.md) | Have events sent to an HTTPS address of yours, as an alternative to a WebSocket connection |
| [Client Tools](../client-tools/README.md) | A section of its own: sign in to the Journey Alerts website, issue and manage your API keys, and see how they are used |
| [Run in production](running-in-production.md) | API keys for a service, reliable event delivery, higher volumes, coverage, and a go-live checklist |
| [Ticket desk demo](../examples/ticket-desk/README.md) | A web application for your own machine that performs every step of this guide with your API key, and shows each request, response and event |

## Choose your path

| Your situation | Read |
|----------------|------|
| Your user tells you where they are going, and you help them choose a service | Every step, in order |
| You only want to plan journeys, for a tool or a page of your own, and not to have them followed | [Step 1](01-getting-access.md), asking for a planner-only key; then the [Journey planner](../journey-planner/README.md) section, which can be read on its own |
| You already hold the journey, for example from a ticket sale, and want its events so that you can inform the user yourself | Steps 1 and 2; then [Option C](03-finding-a-journey.md#option-c-confirm-a-service-you-already-know) in step 3; [Register a journey you already know](04-registering-a-journey.md#register-a-journey-you-already-know) and [Your own data](04-registering-a-journey.md#your-own-data) in step 4; [Receive events](05-following-a-journey.md#receive-events) in step 5; then [Build notifications from events](building-notifications.md) |

## Integration overview

```mermaid
sequenceDiagram
    participant U as Your user
    participant Y as Your system
    participant P as Journey planner API
    participant G as GraphQL API
    participant E as Events API

    Note over Y,P: Step 3. Find a journey
    U->>Y: Where and when they are travelling
    Y->>P: Plan a journey, or read a departure board
    P-->>Y: Services, with their stops and times
    Y->>U: Show the options
    U->>Y: Choose one

    Note over Y,G: Step 4. Register it
    Y->>G: createJourney
    G-->>Y: The journey's ids

    Note over U,E: Step 5. Follow it. Journey Alerts monitors the journey
    Y->>E: Subscribe to your events
    loop Until the journey is over
        E-->>Y: Events as things happen, with the live status
        Y->>U: Inform the user, in your own app or messages
    end
    Note over U: Optionally, Journey Alerts messages the user for you
    Y->>G: journeyStatus, whenever you want the latest

    Note over Y,G: Step 6. Manage it
    Y->>G: Stop or restart notifications, or remove the journey
```

Not every integration uses every part:

- If your system already holds the journey, from a ticket sale for example, the user does not search for it. Your system still makes one journey planner request, to confirm the service and obtain its ids before registering it. See [Option C](03-finding-a-journey.md#option-c-confirm-a-service-you-already-know).
- If you only want to plan journeys, you use the journey planner API alone, and steps 4 to 7 do not apply. See the [Journey planner](../journey-planner/README.md) section.
- If you use Journey Alerts' messaging, the user is kept informed without your system handling events. Messaging is optional. See [Events and messages](02-key-concepts.md#events-and-messages).

## About the examples

The steps follow one journey throughout: the 09:06 from Coventry to Birmingham New Street on 3 December 2026, operated by Avanti West Coast. Every request and response shown for it was recorded on that day, against the live timetable.

| Use the examples to | Do not |
|---------------------|--------|
| See the exact shape of each request and response | Send a recorded request unchanged. Its departure has passed, and its identifiers, such as leg ids and `tripId`, belong to that day's timetable |
| Follow how the values in one response become the arguments of the next request | Expect your responses to contain the same identifiers. Plan again for a departure that is still ahead, and use the values the planner returns |
| Test how your system handles events, without registering a journey | Register a journey only in order to test notification text. Use the [sample events](../examples/events) and [`notifications.mjs`](../examples/notifications.mjs) instead |

The [Journey planner](../journey-planner/README.md) section uses examples of its own, and each page says when they were recorded.

Identifiers of users, journeys, legs and events in the examples are made up. Times in the examples are in Great Britain in winter, when local time is the same as UTC; for any other region or date, see [Converting a local time](02-key-concepts.md#converting-a-local-time).

## Before you begin

You need:

- an API key ([Step 1](01-getting-access.md))
- a way to send HTTPS requests with a JSON body. The examples use `curl`; the example programs use Node.js 22 or later

No Journey Alerts software has to be installed.

## Next steps

- [Step 1: Get access](01-getting-access.md): request an API key and make your first request.
- [Ticket desk demo](../examples/ticket-desk/README.md): see the whole API working before you begin.
