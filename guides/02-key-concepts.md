# Step 2: Key concepts

A short tour of the terms used in the rest of the guide. There is nothing to do on this page.

## The three endpoints

| Endpoint | Protocol | What it is for |
|----------|----------|----------------|
| **Journey planner API** | GraphQL over HTTPS | Finding stops, planning journeys, reading departure boards |
| **GraphQL API** | GraphQL over HTTPS | Registering journeys, reading them and their live status, managing them |
| **Events API** | WebSocket | Receiving your journeys' events as they happen |

The planner and the GraphQL API are separate endpoints with separate schemas. A query written for one will not work on the other.

## Events and messages

Once a journey is registered, Journey Alerts monitors it. What it finds out reaches you, and your user, in two ways:

| | What it is | Optional? |
|---|---|---|
| **Events** | A notice sent to your system whenever something worth knowing happens to the journey: it is about to leave, it is running late, its platform has been announced, it has arrived. Each event carries the journey's live status at that moment | No. Events are the core of the service |
| **Messages** | Messages that Journey Alerts itself sends to the user, on a messaging channel you provide, written from the same information | Yes |

Events, and the live status they carry, are what every integration is built on. Use them to update your own app, to send your own messages, or both.

Journey Alerts' own messaging is optional. Say whether you want it when you ask for a key ([step 1](01-getting-access.md#ask-for-a-key)):

| You want | Your key is given | What happens to a registered journey |
|----------|-------------------|--------------------------------------|
| Events only. You tell your users yourself | The events-only platform, `crm` | It is monitored and produces events. Journey Alerts never contacts the user |
| Journey Alerts to message your users as well | A messaging platform, such as `whatsapp` | It is monitored, it produces events, and the user is messaged on your channel |

A key can be given both, and you choose for each journey by the platform you register it on.

Where this documentation says "if you use Journey Alerts' messaging", it applies only to journeys registered on a messaging platform.

Together, a journey's events and its messages are called its **notifications**. Switching a journey's notifications off stops both.

## Platform and channel

Every journey is registered on a platform and a channel. You pass the pair each time you register a journey.

| Term | Meaning | Examples |
|------|---------|----------|
| **Platform** | What kind of channel it is: the events-only platform, or a kind of messaging service | `crm` (events only), `whatsapp`, `webchat`, `facebook` |
| **Channel** | Your own account on that platform, identified by a `channelId`. On a messaging platform that is, for example, your WhatsApp sender, your web chat or your Facebook page | Given to you with your key |

On a messaging platform, the platform and channel are where the user's messages are sent. On the events-only platform, `crm`, nothing is sent to anybody: the channel simply identifies your integration.

