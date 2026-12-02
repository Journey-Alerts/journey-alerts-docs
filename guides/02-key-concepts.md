# Step 2: Key concepts

A short tour of the terms used in the rest of the guide. There is nothing to do on this page.

## The three endpoints

| Endpoint | Protocol | What it is for |
|----------|----------|----------------|
| **Journey planner API** | GraphQL over HTTPS | Finding stops, planning journeys, reading departure boards |
| **GraphQL API** | GraphQL over HTTPS | Registering journeys, reading them and their live status, managing them |
| **Events API** | WebSocket | Receiving your journeys' events as they happen |

The planner and the GraphQL API are separate endpoints with separate schemas. A query written for one will not work on the other.

## Platform and channel

Journey Alerts keeps a user informed by sending them messages. Where those messages go is described by two values:

| Term | Meaning | Examples |
|------|---------|----------|
| **Platform** | The kind of messaging service | `whatsapp`, `webchat`, `facebook` |
| **Channel** | Your own account on that platform: your WhatsApp sender, your web chat, your Facebook page. It is identified by a `channelId` | Given to you with your key |

Your key comes with the platform and channel pairs you may register journeys on. You pass one pair each time you register a journey. `apiClient` lists them ([step 1](01-getting-access.md#check-that-your-key-works)).

## User

A user is the person travelling. When you register a journey you identify them by their address on the channel, called `userChannelId`:

| Platform | `userChannelId` | Example |
|----------|-----------------|---------|
| A phone-based platform, such as `whatsapp` | The user's phone number in international format, digits only: no `+`, no spaces, no leading zeros | `447700900123` |
| `webchat` | Your own identifier for the visitor in your web chat | `visitor-42` |
| `facebook` | The user's page-scoped id | `1234567890123456` |

Write the address the same way every time. The same person written two ways (with and without a `+`, for example) is treated as two different users.

The first time you register a journey for an address, Journey Alerts creates a user and gives them a `userId`. Later journeys for the same address on the same channel belong to the same user. You will see the `userId` on every journey you read, and you need it for two operations: `userJourneys` and `updateUserOptOut`.

### Consent and messages

Registering a journey causes Journey Alerts to message that user on the channel. **Only register journeys for people who have agreed to receive them.**

- Registering does not itself send a message. The user's first message is the journey's next scheduled update. Tell them yourself that they are signed up.
- The user is messaged exactly as if they had registered the journey themselves on that channel. As well as updates about the journey, that includes Journey Alerts' own follow-ups: for example, after they arrive, an invitation to set up a regular journey. Let your users know to expect these.

## Journey and legs

A **journey** is what the user is travelling: from one place to another, at a particular time.

A journey is made of one or more **legs**. A leg is a single ride on one service between two stops, with no changes. A direct train is a journey of one leg. A train followed by a bus is a journey of two legs.

```mermaid
flowchart LR
    A([Coventry]) -- "leg 0: train, 09:27 to 09:48" --> B([Birmingham New Street])
    B -- "leg 1: train, 09:52 to 10:56" --> C([Shrewsbury])
```

Walking between stops is not a leg. Only rides on public transport are registered.

### Journey ids

Every leg has an id made of two parts joined by a `|`:

```
33333333-4444-4555-8666-777777777777|88888888-9999-4aaa-8bbb-222222222222
└──────────── journey ─────────────┘ └────────────── leg ───────────────┘
```

The first part is the same for every leg of a journey. The second part is different for each leg.

Wherever an operation takes a `journeyId`, give the id of any one of the journey's legs. Operations that change a journey (pausing notifications, deleting it) apply to all of its legs.

### One-off and regular journeys

| | One-off journey | Regular journey |
|---|---|---|
| What it is | One trip at one date and time | The same trip on chosen days of the week, such as a commute |
| Registered with | `createJourney` | `createRegularJourney` |
| Tied to | Particular services | An origin, a destination and a time of day |
| What the user gets | Updates before and during that trip | A check ahead of each day they travel |

## Region

Journey Alerts covers several regions, and more are added over time. A region is named by a short code, for example `GB` (Great Britain), `FR` (France) or `DE` (Germany). Ask us which regions are available to you.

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
| Hours and minutes in the region's local time | `09:06` | The time of day of a regular journey |

## Free-form fields

A few fields hold data whose shape is not fixed. `customData` is the one you will use most. In the GraphQL API these fields have the type `AWSJSON`, which means **a string that contains JSON**:

```json
{ "customData": "{\"bookingRef\":\"ABC123\"}" }
```

- When you send such a field, convert your object to a JSON string first.
- When you read one, parse the string to get the object back.

In events from the Events API the same fields are ordinary JSON objects, not strings.

## Your journeys

Once a journey is registered, it can be read, managed and followed only with the API keys of the person who registered it.

```mermaid
flowchart TB
    subgraph You [Keys issued to you]
        K1[Key 1]
        K2[Key 2]
    end
    subgraph Other [Keys issued to somebody else]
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
- Keys issued to someone else do not see your journeys, even in the same organisation and on the same channel. To your key their journeys do not exist, and the reverse.
- Journeys that were not registered through this API, for example by a user directly in your messaging channel, are not visible through it.

Next: [Finding a journey](03-finding-a-journey.md)
