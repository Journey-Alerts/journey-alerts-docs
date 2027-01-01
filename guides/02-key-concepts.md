# Step 2: Key concepts

This page explains the concepts and terms that the rest of the guides use. It has no tasks to complete: read it before you find and register journeys, and return to the [Glossary](#glossary) when you need a definition.

**On this page**

- [The three endpoints](#the-three-endpoints)
- [Events and messages](#events-and-messages)
- [Platform and channel](#platform-and-channel)
- [User](#user)
  - [Users on a messaging platform](#users-on-a-messaging-platform)
- [Journeys and legs](#journeys-and-legs)
  - [Journey ids and leg ids](#journey-ids-and-leg-ids)
  - [One-off and regular journeys](#one-off-and-regular-journeys)
- [Region](#region)
- [Stops and stop ids](#stops-and-stop-ids)
- [Dates and times](#dates-and-times)
  - [Converting a local time](#converting-a-local-time)
- [Free-form fields](#free-form-fields)
- [Your journeys](#your-journeys)
- [Glossary](#glossary)
- [Next steps](#next-steps)

## The three endpoints

| Endpoint | Protocol | Purpose |
|----------|----------|---------|
| **Journey planner API** | GraphQL over HTTPS | Finding stops, planning journeys and reading departure boards |
| **GraphQL API** | GraphQL over HTTPS | Registering journeys, reading them and their live status, and managing them |
| **Events API** | WebSocket | Receiving your journeys' events as they happen |

The journey planner API and the GraphQL API are separate endpoints with separate schemas. A query written for one does not work on the other.

## Events and messages

Once a journey is registered, Journey Alerts monitors it. What Journey Alerts finds out reaches you, and your user, in two ways:

| Output | Description | Optional |
|--------|-------------|----------|
| **Events** | A notice sent to your system whenever something significant happens to the journey: it is about to leave, it is running late, its platform has been announced, or it has arrived. Each event carries the journey's live status at that moment | No. Events are the core of the service |
| **Messages** | Messages that Journey Alerts itself sends to the user, on a messaging channel that you provide, written from the same information | Yes |

Every integration is built on events and the live status they carry. Use them to update your own app, to send your own messages, or both.

Journey Alerts' own messaging is optional. Say whether you want it when you ask for your integration to be set up ([step 1](01-getting-access.md#ask-for-a-key)):

| You want | Register journeys on | What happens to a registered journey |
|----------|-------------------|--------------------------------------|
| Events only. You inform your users yourself | The events-only platform. This is always `crm` | It is monitored and produces events. Journey Alerts never contacts the user |
| Journey Alerts to message your users as well | A messaging platform, such as `whatsapp` | It is monitored, it produces events, and the user is messaged on your channel |

Every integration that registers journeys has the events-only platform. Messaging platforms are added to it, so an integration with messaging has both. You then choose for each journey, by the platform that you register it on.

Where this documentation says "if you use Journey Alerts' messaging", it applies only to journeys registered on a messaging platform.

Together, a journey's events and its messages are called its **notifications**. Switching a journey's notifications off stops both.

## Platform and channel

Every journey is registered on a platform and a channel. You pass the pair each time you register a journey.

| Term | Meaning | Examples |
|------|---------|----------|
| **Platform** | The kind of channel: the events-only platform, or a kind of messaging service | `crm` (events only), `whatsapp`, `webchat`, `facebook` |
| **Channel** | Your own account on that platform, identified by a `channelId`. On a messaging platform, it is, for example, your WhatsApp sender, your web chat or your Facebook page | Given to you with your key |

On a messaging platform, the platform and channel are where the user's messages are sent. On the events-only platform, `crm`, nothing is sent to anybody: the channel only identifies your integration.

Your integration has the platform and channel pairs that its keys may register journeys on. They are the same for all of its keys. `apiClient` lists them ([step 1](01-getting-access.md#check-that-your-key-works)).

## User

A user is the person travelling. When you register a journey, you identify the user by `userChannelId`. Its value depends on the platform:

| Platform | `userChannelId` | Example |
|----------|-----------------|---------|
| `crm`, the events-only platform | Your own identifier for the user, such as a customer or account number. It does not need to be a phone number or anything else that could be used to contact them | `customer-0042` |
| A phone-based platform, such as `whatsapp` | The user's phone number in international format, digits only: no `+`, no spaces and no leading zeros | `447700900123` |
| `webchat` | Your own identifier for the visitor in your web chat | `visitor-42` |
| `facebook` | The user's page-scoped id | `1234567890123456` |

Write the `userChannelId` the same way every time. The same person written in two ways (a phone number with and without a `+`, for example) is treated as two different users.

The first time you register a journey for a `userChannelId`, Journey Alerts creates a user and gives them a `userId`. Later journeys for the same `userChannelId` on the same channel belong to the same user. The `userId` is on every journey you read, and two operations require it: `userJourneys` and `updateUserOptOut`.

### Users on a messaging platform

Registering a journey on a messaging platform causes Journey Alerts to message that user on the channel. **Register journeys only for people who have agreed to receive those messages.**

- Registering does not itself send a message. The user's first message is the journey's next scheduled update. Tell the user yourself that they are signed up.
- Journey Alerts messages the user exactly as if they had registered the journey themselves on that channel. As well as updates about the journey, that includes Journey Alerts' own follow-up messages: for example, after they arrive, an invitation to set up a regular journey. Tell your users to expect these.
- Not every event produces a message. Some events exist only for your system.

## Journeys and legs

A **journey** is what the user is travelling: from one place to another, at a particular time.

A journey is made of one or more **legs**. A leg is a single ride on one service between two stops, with no changes. A direct train is a journey of one leg. A journey of more than one leg, such as a train followed by a bus, is called a **multi-leg journey**. This journey has two legs:

```mermaid
flowchart LR
    A([Coventry]) -- "leg 0: train, 09:27 to 09:48" --> B([Birmingham New Street])
    B -- "leg 1: train, 09:52 to 10:56" --> C([Shrewsbury])
```

Walking between stops is not a leg. Only rides on public transport are registered.

### Journey ids and leg ids

When you register a journey, you receive one id for each of its legs. The API calls this id `journeyId` everywhere. It is made of two parts joined by a `|`:

```text
33333333-4444-4555-8666-777777777777|88888888-9999-4aaa-8bbb-222222222222
└─────────── journey id ───────────┘ └──────── this leg's own part ─────┘
└──────────────────────────────── leg id ───────────────────────────────┘
```

This documentation uses two names for it:

| Name | Description | Example |
|------|-------------|---------|
| **Leg id** | The whole value: both parts and the `\|` between them. It identifies one leg. Registering a journey returns it, and every field and argument called `journeyId` holds it | `33333333-4444-4555-8666-777777777777\|88888888-9999-4aaa-8bbb-222222222222` |
| **Journey id** | The first part, before the `\|`. It is the same for every leg of the journey, so it identifies the journey as a whole | `33333333-4444-4555-8666-777777777777` |

The second part is different for each leg. It is never used on its own.

The following table shows which of the two to give, and what the operation then applies to:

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

> [!NOTE]
> A leg id is not the same as the `id` that the journey planner gives each leg of a plan. The planner's `id` is its own: you send it as `legId` when you register a journey ([step 4](04-registering-a-journey.md#build-a-service-entry-from-a-leg)), and it is not used to identify a registered journey.

### One-off and regular journeys

| Property | One-off journey | Regular journey |
|----------|-----------------|-----------------|
| Description | One trip at one date and time | The same trip on chosen days of the week, such as a commute |
| Registered with | `createJourney` | `createRegularJourney` |
| Tied to | Particular services. You must know which service the user is taking: a ticket valid on any service cannot be registered as it stands ([step 3](03-finding-a-journey.md)) | An origin, a destination and a time of day |
| What you receive | Events before, during and after that trip, each with the trip's live status | An event ahead of each day the journey is made, listing the services the user could take that day with their live status, and further events if one of those services is cancelled or delayed |

## Region

Journey Alerts covers several regions, and adds more over time. A region is named by a short code, for example `GB` (Great Britain), `FR` (France) or `DE` (Germany, where only the Berlin area is covered at present). The regions covered, and the kinds of transport and the amount of live information within each, vary and grow over time. Ask your Journey Alerts account manager what is covered for the services you need.

The region appears in two places:

- in the address of the journey planner, in lower case: `https://planner.staging-client-api.journey-alerts.com/otp/gb/gtfs/v1`
- in the journey you register, in upper case: `"region": "GB"`

## Stops and stop ids

Every stop and station has an id in the journey planner, called its `gtfsId`. It has two parts joined by a colon: the source of the timetable data, then the stop's id in that source.

| Stop | `gtfsId` |
|------|----------|
| Coventry railway station | `rail:COVNTRY` |
| Birmingham New Street railway station | `rail:BHAMNWS` |

This id works in every region and for every kind of transport, so the examples in the guides use it. When you give a stop to the GraphQL API, you also give its kind of code, and for a `gtfsId` that is the code type `GTFS`.

[Step 3](03-finding-a-journey.md#find-stops) shows how to find a stop's id.

> [!TIP]
> If you already hold other codes for your stops, you may be able to use them. Some regions have well-known codes of their own. For rail in Great Britain, for example, every station has a three-letter code such as `COV`, with the code type `CRS`. You can use those codes instead of a `gtfsId` where they exist. See [Use other stop codes](04-registering-a-journey.md#use-other-stop-codes).

## Dates and times

Four forms of date and time appear in the API. Each field's description in the reference states which form it uses.

| Form | Example | Used for |
|------|---------|----------|
| Date and time with an offset (ISO 8601) | `2026-12-03T09:06:00+00:00` | Most times you send and most times you read |
| Seconds since 1 January 1970 UTC | `1796288760` | Numeric fields such as `originDeparture` and `muteUntil` |
| Seconds after the start of the service's day | `32760` (09:06) | Departure boards in the journey planner. See [step 3](03-finding-a-journey.md#option-b-read-a-departure-board) |
| Hours and minutes in the region's local time | `09:06` | The time of day of a regular journey. It is the time on the clock where the journey is made, so a journey at 08:05 stays at 08:05 when the clocks change |

### Converting a local time

A timetable gives clock times in its region's time zone. To send such a time to the API, write it with that time zone's offset from UTC on that date. The offset changes when the clocks change.

| Region | Time zone |
|--------|-----------|
| `GB` | `Europe/London` |
| `FR` | `Europe/Paris` |
| `DE` | `Europe/Berlin` |

The journey planner reports the time zone of each region's timetable. See [Time zones](../journey-planner/reference.md#time-zones).

| Clock time in the region | Time zone | Offset on that date | Written for the API |
|--------------------------|-----------|---------------------|---------------------|
| 09:06 on 3 December 2026 | `Europe/London` | `+00:00` | `2026-12-03T09:06:00+00:00` |
| 09:06 on 15 July 2027 | `Europe/London` | `+01:00` | `2027-07-15T09:06:00+01:00` |
| 09:06 on 3 December 2026 | `Europe/Paris` | `+01:00` | `2026-12-03T09:06:00+01:00` |

> [!IMPORTANT]
> Do not add `Z` to a clock time. `2026-12-03T09:06:00Z` means 09:06 UTC, which is 10:06 in Paris.

A departure board gives each departure as two values: `serviceDay`, the start of the service day in seconds since 1 January 1970 UTC, and `scheduledDeparture`, the number of seconds after that. `serviceDay` is midnight in the region's time zone at the start of the service day. On the two days a year when the clocks change, it is twelve hours before noon. Work out the service date in the region's time zone, not in UTC.

The following values are real, from a departure board at Gare de Lyon, Paris:

| Value | Meaning |
|-------|---------|
| `serviceDay`: `1796252400` | `2026-12-02T23:00:00Z`, which is midnight at the start of 3 December in Paris |
| `scheduledDeparture`: `84733` | 23:32:13 on 3 December in Paris |
| `scheduledDeparture`: `86533` | 00:02:13 on 4 December in Paris, although the service still belongs to the service day of 3 December |

The service date, in the form `YYYYMMDD` (for example, for `serviceDate` in the planner's `trip` query), is `20261203`. Formatting `serviceDay` in UTC gives `20261202`, which is the wrong day.

In JavaScript:

```javascript
// The service date, as YYYYMMDD, in the region's time zone.
const serviceDate = new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Paris" })
  .format(new Date(serviceDay * 1000))
  .replaceAll("-", "");
// The departure, as a moment in time.
const departs = new Date((serviceDay + scheduledDeparture) * 1000);
```

## Free-form fields

A few fields hold data whose shape is not fixed. `customData` is the one you are most likely to use. In the GraphQL API these fields have the type `AWSJSON`, which means **a string that contains JSON**:

```json
{ "customData": "{\"bookingRef\":\"ABC123\"}" }
```

- When you send such a field, convert your object to a JSON string first.
- When you read one, parse the string to obtain the object.

In events from the Events API, the same fields are ordinary JSON objects, not strings.

## Your journeys

Each API key belongs to an **integration**: one system that you connect to Journey Alerts. Once a journey is registered, only the keys of the same integration can read, manage and follow it.

```mermaid
flowchart TB
    subgraph You [Keys of one integration]
        K1[Key 1]
        K2[Key 2]
    end
    subgraph Other [Keys of another integration]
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

- All of an integration's keys can do the same: they have the same platforms and channels, and the same budget each. They see the journeys registered with any of them, and have the same events channel and webhooks. A replacement for a lost key continues where the old one left off. In this documentation, "your API keys" means the keys of one integration.
- The keys of another integration do not see your journeys, even in the same organisation and on the same channel. To your key, their journeys do not exist, and the reverse is also true. This keeps apart systems that are run by different teams or suppliers.
- Journeys that were not registered through this API, for example by a user directly in your messaging channel, are not visible through it.

## Glossary

| Term | Meaning |
|------|---------|
| API key | The credential sent with every request. See [Send the key with every request](01-getting-access.md#send-the-key-with-every-request). |
| Test environment, production environment | The two environments. Test keys begin `ja_test_`, and production keys begin `ja_live_`. See [Environments](01-getting-access.md#environments). |
| Region | An area that Journey Alerts covers, named by a code such as `GB`. See [Region](#region). |
| Stop id | A stop's `gtfsId`, such as `rail:COVNTRY`: the source of the timetable data and the stop's id in that source, joined by a colon. See [Stops and stop ids](#stops-and-stop-ids). |
| Service | One run of a train, bus or other vehicle, identified by its `tripId`. See [Journeys and legs](#journeys-and-legs). |
| Journey | Everything registered in one request: one or more legs, from one place to another at a particular time. See [Journeys and legs](#journeys-and-legs). |
| Leg | One part of a journey: a single ride on one service between two stops, with no changes. See [Journeys and legs](#journeys-and-legs). |
| Journey id, leg id | The id of a journey, and the id of one of its legs. A leg id is the journey id, a `\|` and a part of the leg's own. See [Journey ids and leg ids](#journey-ids-and-leg-ids). |
| One-off journey, regular journey | A journey made once, at one date and time, and a journey made on chosen days of the week. See [One-off and regular journeys](#one-off-and-regular-journeys). |
| User | The person travelling, identified by `userChannelId` when you register a journey. Journey Alerts gives each user a `userId`. See [User](#user). |
| Platform, channel | The platform and the channel on it that a journey is registered on. The platform is the events-only platform or a messaging platform; the channel is your own account on it, identified by a `channelId`. See [Platform and channel](#platform-and-channel). |
| Events-only platform | The platform `crm`, on which journeys produce events and nobody is messaged. See [Events and messages](#events-and-messages). |
| Event | A notice sent to your system, on the Events API or to a webhook, when something significant happens to a journey. Each event carries the journey's live status at that moment. See [Events and messages](#events-and-messages). |
| Set point | A fixed moment in a journey at which an event is produced, such as five minutes before departure. See [Set-point event types](../reference/events-api.md#set-point-event-types). |
| Message | Text that Journey Alerts sends to a user on a messaging platform, written from the same information as the events. See [Events and messages](#events-and-messages). |
| Live status | The state of a journey as Journey Alerts monitors it. You read it on the GraphQL API, and each event carries it. See [`journeyStatus`](../reference/graphql-api.md#journeystatus). |
| Events channel | A channel on the Events API on which your journeys' events are published. The events channel for one journey is named with its journey id, and carries the events of every leg of that journey. See [Channels](../reference/events-api.md#channels). |

## Next steps

- [Step 3: Find a journey](03-finding-a-journey.md): find stops and plan the journey that your user is making.
- [Step 4: Register a journey](04-registering-a-journey.md): register a one-off or a regular journey.
- [API reference](../reference/README.md): the definitive description of every operation, type and field.