Your key comes with the platform and channel pairs you may register journeys on. `apiClient` lists them ([step 1](01-getting-access.md#check-that-your-key-works)).

## User

A user is the person travelling. When you register a journey you identify them by `userChannelId`. What that is depends on the platform:

| Platform | `userChannelId` | Example |
|----------|-----------------|---------|
| `crm`, the events-only platform | Your own identifier for the user, such as a customer or account number. It need not be a phone number or anything else that could be used to contact them | `customer-0042` |
| A phone-based platform, such as `whatsapp` | The user's phone number in international format, digits only: no `+`, no spaces, no leading zeros | `447700900123` |
| `webchat` | Your own identifier for the visitor in your web chat | `visitor-42` |
| `facebook` | The user's page-scoped id | `1234567890123456` |

Write it the same way every time. The same person written two ways (a phone number with and without a `+`, for example) is treated as two different users.

The first time you register a journey for a `userChannelId`, Journey Alerts creates a user and gives them a `userId`. Later journeys for the same `userChannelId` on the same channel belong to the same user. You will see the `userId` on every journey you read, and you need it for two operations: `userJourneys` and `updateUserOptOut`.

### If you use Journey Alerts' messaging

Registering a journey on a messaging platform causes Journey Alerts to message that user on the channel. **Only register journeys for people who have agreed to receive those messages.**

- Registering does not itself send a message. The user's first message is the journey's next scheduled update. Tell them yourself that they are signed up.
- The user is messaged exactly as if they had registered the journey themselves on that channel. As well as updates about the journey, that includes Journey Alerts' own follow-ups: for example, after they arrive, an invitation to set up a regular journey. Let your users know to expect these.
- Not every event produces a message. Some events exist only for your system.

## Journey and legs

A **journey** is what the user is travelling: from one place to another, at a particular time.

A journey is made of one or more **legs**. A leg is a single ride on one service between two stops, with no changes. A direct train is a journey of one leg. A journey of more than one leg, such as a train followed by a bus, is called a **multi-leg journey**. This one has two legs:

```mermaid
flowchart LR
    A([Coventry]) -- "leg 0: train, 09:27 to 09:48" --> B([Birmingham New Street])
    B -- "leg 1: train, 09:52 to 10:56" --> C([Shrewsbury])
```

Walking between stops is not a leg. Only rides on public transport are registered.

### Journey ids and leg ids

When you register a journey you get back one id for each of its legs. The API calls this id `journeyId` everywhere, and it is made of two parts joined by a `|`:

```
33333333-4444-4555-8666-777777777777|88888888-9999-4aaa-8bbb-222222222222
└─────────── journey id ───────────┘ └──────── this leg's own part ─────┘
└──────────────────────────────── leg id ───────────────────────────────┘
```

This documentation uses two names for it:

| Name | What it is | Example |
|------|------------|---------|
| **Leg id** | The whole value: both parts and the `\|` between them. It identifies one leg. This is what registering a journey returns, and what every field and argument called `journeyId` holds | `33333333-4444-4555-8666-777777777777\|88888888-9999-4aaa-8bbb-222222222222` |
| **Journey id** | The first part, before the `\|`. It is the same for every leg of the journey, so it identifies the journey as a whole | `33333333-4444-4555-8666-777777777777` |

The second part is different for each leg. It is never used on its own.

Which of the two to give, and what the operation then applies to:

| Where | Give | Applies to |
|-------|------|------------|
| `journey` | A leg id | That leg only |
| `journeyStatus` | A leg id | That leg only |
| `journeyStatus` | A journey id, together with the user's `userId` | Every leg of the journey |
| `updateJourneyNotification`, `deleteJourney` | The leg id of any leg of the journey | Every leg of the journey |
| `updateRegularJourney` | A leg id | That leg only |
| `userJourneys`, in its optional `journeyId` argument | A journey id, or a leg id | Every leg of the journey |
| The name of an events channel | A journey id | Every leg of the journey |

A journey of one leg still has a leg id in two parts.

> A leg id is not the same thing as the `id` the journey planner gives each leg of a plan. That one is the planner's own, is sent as `legId` when you register a journey ([step 4](04-registering-a-journey.md#how-a-leg-becomes-a-service-entry)), and is not used to identify a registered journey.

### One-off and regular journeys

| | One-off journey | Regular journey |
|---|---|---|
| What it is | One trip at one date and time | The same trip on chosen days of the week, such as a commute |
| Registered with | `createJourney` | `createRegularJourney` |
| Tied to | Particular services. You must know which service the user is taking: a ticket valid on any service cannot be registered as it stands ([step 3](03-finding-a-journey.md)) | An origin, a destination and a time of day |
| What you get | Events before, during and after that trip, each with the trip's live status | An event ahead of each day the journey is made, and further events if the services for that day are disrupted |

## Region

Journey Alerts covers several regions, and more are added over time. A region is named by a short code, for example `GB` (Great Britain), `FR` (France) or `DE` (Germany). Which regions are covered, and which kinds of transport and how much live information within each, varies and grows over time. Ask your Journey Alerts account manager what is covered for the services you need.

The region appears in two places:

- in the address of the journey planner, in lower case: `https://planner.staging-client-api.journey-alerts.com/otp/gb/gtfs/v1`
- in the journey you register, in upper case: `"region": "GB"`

## Stops and stop ids

Every stop and station has an id in the journey planner, called its `gtfsId`. It has two parts joined by a colon: the source of the timetable data, then the stop's id in that source.

| Stop | `gtfsId` |
|------|----------|
| Coventry railway station | `rail:COVNTRY` |
| Birmingham New Street railway station | `rail:BHAMNWS` |

This id works in every region and for every kind of transport, so it is what the examples in this guide use. When you give a stop to the GraphQL API you also say what kind of code it is, and for a `gtfsId` that is the code type `GTFS`.

[Step 3](03-finding-a-journey.md#find-stops) shows how to find a stop's id.

> **If you already hold other codes for your stops.** Some regions have well-known codes of their own. For rail in Great Britain, for example, every station has a three-letter code such as `COV`, with the code type `CRS`. You can use those instead of a `gtfsId` where they exist. See [Using other stop codes](04-registering-a-journey.md#using-other-stop-codes).

## Dates and times

Four forms appear in the API. Each field's description in the reference says which it uses.

| Form | Example | Used for |
|------|---------|----------|
| Date and time with an offset (ISO 8601) | `2026-12-03T09:06:00+00:00` | Most times you send and most times you read |
| Seconds since 1 January 1970 UTC | `1796288760` | Numeric fields such as `originDeparture` and `muteUntil` |
| Seconds after the start of the service's day | `32760` (09:06) | Departure boards in the journey planner. See [step 3](03-finding-a-journey.md#option-b-read-a-departure-board) |
| Hours and minutes in the region's local time | `09:06` | The time of day of a regular journey. It is the time on the clock where the journey is made, so a journey at 08:05 stays at 08:05 when the clocks change |

## Free-form fields

A few fields hold data whose shape is not fixed. `customData` is the one you will use most. In the GraphQL API these fields have the type `AWSJSON`, which means **a string that contains JSON**:

```json
{ "customData": "{\"bookingRef\":\"ABC123\"}" }
```

- When you send such a field, convert your object to a JSON string first.
- When you read one, parse the string to get the object back.

In events from the Events API the same fields are ordinary JSON objects, not strings.

## Your journeys

Once a journey is registered, it can be read, managed and followed only with keys issued against the same address as the key that registered it.

```mermaid
flowchart TB
    subgraph You [Keys issued against your address]
        K1[Key 1]
        K2[Key 2]
    end
    subgraph Other [Keys issued against another address]
        K3[Key 3]
    end
    J1[(Journeys registered<br/>with key 1 or key 2)]
    J2[(Journeys registered<br/>with key 3)]
    K1 --> J1
    K2 --> J1
    K3 --> J2
    K1 -. "cannot see" .-> J2
    K3 -. "cannot see" .-> J1
```

- If you hold several keys, they all see the journeys registered with any of them. A replacement for a lost key carries on where the old one left off.
- Keys issued against a different address do not see your journeys, even in the same organisation and on the same channel. To your key their journeys do not exist, and the reverse. This is why a team should have all of its keys issued against one shared address ([Keys for a service](running-in-production.md#keys-for-a-service)).
- Journeys that were not registered through this API, for example by a user directly in your messaging channel, are not visible through it.

Next: [Finding a journey](03-finding-a-journey.md)
