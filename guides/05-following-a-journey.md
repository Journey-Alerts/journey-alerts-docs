# Step 5: Follow a journey

After you register a journey, you can follow it in two ways: read its live status with the `journeyStatus` query, or receive its events over the Events API. This page explains both, and how to catch up on events produced while you were disconnected.

**On this page**

- [Choose how to follow a journey](#choose-how-to-follow-a-journey)
- [Read live status](#read-live-status)
  - [Read the status of one leg](#read-the-status-of-one-leg)
  - [Read the status of every leg of a journey](#read-the-status-of-every-leg-of-a-journey)
  - [Interpret a status](#interpret-a-status)
  - [Platforms, carriages and reasons](#platforms-carriages-and-reasons)
  - [Polling frequency](#polling-frequency)
- [Receive events](#receive-events)
  - [1. Find your events channel](#1-find-your-events-channel)
  - [2. Choose what to subscribe to](#2-choose-what-to-subscribe-to)
  - [3. Connect and subscribe](#3-connect-and-subscribe)
  - [A complete client](#a-complete-client)
  - [Event structure](#event-structure)
  - [The events of a journey](#the-events-of-a-journey)
  - [Catch up on missed events](#catch-up-on-missed-events)
  - [Delivery behaviour](#delivery-behaviour)
- [Next steps](#next-steps)

> [!NOTE]
> The examples on this page were recorded on 3 December 2026 and follow the 09:06 from Coventry to Birmingham New Street. Identifiers such as leg ids and `tripId` change with the timetable, so plan again for a departure that is still ahead before you send any of these requests. See [About the examples](README.md#about-the-examples).

## Choose how to follow a journey

Once a journey is registered, there are two ways to know how it is going:

| Method | How it works | Use it when |
|--------|--------------|-------------|
| [Read live status](#read-live-status) | You ask, with the `journeyStatus` query on the GraphQL API | You want the latest position at a moment of your choosing, for example when a user opens a page |
| [Receive events](#receive-events) | Journey Alerts tells you, over a WebSocket connection to the Events API. It can also send the same events to an HTTPS address of yours: see [Receive events by webhook](receiving-events-by-webhook.md) | You want to react as things happen |

Both carry the same information. Most integrations use both: events to know that something has changed, and status, which also records everything that has happened to the journey so far, to catch up after being disconnected.

Neither depends on Journey Alerts' messaging. Whether or not Journey Alerts messages the user, you can use the status and the events as you choose: to update your own app, to send your own messages, or both.

This page follows a one-off journey. A regular journey is followed in the same two ways, but what you follow is the services monitored for it each day: its two events carry their live status, and `journeyStatus` returns it. See [Events produced by a regular journey](04-registering-a-journey.md#events-produced-by-a-regular-journey).

> [!IMPORTANT]
> In the test environment, journeys are not monitored. You can read status there, but it does not change after registering, it has no history (`_updated`, `_createTriggerEvent` and `_updatedDiff` are `null`), and no events are produced. See [Environments](01-getting-access.md#environments).

## Read live status

The `journeyStatus` query returns the live status of a journey's legs. What you give it decides which legs you get ([Journey ids and leg ids](02-key-concepts.md#journey-ids-and-leg-ids)):

| Arguments | Result |
|-----------|--------|
| A **leg id** in `journeyId`: the whole value, with both parts, as returned when the journey was registered | The status of that one leg |
| A **journey id** in `journeyId` (the part of a leg id before the `\|`), and the user's id in `userId` | The status of every leg of the journey, in travelling order |

The `userId` is on every leg you read with the `journey` query ([Step 4](04-registering-a-journey.md#check-what-you-registered)). A journey id without a `userId` is refused, with the error `BAD_REQUEST`.

### Read the status of one leg

```graphql
query ($id: ID!) {
  journeyStatus(journeyId: $id) {
    journeyId
    userId
    active
    region
    tripId
    routeId
    legReference
    originKey
    origin { name stopCode stopCodeType }
    originDeparture
    originDepartureTime
    originEstimatedDepartureTime
    originDepartureVariation
    originDelayed
    originCancelled
    destinationKey
    destination { name stopCode stopCodeType }
    destinationArrival
    destinationArrivalTime
    destinationEstimatedArrivalTime
    destinationArrivalVariation
    destinationDelayed
    destinationCancelled
    realtimeDepartureDateTime
    realtimeArrivalDateTime
    liveLegData { additionalData { origin destination trip } }
    trigger { journeyId legIndex isFinalLeg platform channelId notification customData }
    _updated
    _createTriggerEvent
    _updatedDiff {
      eventType
      timedEvent
      _updated
      _updatedDateTime
      _createTriggerEvent
      _triggerReason
      _triggerDecision
      _updatedDiff
    }
  }
}
```

```json
{ "id": "11111111-2222-4333-8444-555555555555|66666666-7777-4888-8999-000000000000" }
```

The response is a list holding that leg's status. This is the status a few minutes before the leg leaves: the train is on time and its platforms have been announced.

```json
{
  "data": {
    "journeyStatus": [
      {
        "journeyId": "11111111-2222-4333-8444-555555555555|66666666-7777-4888-8999-000000000000",
        "userId": "aaaaaaaa-bbbb-4ccc-8ddd-eeeeeeeeeeee",
        "active": true,
        "region": "GB",
        "tripId": "GB|rail:W33945_P_2026-05-18_2026-12-11",
        "routeId": "GB|rail:452230",
        "legReference": "GB|rail:W33945_P_2026-05-18_2026-12-11",
        "originKey": "GB|GTFS|RAIL:COVNTRY",
        "origin": {
          "name": "Coventry",
          "stopCode": "rail:COVNTRY",
          "stopCodeType": "GTFS"
        },
        "originDeparture": 1796288760,
        "originDepartureTime": "2026-12-03T09:06:00+00:00",
        "originEstimatedDepartureTime": "2026-12-03T09:06:00+00:00",
        "originDepartureVariation": 0.0,
        "originDelayed": false,
        "originCancelled": false,
        "destinationKey": "GB|GTFS|RAIL:BHAMNWS",
        "destination": {
          "name": "Birmingham New Street",
          "stopCode": "rail:BHAMNWS",
          "stopCodeType": "GTFS"
        },
        "destinationArrival": 1796290020,
        "destinationArrivalTime": "2026-12-03T09:27:00+00:00",
        "destinationEstimatedArrivalTime": "2026-12-03T09:27:00+00:00",
        "destinationArrivalVariation": 0.0,
        "destinationDelayed": false,
        "destinationCancelled": false,
        "realtimeDepartureDateTime": 1796288760,
        "realtimeArrivalDateTime": 1796290020,
        "liveLegData": {
          "additionalData": {
            "origin": "{\"platform\":\"COVNTRY:3\"}",
            "destination": "{\"platform\":\"BHAMNWS:6\"}",
            "trip": "{}"
          }
        },
        "trigger": {
          "journeyId": "11111111-2222-4333-8444-555555555555|66666666-7777-4888-8999-000000000000",
          "legIndex": 0,
          "isFinalLeg": true,
          "platform": "whatsapp",
          "channelId": "YOUR_CHANNEL_ID",
          "notification": true,
          "customData": "{\"apiKeyId\":\"AbCdEfGhIjKl\",\"apiOwnerId\":\"0b0f8a52-6c1e-4f43-9a55-3d6f0c1f7a01\",\"bookingRef\":\"ABC123\",\"legId\":\"rO0ABXdxABhTQ0hFRFVMRURfVFJBTlNJVF9MRUdfVjMAI3JhaWw6VzMzOTQ1X1BfMjAyNi0wNS0xOF8yMDI2LTEyLTExAAoyMDI2LTEyLTAzAAAAAQAAAAMADHJhaWw6Q09WTlRSWQAMcmFpbDpCSEFNTldTAAA=\",\"legReference\":\"rail:W33945_P_2026-05-18_2026-12-11\",\"routeId\":\"rail:452230\",\"tripId\":\"rail:W33945_P_2026-05-18_2026-12-11\"}"
        },
        "_updated": 1796288473,
        "_createTriggerEvent": true,
        "_updatedDiff": [
          {
            "eventType": "legdepart",
            "timedEvent": true,
            "_updated": 1796288473,
            "_updatedDateTime": "2026-12-03T09:01:13+00:00",
            "_createTriggerEvent": true,
            "_triggerReason": null,
            "_triggerDecision": null,
            "_updatedDiff": "{\"realtimeDepartureDateTime\":1796288760,\"originDelayed\":false,\"realtimeArrivalDateTime\":1796290020,\"destinationEstimatedArrivalTime\":\"2026-12-03T09:27:00+00:00\",\"destinationDelayed\":false,\"originCancelled\":false,\"destinationArrivalVariation\":0,\"destinationCancelled\":false,\"liveLegData\":{\"additionalData\":{\"origin\":{\"platform\":\"COVNTRY:3\"},\"destination\":{\"platform\":\"BHAMNWS:6\"},\"trip\":{}}},\"originEstimatedDepartureTime\":\"2026-12-03T09:06:00+00:00\",\"originDepartureVariation\":0}"
          },
          {
            "eventType": "journeydepart",
            "timedEvent": true,
            "_updated": 1796286972,
            "_updatedDateTime": "2026-12-03T08:36:12+00:00",
            "_createTriggerEvent": true,
            "_triggerReason": null,
            "_triggerDecision": null,
            "_updatedDiff": "{\"destinationEstimatedArrivalTime\":\"2026-12-03T09:27:00+00:00\",\"liveLegData\":{\"additionalData\":{\"origin\":{\"platform\":\"COVNTRY:3\"},\"destination\":{\"platform\":\"BHAMNWS:6\"},\"trip\":{}}},\"originDepartureVariation\":0,\"destinationArrivalVariation\":0,\"originDelayed\":false,\"originEstimatedDepartureTime\":\"2026-12-03T09:06:00+00:00\",\"destinationCancelled\":false,\"realtimeArrivalDateTime\":1796290020,\"destinationDelayed\":false,\"originCancelled\":false,\"realtimeDepartureDateTime\":1796288760}"
          },
          {
            "eventType": "journeycreate",
            "timedEvent": true,
            "_updated": 1796286065,
            "_updatedDateTime": null,
            "_createTriggerEvent": true,
            "_triggerReason": null,
            "_triggerDecision": null,
            "_updatedDiff": "{}"
          }
        ]
      }
    ]
  }
}
```

### Read the status of every leg of a journey

To read every leg of a multi-leg journey in one request, give the journey id and the `userId`. The fields you can request are the same. This reads the multi-leg journey registered in [Step 4](04-registering-a-journey.md#register-a-multi-leg-journey), whose leg ids both begin `33333333-4444-4555-8666-777777777777`:

```graphql
query ($journeyId: ID!, $userId: ID) {
  journeyStatus(journeyId: $journeyId, userId: $userId) {
    journeyId
    tripId
    originKey
    originDepartureTime
    originEstimatedDepartureTime
    originDepartureVariation
    originCancelled
    destinationKey
    destinationArrivalTime
    destinationEstimatedArrivalTime
    destinationArrivalVariation
    destinationCancelled
    trigger { legIndex isFinalLeg }
  }
}
```

```json
{ "journeyId": "33333333-4444-4555-8666-777777777777", "userId": "aaaaaaaa-bbbb-4ccc-8ddd-eeeeeeeeeeee" }
```

```json
{
  "data": {
    "journeyStatus": [
      {
        "journeyId": "33333333-4444-4555-8666-777777777777|88888888-9999-4aaa-8bbb-222222222222",
        "tripId": "GB|rail:W34260_P_2026-05-18_2026-12-11",
        "originKey": "GB|GTFS|RAIL:COVNTRY",
        "originDepartureTime": "2026-12-03T09:27:00+00:00",
        "originEstimatedDepartureTime": "2026-12-03T09:27:00+00:00",
        "originDepartureVariation": 0.0,
        "originCancelled": false,
        "destinationKey": "GB|GTFS|RAIL:BHAMNWS",
        "destinationArrivalTime": "2026-12-03T09:48:00+00:00",
        "destinationEstimatedArrivalTime": "2026-12-03T09:48:00+00:00",
        "destinationArrivalVariation": 0.0,
        "destinationCancelled": false,
        "trigger": {
          "legIndex": 0,
          "isFinalLeg": false
        }
      },
      {
        "journeyId": "33333333-4444-4555-8666-777777777777|99999999-aaaa-4bbb-8ccc-333333333333",
        "tripId": "GB|rail:C16990_P_2026-05-18_2026-12-11",
        "originKey": "GB|GTFS|RAIL:BHAMNWS",
        "originDepartureTime": "2026-12-03T09:52:00+00:00",
        "originEstimatedDepartureTime": "2026-12-03T09:52:00+00:00",
        "originDepartureVariation": 0.0,
        "originCancelled": false,
        "destinationKey": "GB|GTFS|RAIL:SHRWBY",
        "destinationArrivalTime": "2026-12-03T10:56:00+00:00",
        "destinationEstimatedArrivalTime": "2026-12-03T10:56:00+00:00",
        "destinationArrivalVariation": 0.0,
        "destinationCancelled": false,
        "trigger": {
          "legIndex": 1,
          "isFinalLeg": true
        }
      }
    ]
  }
}
```

The statuses are in travelling order. A journey that has been removed cannot be read this way: use a leg id.

### Interpret a status

| To find out | Look at |
|-------------|---------|
| Which leg the status is for | `journeyId`, the leg id |
| Which service is being followed | `tripId`. If it is `null`, no service was found for the leg and it cannot be followed |
| When the leg is scheduled to leave and arrive | `originDepartureTime`, `destinationArrivalTime` |
| When it is now expected to leave and arrive | `originEstimatedDepartureTime`, `destinationEstimatedArrivalTime` |
| How late it is | `originDepartureVariation`, `destinationArrivalVariation`: minutes late, or negative for early |
| Whether it is delayed by an unknown amount | `originDelayed`, `destinationDelayed`: `true` when the departure, or the arrival, has been reported as delayed without saying by how long. A delay of known length shows in the variation instead, and these stay `false` |
| Whether it is cancelled | `originCancelled`, `destinationCancelled` |
| The platform, the number of carriages, and the reasons for a delay or cancellation | `liveLegData.additionalData`. See [Platforms, carriages and reasons](#platforms-carriages-and-reasons) |
| The leg as you registered it, with its position in the journey (`legIndex`) and your own `customData` | `trigger` |
| When the status last changed | `_updated`, in seconds since 1 January 1970 UTC |
| Everything that has happened to the leg so far | `_updatedDiff`. See [Catch up on missed events](#catch-up-on-missed-events) |

This is the status of the same leg at 08:50 on a morning when the train is running twelve minutes late, and a reason has been given:

```json
{
  "data": {
    "journeyStatus": [
      {
        "journeyId": "11111111-2222-4333-8444-555555555555|66666666-7777-4888-8999-000000000000",
        "userId": "aaaaaaaa-bbbb-4ccc-8ddd-eeeeeeeeeeee",
        "active": true,
        "region": "GB",
        "tripId": "GB|rail:W33945_P_2026-05-18_2026-12-11",
        "routeId": "GB|rail:452230",
        "legReference": "GB|rail:W33945_P_2026-05-18_2026-12-11",
        "originKey": "GB|GTFS|RAIL:COVNTRY",
        "origin": {
          "name": "Coventry",
          "stopCode": "rail:COVNTRY",
          "stopCodeType": "GTFS"
        },
        "originDeparture": 1796288760,
        "originDepartureTime": "2026-12-03T09:06:00+00:00",
        "originEstimatedDepartureTime": "2026-12-03T09:18:00+00:00",
        "originDepartureVariation": 12.0,
        "originDelayed": false,
        "originCancelled": false,
        "destinationKey": "GB|GTFS|RAIL:BHAMNWS",
        "destination": {
          "name": "Birmingham New Street",
          "stopCode": "rail:BHAMNWS",
          "stopCodeType": "GTFS"
        },
        "destinationArrival": 1796290020,
        "destinationArrivalTime": "2026-12-03T09:27:00+00:00",
        "destinationEstimatedArrivalTime": "2026-12-03T09:39:00+00:00",
        "destinationArrivalVariation": 12.0,
        "destinationDelayed": false,
        "destinationCancelled": false,
        "realtimeDepartureDateTime": 1796289480,
        "realtimeArrivalDateTime": 1796290740,
        "liveLegData": {
          "additionalData": {
            "origin": "{\"platform\":\"COVNTRY:3\"}",
            "destination": "{\"platform\":\"BHAMNWS:6\"}",
            "trip": "{\"delay_reason\":\"{\\\"version\\\":\\\"1.0\\\",\\\"source\\\":\\\"DARWIN\\\",\\\"summary\\\":\\\"This service has been delayed by a fault with the signalling system\\\"}\"}"
          }
        },
        "trigger": {
          "journeyId": "11111111-2222-4333-8444-555555555555|66666666-7777-4888-8999-000000000000",
          "legIndex": 0,
          "isFinalLeg": true,
          "platform": "whatsapp",
          "channelId": "YOUR_CHANNEL_ID",
          "notification": true,
          "customData": "{\"apiKeyId\":\"AbCdEfGhIjKl\",\"apiOwnerId\":\"0b0f8a52-6c1e-4f43-9a55-3d6f0c1f7a01\",\"bookingRef\":\"ABC123\",\"legId\":\"rO0ABXdxABhTQ0hFRFVMRURfVFJBTlNJVF9MRUdfVjMAI3JhaWw6VzMzOTQ1X1BfMjAyNi0wNS0xOF8yMDI2LTEyLTExAAoyMDI2LTEyLTAzAAAAAQAAAAMADHJhaWw6Q09WTlRSWQAMcmFpbDpCSEFNTldTAAA=\",\"legReference\":\"rail:W33945_P_2026-05-18_2026-12-11\",\"routeId\":\"rail:452230\",\"tripId\":\"rail:W33945_P_2026-05-18_2026-12-11\"}"
        },
        "_updated": 1796287705,
        "_createTriggerEvent": true,
        "_updatedDiff": [
          {
            "eventType": "legdepart_realtime",
            "timedEvent": false,
            "_updated": 1796287705,
            "_updatedDateTime": "2026-12-03T08:48:25+00:00",
            "_createTriggerEvent": true,
            "_triggerReason": "Disruption reason published",
            "_triggerDecision": "Triggered — first reason received for this disruption",
            "_updatedDiff": "{\"liveLegData\":{\"additionalData\":{\"trip\":{\"delay_reason\":\"{\\\"version\\\":\\\"1.0\\\",\\\"source\\\":\\\"DARWIN\\\",\\\"summary\\\":\\\"This service has been delayed by a fault with the signalling system\\\"}\"}}}}"
          },
          {
            "eventType": "legdepart_realtime",
            "timedEvent": false,
            "_updated": 1796287700,
            "_updatedDateTime": "2026-12-03T08:48:20+00:00",
            "_createTriggerEvent": true,
            "_triggerReason": "Train running 12 min late",
            "_triggerDecision": "Triggered — first departure delay reported",
            "_updatedDiff": "{\"originDepartureVariation\":12,\"originEstimatedDepartureTime\":\"2026-12-03T09:18:00+00:00\",\"realtimeDepartureDateTime\":1796289480,\"destinationArrivalVariation\":12,\"destinationEstimatedArrivalTime\":\"2026-12-03T09:39:00+00:00\",\"realtimeArrivalDateTime\":1796290740}"
          },
          {
            "eventType": "journeydepart",
            "timedEvent": true,
            "_updated": 1796286972,
            "_updatedDateTime": "2026-12-03T08:36:12+00:00",
            "_createTriggerEvent": true,
            "_triggerReason": null,
            "_triggerDecision": null,
            "_updatedDiff": "{\"destinationEstimatedArrivalTime\":\"2026-12-03T09:27:00+00:00\",\"liveLegData\":{\"additionalData\":{\"origin\":{\"platform\":\"COVNTRY:3\"},\"destination\":{\"platform\":\"BHAMNWS:6\"},\"trip\":{}}},\"originDepartureVariation\":0,\"destinationArrivalVariation\":0,\"originDelayed\":false,\"originEstimatedDepartureTime\":\"2026-12-03T09:06:00+00:00\",\"destinationCancelled\":false,\"realtimeArrivalDateTime\":1796290020,\"destinationDelayed\":false,\"originCancelled\":false,\"realtimeDepartureDateTime\":1796288760}"
          },
          {
            "eventType": "journeycreate",
            "timedEvent": true,
            "_updated": 1796286065,
            "_updatedDateTime": null,
            "_createTriggerEvent": true,
            "_triggerReason": null,
            "_triggerDecision": null,
            "_updatedDiff": "{}"
          }
        ]
      }
    ]
  }
}
```

Note that `originDelayed` is `false`: the delay is of known length, so it is in `originDepartureVariation`.

### Platforms, carriages and reasons

`liveLegData.additionalData` holds the live information that is not in the status's own fields. It has three parts:

| Part | Holds what is known about |
|------|---------------------------|
| `origin` | The stop where the leg starts |
| `destination` | The stop where the leg ends |
| `trip` | The service as a whole, and the other stops it calls at |

In the GraphQL API each part is a string containing a JSON object, so parse it. In an event each part is the object itself. The names in the object say what kind of information it is. These are the ones you are most likely to meet:

| Name | Value | Meaning |
|------|-------|---------|
| `platform` | `{stop}:{platform}`, for example `COVNTRY:3` | The platform the service uses at that stop |
| `carriages` | `{stop}:{number}`, for example `COVNTRY:8` | How many carriages the service has at that stop |
| `departure_delayed`, `arrival_delayed` | `{stop}:true` or `{stop}:false` | Whether the departure from, or arrival at, that stop is delayed by an unknown amount. The status's `originDelayed` and `destinationDelayed` are set from these |
| `cancellation` | `{stop}` | The service's call at that stop is cancelled. The status's `originCancelled` and `destinationCancelled` are set from these |
| `cancellation_cleared` | `{stop}` | A call that had been cancelled is running after all |
| `delay_reason`, `cancel_reason` | A string containing JSON, with the reason in its `summary` | Why the service is delayed, or cancelled |

`{stop}` is the stop's id without the part up to its first colon: `COVNTRY` for `rail:COVNTRY`.

In the status above, parsing `trip` gives an object whose `delay_reason` is itself a string containing JSON. Parsing that gives:

```json
{
  "version": "1.0",
  "source": "DARWIN",
  "summary": "This service has been delayed by a fault with the signalling system"
}
```

These are the same kinds of information, under the same names, as the journey planner's alerts ([Read the alerts](../journey-planner/live-information.md#read-the-alerts)). Every kind, and every member of a reason, is defined in [Live alerts](../reference/alerts.md). In France, a reason can also announce that a disruption has ended: check for [`SiriProgress`](../reference/alerts.md#reasons-that-have-ended) before you show one. What appears depends on the region and the operator, and new names are added over time. Ignore any you do not recognise.

All the fields of a status are described in [`JourneyStatus`](../reference/graphql-types.md#journeystatus).

### Polling frequency

Status changes when live information changes, and at set points before and during the journey. Requesting the status of the same journey more than once a minute gains nothing. To know the moment something changes, use events instead.

## Receive events

Journey Alerts produces an event whenever something significant happens to a journey: at set points before, during and after it, and whenever its live information changes. Each event carries the live status at that moment. The Events API delivers the events of your journeys to you over a WebSocket connection.

```mermaid
sequenceDiagram
    participant Y as Your system
    participant G as GraphQL API
    participant E as Events API

    Y->>G: apiClient { eventsChannel }
    G-->>Y: /journeys/0b0f8a52-…
    Y->>E: Open a WebSocket, with your key
    Y->>E: connection_init
    E-->>Y: connection_ack
    Y->>E: subscribe to /journeys/0b0f8a52-…/*
    E-->>Y: subscribe_success
    loop While connected
        E-->>Y: data (an event)
        E-->>Y: ka (keep-alive, once a minute)
    end
```

### 1. Find your events channel

Events are published on channels. All of yours are beneath one channel, which `apiClient` returns:

```graphql
{ apiClient { eventsChannel } }
```

```json
{
  "data": {
    "apiClient": {
      "eventsChannel": "/journeys/0b0f8a52-6c1e-4f43-9a55-3d6f0c1f7a01"
    }
  }
}
```

Every key you hold has the same events channel.

### 2. Choose what to subscribe to

| Channel | Events received |
|---------|-----------------|
| `{eventsChannel}/*` | The events of every journey registered with your API keys |
| `{eventsChannel}/{journey id}` | One journey's events, for all of its legs. `{journey id}` is the first part of any of its leg ids: the part before the `\|` |

The journey registered in [Step 4](04-registering-a-journey.md) has the leg id `11111111-2222-4333-8444-555555555555|66666666-7777-4888-8999-000000000000`. Its journey id is `11111111-2222-4333-8444-555555555555`, so the second form for it is `/journeys/0b0f8a52-6c1e-4f43-9a55-3d6f0c1f7a01/11111111-2222-4333-8444-555555555555`.

These are the only channels a key can subscribe to.

### 3. Connect and subscribe

The connection is a WebSocket that follows the [AWS AppSync Events protocol](https://docs.aws.amazon.com/appsync/latest/eventapi/event-api-websocket-protocol.html). Any WebSocket library can be used. The steps are:

1. **Open the WebSocket** at the Events API's address, asking for two subprotocols: `aws-appsync-event-ws`, and `header-` followed by your authorization.

   Your authorization is this JSON, encoded as base64url (the base64 alphabet with `-` and `_` in place of `+` and `/`, and no `=` padding):

   ```json
   { "host": "events.staging-client-api.journey-alerts.com", "Authorization": "Bearer YOUR_API_KEY" }
   ```

2. **Send** `{"type":"connection_init"}` and wait for `{"type":"connection_ack"}`.

3. **Subscribe**, giving the same authorization again. `id` is a name you choose for the subscription. It must be different for each subscription on the connection.

   ```json
   {
     "type": "subscribe",
     "id": "1",
     "channel": "/journeys/0b0f8a52-6c1e-4f43-9a55-3d6f0c1f7a01/*",
     "authorization": {
       "host": "events.staging-client-api.journey-alerts.com",
       "Authorization": "Bearer YOUR_API_KEY"
     }
   }
   ```

   The answer is `{"type":"subscribe_success","id":"1"}`, or `subscribe_error` if the subscription is refused.

4. **Receive events.** Each arrives as a `data` message. Its `event` member is a string containing the event as JSON, so parse it:

   ```json
   { "type": "data", "id": "1", "event": "{\"id\":\"9a8b7c6d-5e4f-4a3b-8c2d-1e0f9a8b7c6d\",\"source\":\"com.journey-alerts.nowandnext.trigger\",\"detail-type\":\"legdepart\",\"time\":\"2026-12-03T09:01:16Z\",\"detail\":{}}" }
   ```

   Here `detail` is shown empty to keep the message short. A complete event is shown in [Event structure](#event-structure).

5. **Watch the keep-alives.** `{"type":"ka"}` arrives once a minute. If none has arrived for a few minutes, the connection has been lost: open a new one and subscribe again.

Every message type is described in the [Events API reference](../reference/events-api.md).

> [!TIP]
> To watch events arrive before you build anything, run the [ticket desk demo](../examples/ticket-desk/README.md). It keeps this connection open for you, and shows each event, and each message of the connection, exactly as it is delivered.

### A complete client

[`examples/events.mjs`](../examples/events.mjs) is a Node.js client that performs all of the steps above. It needs Node.js 22 or later, and nothing else to be installed. Run it with `API_KEY=YOUR_API_KEY node examples/events.mjs`.

It reconnects when the connection closes or the keep-alives stop, waiting longer after each failure, and ignores an event it has already received.

<!-- embed: examples/events.mjs -->
```javascript
// Receives the events of every journey registered with your API keys.
//
//   API_KEY=YOUR_API_KEY node events.mjs
//
// Needs Node.js 22 or later. Uses the test environment unless ENVIRONMENT=production.

const production = process.env.ENVIRONMENT === "production";
const GRAPHQL = production ? "https://client-api.journey-alerts.com/graphql" : "https://staging-client-api.journey-alerts.com/graphql";
const EVENTS_HOST = production ? "events.client-api.journey-alerts.com" : "events.staging-client-api.journey-alerts.com";

const authorization = { host: EVENTS_HOST, Authorization: `Bearer ${process.env.API_KEY}` };
const seen = new Set();          // ids of the events already handled
let retryAfterSeconds = 1;

// 1. Ask the GraphQL API where your events are published.
const response = await fetch(GRAPHQL, {
  method: "POST",
  headers: { "Content-Type": "application/json", Authorization: authorization.Authorization },
  body: JSON.stringify({ query: "{ apiClient { eventsChannel } }" }),
});
if (response.status !== 200) throw new Error(`The API key was not accepted (HTTP ${response.status}).`);
const { eventsChannel } = (await response.json()).data.apiClient;

function connect() {
  // 2. Open the WebSocket. The key travels in a subprotocol, encoded as base64url.
  const header = Buffer.from(JSON.stringify(authorization)).toString("base64url");
  const socket = new WebSocket(`wss://${EVENTS_HOST}/event/realtime`, ["aws-appsync-event-ws", `header-${header}`]);
  let watchdog;

  // Reconnect if nothing at all has arrived for two and a half minutes.
  const heard = () => {
    clearTimeout(watchdog);
    watchdog = setTimeout(() => socket.close(), 150_000);
  };

  socket.onopen = () => socket.send(JSON.stringify({ type: "connection_init" }));

  socket.onmessage = ({ data }) => {
    heard();
    const message = JSON.parse(data);
    switch (message.type) {
      case "connection_ack":
        // 3. Subscribe to every journey registered with your API keys.
        socket.send(JSON.stringify({ type: "subscribe", id: "all-journeys", channel: `${eventsChannel}/*`, authorization }));
        break;
      case "subscribe_success":
        retryAfterSeconds = 1;
        console.log(`Subscribed to ${eventsChannel}/*`);
        break;
      case "data":
        // 4. An event. It arrives as a string containing JSON.
        handle(JSON.parse(message.event));
        break;
      case "ka":
        break;                   // a keep-alive: nothing to do
      case "connection_error":
      case "subscribe_error":
        console.error("Refused:", JSON.stringify(message.errors));
        // A refused key or channel is refused again: stop instead of reconnecting.
        if (message.errors?.some((error) => error.errorType === "UnauthorizedException")) process.exit(1);
        break;
    }
  };

  socket.onclose = () => {
    clearTimeout(watchdog);
    console.log(`Connection closed. Reconnecting in ${retryAfterSeconds} second(s).`);
    setTimeout(connect, retryAfterSeconds * 1000);
    retryAfterSeconds = Math.min(retryAfterSeconds * 2, 60);
  };
}

function handle(event) {
  if (seen.has(event.id)) return;      // an event can arrive twice
  seen.add(event.id);

  const type = event["detail-type"];
  const detail = event.detail;

  if (detail.journeyLegs) {
    // About a whole journey: journeycreate, journeyupdate.
    console.log(`${event.time}  ${type}  journey ${detail.journeyId} (${detail.journeyLegs.length} leg(s))`);
  } else if (detail.regularityDateTime) {
    // A regular journey's events: journeyhealthcheck, journeyhealthcheck_update.
    // monitoredJourneys lists the services monitored that day. Each inner list is one
    // way of making the journey: the status of each of its legs, in travelling order.
    console.log(`${event.time}  ${type}  regular journey ${detail.trigger.journeyId}`);
    for (const legs of detail.monitoredJourneys ?? []) {
      const first = legs[0];
      let state = "on time";
      if (legs.some((leg) => leg.originCancelled || leg.destinationCancelled)) state = "CANCELLED";
      else if (first.originDepartureVariation > 0) state = `${first.originDepartureVariation} minute(s) late`;
      console.log(`    ${first.originDepartureTime.slice(11, 16)} UTC  ${first.origin.name} to ${legs.at(-1).destination.name}, ${legs.length} leg(s): ${state}`);
    }
    // An update says what changed, one entry for each change.
    for (const reason of detail.monitoredTriggerReasons ?? []) console.log(`    changed: ${reason._triggerReason}`);
  } else {
    // About one leg: detail is the leg's status.
    let state = "on time";
    if (detail.originCancelled || detail.destinationCancelled) state = "CANCELLED";
    else if (detail.originDepartureVariation > 0) state = `${detail.originDepartureVariation} minute(s) late`;
    console.log(`${event.time}  ${type}  leg ${detail.journeyId}  ${detail.origin.name} to ${detail.destination.name}: ${state}`);
  }
}

connect();
```

### Event structure

Every event has the same five members:

| Member | Meaning |
|--------|---------|
| `id` | Unique to the event. Use it to ignore an event you have already received |
| `detail-type` | What happened, for example `legdepart` |
| `source` | Which part of Journey Alerts produced the event. For information only |
| `time` | When the event was produced |
| `detail` | What the event is about |

For an event about one leg, `detail` is that leg's status at that moment, with the same fields as `journeyStatus` returns. Its `journeyId` is the leg id, and its `trigger` is the leg as it was registered. This is the event produced five minutes before the 09:06 was due to leave:

```json
{
  "id": "9a8b7c6d-5e4f-4a3b-8c2d-1e0f9a8b7c6d",
  "source": "com.journey-alerts.nowandnext.trigger",
  "detail-type": "legdepart",
  "time": "2026-12-03T09:01:16Z",
  "detail": {
    "journeyId": "11111111-2222-4333-8444-555555555555|66666666-7777-4888-8999-000000000000",
    "userId": "aaaaaaaa-bbbb-4ccc-8ddd-eeeeeeeeeeee",
    "active": true,
    "region": "GB",
    "tripId": "GB|rail:W33945_P_2026-05-18_2026-12-11",
    "routeId": "GB|rail:452230",
    "legReference": "GB|rail:W33945_P_2026-05-18_2026-12-11",
    "originKey": "GB|GTFS|RAIL:COVNTRY",
    "origin": {
      "name": "Coventry",
      "stopCode": "rail:COVNTRY",
      "stopCodeType": "GTFS",
      "countryCode": "GB"
    },
    "originDeparture": 1796288760,
    "originDepartureTime": "2026-12-03T09:06:00+00:00",
    "originEstimatedDepartureTime": "2026-12-03T09:06:00+00:00",
    "originDepartureVariation": 0,
    "originDelayed": false,
    "originCancelled": false,
    "destinationKey": "GB|GTFS|RAIL:BHAMNWS",
    "destination": {
      "name": "Birmingham New Street",
      "stopCode": "rail:BHAMNWS",
      "stopCodeType": "GTFS",
      "countryCode": "GB"
    },
    "destinationArrival": 1796290020,
    "destinationArrivalTime": "2026-12-03T09:27:00+00:00",
    "destinationEstimatedArrivalTime": "2026-12-03T09:27:00+00:00",
    "destinationArrivalVariation": 0,
    "destinationDelayed": false,
    "destinationCancelled": false,
    "realtimeDepartureDate": "2026-12-03T09",
    "realtimeDepartureDateTime": 1796288760,
    "realtimeArrivalDate": "2026-12-03T09",
    "realtimeArrivalDateTime": 1796290020,
    "liveLegData": {
      "additionalData": {
        "origin": {
          "platform": "COVNTRY:3"
        },
        "destination": {
          "platform": "BHAMNWS:6"
        },
        "trip": {}
      }
    },
    "trigger": {
      "userId": "aaaaaaaa-bbbb-4ccc-8ddd-eeeeeeeeeeee",
      "journeyId": "11111111-2222-4333-8444-555555555555|66666666-7777-4888-8999-000000000000",
      "platform": "whatsapp",
      "channelId": "YOUR_CHANNEL_ID",
      "active": true,
      "optedOut": false,
      "notification": true,
      "isReturn": false,
      "isOutbound": true,
      "region": "GB",
      "originKey": "GB|GTFS|RAIL:COVNTRY",
      "destinationKey": "GB|GTFS|RAIL:BHAMNWS",
      "schedule": {
        "scheduledDepartureDateTime": "2026-12-03T09:06:00+00:00",
        "time": "09:06",
        "departAtTime": true
      },
      "origin": {
        "name": "Coventry",
        "stopCode": "rail:COVNTRY",
        "stopCodeType": "GTFS",
        "countryCode": "GB"
      },
      "destination": {
        "name": "Birmingham New Street",
        "stopCode": "rail:BHAMNWS",
        "stopCodeType": "GTFS",
        "countryCode": "GB"
      },
      "travelMode": "RAIL",
      "legIndex": 0,
      "isFinalLeg": true,
      "finalLeg": true,
      "dateCreated": 1796286064,
      "lastModified": 1796286064,
      "customData": {
        "apiKeyId": "AbCdEfGhIjKl",
        "apiOwnerId": "0b0f8a52-6c1e-4f43-9a55-3d6f0c1f7a01",
        "bookingRef": "ABC123",
        "legId": "rO0ABXdxABhTQ0hFRFVMRURfVFJBTlNJVF9MRUdfVjMAI3JhaWw6VzMzOTQ1X1BfMjAyNi0wNS0xOF8yMDI2LTEyLTExAAoyMDI2LTEyLTAzAAAAAQAAAAMADHJhaWw6Q09WTlRSWQAMcmFpbDpCSEFNTldTAAA=",
        "legReference": "rail:W33945_P_2026-05-18_2026-12-11",
        "routeId": "rail:452230",
        "tripId": "rail:W33945_P_2026-05-18_2026-12-11"
      },
      "scheduledDepartureDateTime": 1796288760,
      "scheduledDepartureDate": "2026-12-03T09",
      "outboundTime|journeyId": "09:06|11111111-2222-4333-8444-555555555555|66666666-7777-4888-8999-000000000000",
      "_expiry": 1804064760
    },
    "_updated": 1796288473,
    "_createTriggerEvent": true,
    "_updatedDiff": [
      {
        "eventType": "legdepart",
        "timedEvent": true,
        "_updated": 1796288473,
        "_updatedDateTime": "2026-12-03T09:01:13+00:00",
        "_createTriggerEvent": true,
        "_updatedDiff": {
          "realtimeDepartureDateTime": 1796288760,
          "originDelayed": false,
          "realtimeArrivalDateTime": 1796290020,
          "destinationEstimatedArrivalTime": "2026-12-03T09:27:00+00:00",
          "destinationDelayed": false,
          "originCancelled": false,
          "destinationArrivalVariation": 0,
          "destinationCancelled": false,
          "liveLegData": {
            "additionalData": {
              "origin": {
                "platform": "COVNTRY:3"
              },
              "destination": {
                "platform": "BHAMNWS:6"
              },
              "trip": {}
            }
          },
          "originEstimatedDepartureTime": "2026-12-03T09:06:00+00:00",
          "originDepartureVariation": 0
        }
      },
      {
        "eventType": "journeydepart",
        "timedEvent": true,
        "_updated": 1796286972,
        "_updatedDateTime": "2026-12-03T08:36:12+00:00",
        "_createTriggerEvent": true,
        "_updatedDiff": {
          "destinationEstimatedArrivalTime": "2026-12-03T09:27:00+00:00",
          "liveLegData": {
            "additionalData": {
              "origin": {
                "platform": "COVNTRY:3"
              },
              "destination": {
                "platform": "BHAMNWS:6"
              },
              "trip": {}
            }
          },
          "originDepartureVariation": 0,
          "destinationArrivalVariation": 0,
          "originDelayed": false,
          "originEstimatedDepartureTime": "2026-12-03T09:06:00+00:00",
          "destinationCancelled": false,
          "realtimeArrivalDateTime": 1796290020,
          "destinationDelayed": false,
          "originCancelled": false,
          "realtimeDepartureDateTime": 1796288760
        }
      },
      {
        "eventType": "journeycreate",
        "timedEvent": true,
        "_updated": 1796286065,
        "_createTriggerEvent": true,
        "_updatedDiff": {}
      }
    ],
    "_expiry": 1804064760
  }
}
```

Compared with `journeyStatus` on the GraphQL API, the free-form parts (`customData` and the three parts of `liveLegData.additionalData`) are JSON objects here, not strings.

`_updatedDiff` is the leg's history, newest first: one entry for each time its status changed, with what changed. It is how you catch up on events you missed. See [Catch up on missed events](#catch-up-on-missed-events).

### The events of a journey

These are the events of the journey above, from registering it to after it arrived. The train was on time.

```mermaid
flowchart LR
    A[08:21<br/>journeycreate<br/><i>registered</i>] --> B[08:36<br/>journeydepart<br/><i>30 minutes<br/>before leaving</i>]
    B --> C[09:01<br/>legdepart<br/><i>5 minutes<br/>before leaving</i>]
    C --> D[09:09<br/>legdeparted<br/><i>has left</i>]
    D --> E[09:11<br/>journeydeparted_5]
    E --> F[09:12<br/>legarriving<br/><i>15 minutes<br/>before arriving</i>]
    F --> G[09:24<br/>legarrive<br/><i>3 minutes<br/>before arriving</i>]
    G --> H[09:28<br/>journeyarrive<br/><i>has arrived</i>]
    H --> I[09:29<br/>journeyarrived_2]
    I --> J[09:37<br/>journeyarrived_10]
```

When live information changes there are further events between these, such as `legdepart_realtime` for a delay before departure. Every event type is listed in the [Events API reference](../reference/events-api.md#event-types).

A regular journey produces none of these. On each day it is made it produces `journeyhealthcheck`, and `journeyhealthcheck_update` when one of that day's services is cancelled or delayed ([Events produced by a regular journey](04-registering-a-journey.md#events-produced-by-a-regular-journey)). They arrive on the same subscription, and the client above prints the services they carry.

### Catch up on missed events

Events are delivered only while you are subscribed. An event produced while you are disconnected is not sent to you later. No information is lost, however, because **every leg's status keeps its own history**, in `_updatedDiff`: a list with one entry for every change to the leg, newest first. Each event about the leg has an entry there, so you can replay the ones you missed.

`_updatedDiff` is a list, both in an event and in the answer to `journeyStatus`. The one difference is each entry's own inner `_updatedDiff`, which holds the fields that changed: in an event it is a JSON object, and in the GraphQL API it is a string containing that object as JSON, so parse it. This is the history of the late-running status in [Interpret a status](#interpret-a-status), with each inner `_updatedDiff` parsed:

```json
[
  {
    "eventType": "legdepart_realtime",
    "timedEvent": false,
    "_updated": 1796287705,
    "_updatedDateTime": "2026-12-03T08:48:25+00:00",
    "_createTriggerEvent": true,
    "_triggerReason": "Disruption reason published",
    "_triggerDecision": "Triggered — first reason received for this disruption",
    "_updatedDiff": {
      "liveLegData": {
        "additionalData": {
          "trip": {
            "delay_reason": "{\"version\":\"1.0\",\"source\":\"DARWIN\",\"summary\":\"This service has been delayed by a fault with the signalling system\"}"
          }
        }
      }
    }
  },
  {
    "eventType": "legdepart_realtime",
    "timedEvent": false,
    "_updated": 1796287700,
    "_updatedDateTime": "2026-12-03T08:48:20+00:00",
    "_createTriggerEvent": true,
    "_triggerReason": "Train running 12 min late",
    "_triggerDecision": "Triggered — first departure delay reported",
    "_updatedDiff": {
      "originDepartureVariation": 12,
      "originEstimatedDepartureTime": "2026-12-03T09:18:00+00:00",
      "realtimeDepartureDateTime": 1796289480,
      "destinationArrivalVariation": 12,
      "destinationEstimatedArrivalTime": "2026-12-03T09:39:00+00:00",
      "realtimeArrivalDateTime": 1796290740
    }
  },
  {
    "eventType": "journeydepart",
    "timedEvent": true,
    "_updated": 1796286972,
    "_updatedDateTime": "2026-12-03T08:36:12+00:00",
    "_createTriggerEvent": true,
    "_updatedDiff": {
      "destinationEstimatedArrivalTime": "2026-12-03T09:27:00+00:00",
      "liveLegData": {
        "additionalData": {
          "origin": {
            "platform": "COVNTRY:3"
          },
          "destination": {
            "platform": "BHAMNWS:6"
          },
          "trip": {}
        }
      },
      "originDepartureVariation": 0,
      "destinationArrivalVariation": 0,
      "originDelayed": false,
      "originEstimatedDepartureTime": "2026-12-03T09:06:00+00:00",
      "destinationCancelled": false,
      "realtimeArrivalDateTime": 1796290020,
      "destinationDelayed": false,
      "originCancelled": false,
      "realtimeDepartureDateTime": 1796288760
    }
  },
  {
    "eventType": "journeycreate",
    "timedEvent": true,
    "_updated": 1796286065,
    "_createTriggerEvent": true,
    "_updatedDiff": {}
  }
]
```

Reading from the bottom, the oldest first: the journey was registered at 08:21, the `journeydepart` event followed at 08:36 with the train on time, at 08:48 the train was reported twelve minutes late, and five seconds later a reason was published.

| Member of an entry | Meaning |
|--------------------|---------|
| `eventType` | The event's type: the `detail-type` of the event that was produced |
| `_createTriggerEvent` | `true` when the change produced an event. `false` when the change was recorded without one, for example a small change to a delay soon after the last event |
| `_updated`, `_updatedDateTime` | When the change happened, in seconds since 1 January 1970 UTC and as a date and time. The event's own `detail._updated` has the same value |
| `timedEvent` | `true` for a set point in the journey, such as `legdepart`. `false` for a change in live information |
| `_updatedDiff` | The fields of the status that changed, with their new values: only those, so it is different for each entry. For a set point in the journey, the main fields as they stood at that moment |
| `_triggerReason`, `_triggerDecision` | On changes in live information: a sentence saying what was noticed, and a sentence saying why it did or did not produce an event |

To catch up after a gap:

1. Read `journeyStatus` for each journey you are following, asking for `_updatedDiff` and its members. With the journey id and the `userId`, one request returns every leg.
2. From each leg's `_updatedDiff`, keep the entries where `_createTriggerEvent` is `true` and `_updated` is later than the last event you handled for that leg.
3. Handle them oldest first, as you would have handled the events. `eventType` says which event it was, and the inner `_updatedDiff`, once parsed, says what changed. The status itself gives the leg's current values.

Bear in mind two points:

- An entry is not a copy of the event. It records what changed, not the whole status at that moment.
- An entry has no event `id`. To avoid handling the same thing twice, compare `eventType` and `_updated` with the `detail-type` and `detail._updated` of the events you have already handled.

### Delivery behaviour

Allow for the following when you receive events:

- **An event can arrive twice.** Keep the `id` of each event you have handled and ignore repeats.
- **Events are not sent again.** Those produced while you are not connected are not delivered later. They are not lost: each leg's status records them in `_updatedDiff`. After reconnecting, read `journeyStatus` and replay what you missed, as described in [Catch up on missed events](#catch-up-on-missed-events).
- **Events can arrive out of order.** It is rare, but two produced close together can swap. `time`, and `_updated` in a status, say which is later.
- **Connections end.** A connection lasts at most 24 hours, and some networks (VPNs, proxies, mobile connections) drop a quiet connection without telling either end. Reconnect when the connection closes, and when the keep-alives stop.
- **Not every event produces a message.** If you use Journey Alerts' messaging, the user is messaged about some events and not about others, so do not use events to count messages. If you do not use it, no event produces a message.
- **Not every change produces an event.** Small changes, such as a delay moving by a minute, are recorded in the status without an event. `_createTriggerEvent` says which: it is `true` when the latest change produced an event.
- **A regular journey's events are not kept as history.** If you miss one, read the services monitored for the journey with `journeyStatus`, which returns them as they now stand. See [Status of a regular journey](../reference/graphql-api.md#status-of-a-regular-journey).
- **A cancellation is the last news of a leg.** Once a leg is cancelled, no further events follow for it or for the legs after it, and its status is no longer brought up to date. See [Build notifications from events: Best practices](building-notifications.md#best-practices).
- **A journey registered well ahead is not moved to a retimed service.** If the timetable changes after you register, check the service again before travel. See [A journey registered well ahead](04-registering-a-journey.md#a-journey-registered-well-ahead).
- **New event types and fields are added.** Ignore any you do not recognise.

## Next steps

- [Step 6: Manage journeys](06-managing-journeys.md): list, pause, change and remove the journeys you registered.
- [Build notifications from events](building-notifications.md): decide which events to pass on to your users, and how to word them.
- [Events API reference](../reference/events-api.md): every message type, event type and field of the Events API.
