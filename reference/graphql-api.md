# GraphQL API

The GraphQL API registers, reads and manages journeys. This page describes its endpoint and every query and mutation, with the arguments, result, errors and an example of each. The types that the operations use are described in [GraphQL types](graphql-types.md).

**On this page**

- [Operations](#operations)
  - [The `journeyId` argument](#the-journeyid-argument)
  - [Notifications](#notifications)
  - [Errors common to every operation](#errors-common-to-every-operation)
- [Queries](#queries)
  - [apiClient](#apiclient)
  - [journey](#journey)
  - [userJourneys](#userjourneys)
  - [journeyStatus](#journeystatus)
  - [locations](#locations)
- [Mutations](#mutations)
  - [createJourney](#createjourney)
  - [createRegularJourney](#createregularjourney)
  - [updateRegularJourney](#updateregularjourney)
  - [updateJourneyNotification](#updatejourneynotification)
  - [deleteJourney](#deletejourney)
  - [updateUserOptOut](#updateuseroptout)
- [See also](#see-also)

| Property | Test environment | Production environment |
|----------|------------------|------------------------|
| Endpoint | `https://staging-client-api.journey-alerts.com/graphql` | `https://client-api.journey-alerts.com/graphql` |

Send each request as an HTTP `POST` to the endpoint, with the headers `Authorization: Bearer YOUR_API_KEY` and `Content-Type: application/json`, and a JSON body that holds `query` and `variables`. See [Conventions](README.md#conventions).

The endpoint also answers introspection queries, so any GraphQL tool that lets you set the `Authorization` header can read the schema from it.

## Operations

The GraphQL API has the following queries and mutations.

| Query | Description |
|-------|-------------|
| [`apiClient`](#apiclient) | The API key in use and what it may do |
| [`journey`](#journey) | One leg of a journey, by its leg id |
| [`userJourneys`](#userjourneys) | The legs of a user's active journeys, or of one of them |
| [`journeyStatus`](#journeystatus) | The live status of one leg, or of every leg of a journey |
| [`locations`](#locations) | Stops, looked up by code |

| Mutation | Description |
|----------|-------------|
| [`createJourney`](#createjourney) | Register a one-off journey |
| [`createRegularJourney`](#createregularjourney) | Register a regular journey |
| [`updateRegularJourney`](#updateregularjourney) | Change a regular journey's days and time |
| [`updateJourneyNotification`](#updatejourneynotification) | Switch a journey's notifications off, on, or off until a time |
| [`deleteJourney`](#deletejourney) | Stop monitoring a journey |
| [`updateUserOptOut`](#updateuseroptout) | Stop or restart all notifications for a user |

The GraphQL API has no subscriptions. Journey Alerts delivers events on the [Events API](events-api.md).

### The `journeyId` argument

Several operations take an argument named `journeyId`. It can hold either of two values, and each operation states which it takes:

| Value | What it is | Example |
|-------|------------|---------|
| **Leg id** | The whole id of one leg, as returned by `createJourney` and `createRegularJourney`: the journey id, a `\|`, and the leg's own part | `11111111-2222-4333-8444-555555555555\|66666666-7777-4888-8999-000000000000` |
| **Journey id** | The first part of a leg id, before the `\|`. Shared by every leg of the journey | `11111111-2222-4333-8444-555555555555` |

The following table lists which value each operation takes, and what the operation then applies to.

| Operation | Takes | Applies to |
|-----------|-------|------------|
| [`journey`](#journey) | A leg id | That leg |
| [`journeyStatus`](#journeystatus) | A leg id | That leg |
| [`journeyStatus`](#journeystatus) | A journey id, together with `userId` | Every leg of the journey |
| [`journeyStatus`](#journeystatus) | For a regular journey: its leg id, its journey id with `userId`, or an identifier from its events with `userId` | The services monitored for the regular journey. See [Status of a regular journey](#status-of-a-regular-journey) |
| [`userJourneys`](#userjourneys), optional `journeyId` | A journey id, or a leg id | Every leg of the journey |
| [`updateRegularJourney`](#updateregularjourney) | A leg id | That leg |
| [`updateJourneyNotification`](#updatejourneynotification) | The leg id of any leg of the journey | Every leg of the journey |
| [`deleteJourney`](#deletejourney) | The leg id of any leg of the journey | Every leg of the journey |

### Notifications

A journey's notifications are its events and, if you use Journey Alerts' messaging, the messages that Journey Alerts sends to its user. Messaging is optional. See [Events and messages](../guides/02-key-concepts.md#events-and-messages).

### Errors common to every operation

Every operation can fail with `RATE_LIMITED`, `UPSTREAM_UNAVAILABLE` or `INTERNAL`. The section for each operation lists only the errors particular to that operation. See [Errors and limits](errors-and-limits.md).

## Queries

### apiClient

```graphql
apiClient: ApiClient!
```

Describes the API key that the request was made with: its id, your client id, the channels it may register journeys on, and where your events are published.

**Arguments**: none.

**Returns**: [`ApiClient!`](graphql-types.md#apiclient)

**Example**

Request:

```graphql
query {
  apiClient {
    keyId
    clientId
    channels { platform channelId }
    eventsChannel
  }
}
```

Response:

```json
{
  "data": {
    "apiClient": {
      "keyId": "AbCdEfGhIjKl",
      "clientId": "1234",
      "channels": [
        {
          "platform": "whatsapp",
          "channelId": "YOUR_CHANNEL_ID"
        }
      ],
      "eventsChannel": "/journeys/0b0f8a52-6c1e-4f43-9a55-3d6f0c1f7a01"
    }
  }
}
```

### journey

```graphql
journey(journeyId: ID!): Journey
```

Returns one leg of a journey: the leg whose leg id is given.

**Arguments**

| Argument | Type | Description |
|----------|------|-------------|
| `journeyId` | `ID!` | The leg id of the leg to read: the whole value, with both parts, as returned when the journey was registered. A journey id on its own returns `null` |

**Returns**: [`Journey`](graphql-types.md#journey), or `null` when there is no such leg among the journeys registered with your API keys.

The query does not return the journey's other legs. To read every leg of the journey, use [`userJourneys`](#userjourneys) with the journey id.

**Example**

Request:

```graphql
query ($id: ID!) {
  journey(journeyId: $id) {
    userId
    journeyId
    platform
    channelId
    active
    optedOut
    notification
    muteUntil
    region
    travelMode
    legIndex
    isFinalLeg
    origin { name stopCode stopCodeType }
    destination { name stopCode stopCodeType }
    schedule { scheduledDepartureDateTime time }
    customData
  }
}
```

Variables:

```json
{ "id": "11111111-2222-4333-8444-555555555555|66666666-7777-4888-8999-000000000000" }
```

Response:

```json
{
  "data": {
    "journey": {
      "userId": "aaaaaaaa-bbbb-4ccc-8ddd-eeeeeeeeeeee",
      "journeyId": "11111111-2222-4333-8444-555555555555|66666666-7777-4888-8999-000000000000",
      "platform": "whatsapp",
      "channelId": "YOUR_CHANNEL_ID",
      "active": true,
      "optedOut": false,
      "notification": true,
      "muteUntil": null,
      "region": "GB",
      "travelMode": "RAIL",
      "legIndex": 0,
      "isFinalLeg": true,
      "origin": {
        "name": "Coventry",
        "stopCode": "rail:COVNTRY",
        "stopCodeType": "GTFS"
      },
      "destination": {
        "name": "Birmingham New Street",
        "stopCode": "rail:BHAMNWS",
        "stopCodeType": "GTFS"
      },
      "schedule": {
        "scheduledDepartureDateTime": "2026-12-03T09:06:00+00:00",
        "time": "09:06"
      },
      "customData": "{\"apiKeyId\":\"AbCdEfGhIjKl\",\"apiOwnerId\":\"0b0f8a52-6c1e-4f43-9a55-3d6f0c1f7a01\",\"bookingRef\":\"ABC123\",\"legId\":\"rO0ABXdxABhTQ0hFRFVMRURfVFJBTlNJVF9MRUdfVjMAI3JhaWw6VzMzOTQ1X1BfMjAyNi0wNS0xOF8yMDI2LTEyLTExAAoyMDI2LTEyLTAzAAAAAQAAAAMADHJhaWw6Q09WTlRSWQAMcmFpbDpCSEFNTldTAAA=\",\"legReference\":\"rail:W33945_P_2026-05-18_2026-12-11\",\"routeId\":\"rail:452230\",\"tripId\":\"rail:W33945_P_2026-05-18_2026-12-11\"}"
    }
  }
}
```

### userJourneys

```graphql
userJourneys(userId: ID!, platform: String, journeyId: ID): [Journey]!
```

Returns the active legs of the journeys registered for a user with your API keys, in no particular order.

**Arguments**

| Argument | Type | Description |
|----------|------|-------------|
| `userId` | `ID!` | The user's id, as found on any of their journeys |
| `platform` | `String` | Only return journeys on this platform |
| `journeyId` | `ID` | Only return the legs of this journey. Give the journey id (the part of a leg id before the `\|`). A whole leg id is accepted too, and also returns every leg of its journey |

**Returns**: [`[Journey]!`](graphql-types.md#journey). An empty list when the user has no active journeys registered with your API keys.

Legs of journeys that have been deleted are not returned.

**Example**

Request:

```graphql
query ($userId: ID!) {
  userJourneys(userId: $userId) {
    journeyId
    legIndex
    active
    notification
    origin { name stopCode stopCodeType }
    destination { name stopCode stopCodeType }
    schedule { scheduledDepartureDateTime }
  }
}
```

Variables:

```json
{ "userId": "aaaaaaaa-bbbb-4ccc-8ddd-eeeeeeeeeeee" }
```

Response:

```json
{
  "data": {
    "userJourneys": [
      {
        "journeyId": "22222222-3333-4444-8555-666666666666|77777777-8888-4999-8aaa-111111111111",
        "legIndex": 0,
        "active": true,
        "notification": true,
        "origin": {
          "name": "Coventry",
          "stopCode": "rail:COVNTRY",
          "stopCodeType": "GTFS"
        },
        "destination": {
          "name": "Birmingham International",
          "stopCode": "rail:BHAMINT",
          "stopCodeType": "GTFS"
        },
        "schedule": {
          "scheduledDepartureDateTime": "2026-12-03T09:06:00+00:00"
        }
      },
      {
        "journeyId": "11111111-2222-4333-8444-555555555555|66666666-7777-4888-8999-000000000000",
        "legIndex": 0,
        "active": true,
        "notification": true,
        "origin": {
          "name": "Coventry",
          "stopCode": "rail:COVNTRY",
          "stopCodeType": "GTFS"
        },
        "destination": {
          "name": "Birmingham New Street",
          "stopCode": "rail:BHAMNWS",
          "stopCodeType": "GTFS"
        },
        "schedule": {
          "scheduledDepartureDateTime": "2026-12-03T09:06:00+00:00"
        }
      }
    ]
  }
}
```

### journeyStatus

```graphql
journeyStatus(journeyId: ID!, userId: ID): [JourneyStatus]!
```

Returns the live status of one leg of a journey, or of every leg. For a regular journey, returns the live status of the services monitored for it.

**Arguments**

| Argument | Type | Description |
|----------|------|-------------|
| `journeyId` | `ID!` | A leg id, for the status of that leg: the whole value, with both parts, as returned when the journey was registered. Or a journey id (the part of a leg id before the `\|`), for the status of every leg of the journey. For a regular journey, also the `journeyId` of a status in its events, or the start of one: see [Status of a regular journey](#status-of-a-regular-journey) below |
| `userId` | `ID` | The user the journey is for. Required with a journey id, and with an identifier from a regular journey's events. Optional with a leg id, where, if given, it must be that leg's user |

**Returns**: [`[JourneyStatus]!`](graphql-types.md#journeystatus).

What the query returns depends on the arguments given:

| `journeyId` | `userId` | Returns |
|-------------|----------|---------|
| A leg id | Not given, or the leg's user | The status of that leg |
| A journey id | The journey's user | The status of every leg of the journey, in travelling order |
| A journey id | Not given | Nothing: the request is refused with `BAD_REQUEST` |
| A regular journey's leg id | Not given, or the journey's user | The status of every service monitored for the regular journey |
| A regular journey's journey id | The journey's user | The status of every service monitored for the regular journey |
| The `journeyId` of a status in a regular journey's events, or the start of one | The journey's user | The statuses whose `journeyId` begins with the value given |
| The `journeyId` of a status in a regular journey's events, or the start of one | Not given | Nothing: the request is refused with `BAD_REQUEST` |

A journey that has been removed with [`deleteJourney`](#deletejourney) can still be read with a leg id, but not with its journey id.

#### Status of a regular journey

A regular journey has no status of its own. Its status is that of the services Journey Alerts monitors for it on each day it is made: the statuses that its events carry in `monitoredJourneys` ([Events for regular journeys](events-api.md#events-for-regular-journeys)). `journeyStatus` returns the same statuses, as they now stand.

The `journeyId` of each of those statuses has four parts joined by `\|`: `jhc-` followed by the regular journey's journey id, the date as `YYYYMMDD`, a reference shared by the legs of one way of making the journey, and the service's id. Give the whole value for one status, or its start for several:

| `journeyId` given, with `userId` | Returns |
|----------------------------------|---------|
| `jhc-{journey id}` | Every monitored service of the regular journey. The same as giving the regular journey's own leg id or journey id |
| `jhc-{journey id}\|{date}` | The services monitored on that date |
| `jhc-{journey id}\|{date}\|{reference}` | One way of making the journey: the status of each of its legs |
| The whole `journeyId` of a status | That status |

- The statuses are returned as one list, not grouped. To group them into ways of making the journey, use the third part of each `journeyId`. Within a group, `trigger.legIndex` gives the order of the legs. The list is in no particular order otherwise.
- The statuses are kept for about a day after the services are chosen, so a journey made every day can have the statuses of the day before as well as today's. The second part of each `journeyId` is the date: ask for one date to receive only that day's.
- The answer is an empty list until the services for the day have been chosen, which happens when `journeyhealthcheck` is produced, and when no service was found. It is always an empty list in the test environment, where journeys are not monitored.
- In these statuses, `trigger.customData` holds the journey planner's details of the service. It is a string containing JSON, as everywhere in the GraphQL API, but not every value in it is a string.
- These identifiers are accepted by `journeyStatus` only. To read or manage the regular journey, use its leg id.

**Errors**

| `errorType` | When |
|-------------|------|
| `NOT_FOUND` | There is no such leg or journey among those registered with your API keys, or `userId` is not its user. For an identifier from a regular journey's events: the regular journey it names is not one of yours, or is not that user's |
| `BAD_REQUEST` | A journey id, or an identifier from a regular journey's events, was given without a `userId` |

**Example**: the status of one leg, by its leg id.

Request:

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

Variables:

```json
{ "id": "11111111-2222-4333-8444-555555555555|66666666-7777-4888-8999-000000000000" }
```

Response, showing the status of the leg a few minutes before it departs. The three parts of `liveLegData.additionalData`, `trigger.customData`, and the inner `_updatedDiff` of each entry in the history are strings that contain JSON.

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

**Example**: the status of every leg of a multi-leg journey, by its journey id and user.

Request:

```graphql
query ($journeyId: ID!, $userId: ID) {
  journeyStatus(journeyId: $journeyId, userId: $userId) {
    journeyId
    tripId
    originDepartureTime
    originDepartureVariation
    destinationArrivalTime
    destinationArrivalVariation
    trigger { legIndex isFinalLeg }
  }
}
```

Variables:

```json
{ "journeyId": "33333333-4444-4555-8666-777777777777", "userId": "aaaaaaaa-bbbb-4ccc-8ddd-eeeeeeeeeeee" }
```

Response:

```json
{
  "data": {
    "journeyStatus": [
      {
        "journeyId": "33333333-4444-4555-8666-777777777777|88888888-9999-4aaa-8bbb-222222222222",
        "tripId": "GB|rail:W34260_P_2026-05-18_2026-12-11",
        "originDepartureTime": "2026-12-03T09:27:00+00:00",
        "originDepartureVariation": 0.0,
        "destinationArrivalTime": "2026-12-03T09:48:00+00:00",
        "destinationArrivalVariation": 0.0,
        "trigger": {
          "legIndex": 0,
          "isFinalLeg": false
        }
      },
      {
        "journeyId": "33333333-4444-4555-8666-777777777777|99999999-aaaa-4bbb-8ccc-333333333333",
        "tripId": "GB|rail:C16990_P_2026-05-18_2026-12-11",
        "originDepartureTime": "2026-12-03T09:52:00+00:00",
        "originDepartureVariation": 0.0,
        "destinationArrivalTime": "2026-12-03T10:56:00+00:00",
        "destinationArrivalVariation": 0.0,
        "trigger": {
          "legIndex": 1,
          "isFinalLeg": true
        }
      }
    ]
  }
}
```

**Example**: the services monitored for a regular journey, by its leg id.

Request:

```graphql
query ($id: ID!) {
  journeyStatus(journeyId: $id) {
    journeyId
    originDepartureTime
    originEstimatedDepartureTime
    originDepartureVariation
    originCancelled
    trigger { legIndex travelMode }
  }
}
```

Variables:

```json
{ "id": "44444444-5555-4666-8777-888888888888|aaaaaaaa-1111-4222-8333-444444444444" }
```

Response, for the regular journey in [Events for regular journeys](events-api.md#events-for-regular-journeys), after the 08:06 has been cancelled at Coventry:

```json
{
  "data": {
    "journeyStatus": [
      {
        "journeyId": "jhc-44444444-5555-4666-8777-888888888888|20261207|bbbbbbbb-1111-4222-8333-444444444444|rail:W34105_P_2026-05-18_2026-12-11",
        "originDepartureTime": "2026-12-07T08:06:00.000Z",
        "originEstimatedDepartureTime": "2026-12-07T08:06:00.000Z",
        "originDepartureVariation": 0.0,
        "originCancelled": true,
        "trigger": {
          "legIndex": 0,
          "travelMode": "RAIL"
        }
      },
      {
        "journeyId": "jhc-44444444-5555-4666-8777-888888888888|20261207|bbbbbbbb-2222-4333-8444-555555555555|rail:Y80791-c_P_2026-11-28_2026-12-11",
        "originDepartureTime": "2026-12-07T08:12:00.000Z",
        "originEstimatedDepartureTime": "2026-12-07T08:12:00.000Z",
        "originDepartureVariation": 0.0,
        "originCancelled": false,
        "trigger": {
          "legIndex": 0,
          "travelMode": "RAIL"
        }
      },
      {
        "journeyId": "jhc-44444444-5555-4666-8777-888888888888|20261207|bbbbbbbb-3333-4444-8555-666666666666|rail:C01369_P_2026-05-18_2026-12-11",
        "originDepartureTime": "2026-12-07T08:26:00.000Z",
        "originEstimatedDepartureTime": "2026-12-07T08:26:00.000Z",
        "originDepartureVariation": 0.0,
        "originCancelled": false,
        "trigger": {
          "legIndex": 0,
          "travelMode": "RAIL"
        }
      }
    ]
  }
}
```

To read one of them again later, give its `journeyId` and the user:

```json
{
  "id": "jhc-44444444-5555-4666-8777-888888888888|20261207|bbbbbbbb-1111-4222-8333-444444444444|rail:W34105_P_2026-05-18_2026-12-11",
  "userId": "aaaaaaaa-bbbb-4ccc-8ddd-eeeeeeeeeeee"
}
```

### locations

```graphql
locations(input: LocationInput!): [TransportNode]
```

Looks up stops by code, to convert codes you already hold into the stop ids that the journey planner uses, or to get a stop's name and position.

**Arguments**

| Argument | Type | Description |
|----------|------|-------------|
| `input` | [`LocationInput!`](graphql-types.md#locationinput) | The codes to look up, and what kind of code they are |

**Returns**: [`[TransportNode]`](graphql-types.md#transportnode), one for each code that was found. Codes that are not found are left out.

`input.codes` must hold between 1 and 50 codes.

**Errors**

| `errorType` | When |
|-------------|------|
| `BAD_REQUEST` | `codes` is empty, holds more than 50 codes, or holds an empty string; or `codeType` is missing or empty; or `codeType`, `codeOnly`, `language` or `region` is empty or longer than 200 characters |

**Example**: look up two stops by their stop ids (`gtfsId`).

Request:

```graphql
query ($input: LocationInput!) {
  locations(input: $input) {
    code
    codeType
    name
    gtfsId
    vehicleMode
    locality
    latitude
    longitude
    geohash
    additionalCodes { codeType code }
  }
}
```

Variables:

```json
{ "input": { "codes": ["rail:COVNTRY", "rail:BHAMNWS"], "codeType": "GTFS", "region": "GB" } }
```

Response:

```json
{
  "data": {
    "locations": [
      {
        "code": "COV",
        "codeType": "GTFS",
        "name": "Coventry",
        "gtfsId": "rail:COVNTRY",
        "vehicleMode": "RAIL",
        "locality": null,
        "latitude": 52.40081,
        "longitude": -1.51346,
        "geohash": "gcqfje3bvffr",
        "additionalCodes": [
          {
            "codeType": "ATCO",
            "code": "9100COVNTRY"
          }
        ]
      },
      {
        "code": "BHM",
        "codeType": "GTFS",
        "name": "Birmingham New Street",
        "gtfsId": "rail:BHAMNWS",
        "vehicleMode": "RAIL",
        "locality": null,
        "latitude": 52.47782,
        "longitude": -1.90021,
        "geohash": "gcqdsc233yst",
        "additionalCodes": [
          {
            "codeType": "ATCO",
            "code": "9100BHAMNWS"
          }
        ]
      }
    ]
  }
}
```

## Mutations

### createJourney

```graphql
createJourney(
  platform: String!
  channelId: String!
  userChannelId: String!
  journey: JourneyServiceObjectInput!
): [ID]!
```

Registers a one-off journey for a user: Journey Alerts then monitors the journey, produces events about it and, if you use Journey Alerts' messaging, messages the user on the channel.

**Arguments**

| Argument | Type | Description |
|----------|------|-------------|
| `platform` | `String!` | The platform to register the journey on: `crm` for events only, or a messaging platform such as `whatsapp`. With `channelId`, it must be one of the pairs your key was given |
| `channelId` | `String!` | The channel on that platform |
| `userChannelId` | `String!` | Who the journey is for. On `crm`: your own identifier for the user. On a phone-based messaging platform: the phone number in international format, digits only |
| `journey` | [`JourneyServiceObjectInput!`](graphql-types.md#journeyserviceobjectinput) | The journey. `journey.service` must hold between 1 and 20 legs |

**Returns**: `[ID]!`. One leg id for each leg registered. Each is the journey id, a `|`, and the leg's own part, so the leg ids of one journey all begin the same way. They are not necessarily in travelling order: a leg's position is its `legIndex`. An empty list means that nothing was registered, because no user could be found or created for `userChannelId`.

Registration follows these rules:

- **A journey is registered even when no service is found for a leg.** Such a leg has a `tripId` of `null` in `journeyStatus` and is not followed. Check the journey after registering it ([Check that the right service is followed](../guides/04-registering-a-journey.md#check-that-the-right-service-is-followed)).
- **The same request sent twice registers two journeys.** There is no way to mark a request as a repeat.
- **A registered one-off journey cannot be changed.** To change it, remove it with [`deleteJourney`](#deletejourney) and register the new one.

**Errors**

| `errorType` | When |
|-------------|------|
| `FORBIDDEN` | Your key has not been given that `platform` and `channelId` |
| `BAD_REQUEST` | An argument is empty or longer than 200 characters; `journey.service` is empty or holds more than 20 legs; or a `customData` is not a JSON object whose values are all strings |

**Example**

Request:

```graphql
mutation ($platform: String!, $channelId: String!, $userChannelId: String!, $journey: JourneyServiceObjectInput!) {
  createJourney(platform: $platform, channelId: $channelId, userChannelId: $userChannelId, journey: $journey)
}
```

Variables:

```json
{
  "platform": "whatsapp",
  "channelId": "YOUR_CHANNEL_ID",
  "userChannelId": "447700900123",
  "journey": {
    "version": "2.1",
    "region": "GB",
    "customData": "{\"bookingRef\":\"ABC123\"}",
    "service": [
      {
        "mode": "RAIL",
        "originCode": "rail:COVNTRY",
        "originName": "Coventry",
        "originCodeType": "GTFS",
        "destinationCode": "rail:BHAMNWS",
        "destinationName": "Birmingham New Street",
        "destinationCodeType": "GTFS",
        "isdeparture": true,
        "isoutbound": true,
        "schedule": [
          {
            "time": "2026-12-03T09:06:00Z",
            "originCode": "rail:COVNTRY",
            "originCodeType": "GTFS",
            "destinationCode": "rail:BHAMNWS",
            "destinationCodeType": "GTFS",
            "customData": "{\"legId\":\"rO0ABXdxABhTQ0hFRFVMRURfVFJBTlNJVF9MRUdfVjMAI3JhaWw6VzMzOTQ1X1BfMjAyNi0wNS0xOF8yMDI2LTEyLTExAAoyMDI2LTEyLTAzAAAAAQAAAAMADHJhaWw6Q09WTlRSWQAMcmFpbDpCSEFNTldTAAA=\",\"tripId\":\"rail:W33945_P_2026-05-18_2026-12-11\",\"routeId\":\"rail:452230\",\"legReference\":\"rail:W33945_P_2026-05-18_2026-12-11\"}"
          }
        ]
      }
    ]
  }
}
```

Response:

```json
{
  "data": {
    "createJourney": [
      "11111111-2222-4333-8444-555555555555|66666666-7777-4888-8999-000000000000"
    ]
  }
}
```

### createRegularJourney

```graphql
createRegularJourney(
  platform: String!
  channelId: String!
  userChannelId: String!
  journey: RegularJourneyRequestInput!
): [ID]!
```

Registers a regular journey: a journey that the user makes at the same time on chosen days of the week.

**Arguments**

| Argument | Type | Description |
|----------|------|-------------|
| `platform` | `String!` | As for [`createJourney`](#createjourney) |
| `channelId` | `String!` | As for [`createJourney`](#createjourney) |
| `userChannelId` | `String!` | As for [`createJourney`](#createjourney) |
| `journey` | [`RegularJourneyRequestInput!`](graphql-types.md#regularjourneyrequestinput) | The regular journey |

**Returns**: `[ID]!`. One leg id for each leg registered. Each is the journey id, a `|`, and the leg's own part, so the leg ids of one journey all begin the same way. They are not necessarily in travelling order: a leg's position is its `legIndex`. An empty list means that nothing was registered, because no user could be found or created for `userChannelId`.

On each of the chosen days, ahead of the journey's time, Journey Alerts chooses the services the user could take and produces an event that lists them with their live status. If one of those services is then cancelled or delayed, it produces further events that carry the live status of all of them and say what changed. See [Events for regular journeys](events-api.md#events-for-regular-journeys). If the journey is on a messaging platform, Journey Alerts also messages the user.

**Errors**

| `errorType` | When |
|-------------|------|
| `FORBIDDEN` | Your key has not been given that `platform` and `channelId` |
| `BAD_REQUEST` | An argument is empty or longer than 200 characters |

Regular journeys are available in both environments.

**Example**

Request:

```graphql
mutation ($platform: String!, $channelId: String!, $userChannelId: String!, $journey: RegularJourneyRequestInput!) {
  createRegularJourney(platform: $platform, channelId: $channelId, userChannelId: $userChannelId, journey: $journey)
}
```

Variables:

```json
{
  "platform": "whatsapp",
  "channelId": "YOUR_CHANNEL_ID",
  "userChannelId": "447700900123",
  "journey": {
    "origin": {
      "name": "Coventry",
      "stopCode": "rail:COVNTRY",
      "stopCodeType": "GTFS"
    },
    "destination": {
      "name": "Birmingham New Street",
      "stopCode": "rail:BHAMNWS",
      "stopCodeType": "GTFS"
    },
    "region": "GB",
    "regularity": [
      true,
      true,
      true,
      true,
      true,
      false,
      false
    ],
    "startTime": 1796630700,
    "isReturn": false,
    "legs": [
      {
        "name": "Coventry",
        "destinationName": "Birmingham New Street",
        "stopCodeOrigin": "rail:COVNTRY",
        "stopCodeType": "GTFS",
        "stopCodeDestination": "rail:BHAMNWS",
        "stopCodeTypeDestination": "GTFS",
        "legIndex": 0,
        "isOutbound": true,
        "travelMode": "RAIL",
        "startTime": 1796630700
      }
    ],
    "outboundJourney": {
      "departAtTime": true,
      "time": "08:05",
      "date": 1796630700
    }
  }
}
```

Response:

```json
{
  "data": {
    "createRegularJourney": [
      "44444444-5555-4666-8777-888888888888|aaaaaaaa-1111-4222-8333-444444444444"
    ]
  }
}
```

### updateRegularJourney

```graphql
updateRegularJourney(
  journeyId: ID!
  regularity: [Boolean!]!
  startTime: AWSTimestamp!
): ID
```

Changes the days of the week and the time of day of one leg of a regular journey.

**Arguments**

| Argument | Type | Description |
|----------|------|-------------|
| `journeyId` | `ID!` | The leg id of the leg to change. For a multi-leg journey, call the operation once for each leg |
| `regularity` | `[Boolean!]!` | Seven values, one for each day of the week, Monday first. `true` for the days the journey is made |
| `startTime` | `AWSTimestamp!` | The next time the leg will depart, in seconds since 1 January 1970 UTC. Its time of day becomes the journey's time |

**Returns**: `ID`. The leg id that was given.

**Errors**

| `errorType` | When |
|-------------|------|
| `NOT_FOUND` | There is no such journey among those registered with your API keys |

**Example**

Request:

```graphql
mutation ($id: ID!, $regularity: [Boolean!]!, $startTime: AWSTimestamp!) {
  updateRegularJourney(journeyId: $id, regularity: $regularity, startTime: $startTime)
}
```

Variables:

```json
{
  "id": "44444444-5555-4666-8777-888888888888|aaaaaaaa-1111-4222-8333-444444444444",
  "regularity": [
    false,
    false,
    false,
    false,
    false,
    true,
    true
  ],
  "startTime": 1797070500
}
```

Response:

```json
{
  "data": {
    "updateRegularJourney": "44444444-5555-4666-8777-888888888888|aaaaaaaa-1111-4222-8333-444444444444"
  }
}
```

### updateJourneyNotification

```graphql
updateJourneyNotification(
  journeyId: ID!
  notification: Boolean!
  muteUntil: AWSTimestamp
): ID
```

Switches a journey's [notifications](#notifications) off or on, or off until a time, for every leg of the journey, whichever leg's id is given.

**Arguments**

| Argument | Type | Description |
|----------|------|-------------|
| `journeyId` | `ID!` | The leg id of any one leg of the journey |
| `notification` | `Boolean!` | `false` to stop notifications, `true` to restart them |
| `muteUntil` | `AWSTimestamp` | With `notification: false`: pause notifications until this time, in seconds since 1 January 1970 UTC, after which they restart by themselves. For regular journeys |

**Returns**: `ID`. The leg id that was given.

The effect depends on the arguments given:

| `notification` | `muteUntil` | Effect |
|----------------|-------------|--------|
| `false` | Not given | Notifications stop until they are switched on again |
| `false` | A time | Notifications pause until that time. The journey then reads back with `notification: true` and `muteUntil` set |
| `true` | Any | Notifications restart, and any `muteUntil` is cleared |

While notifications are off or paused, the journey is not followed: no events are produced, its status is not kept up to date and, if you use Journey Alerts' messaging, no messages are sent.

**Errors**

| `errorType` | When |
|-------------|------|
| `NOT_FOUND` | There is no such journey among those registered with your API keys |

**Example**

Request:

```graphql
mutation ($id: ID!, $notification: Boolean!) {
  updateJourneyNotification(journeyId: $id, notification: $notification)
}
```

Variables:

```json
{ "id": "11111111-2222-4333-8444-555555555555|66666666-7777-4888-8999-000000000000", "notification": false }
```

Response:

```json
{
  "data": {
    "updateJourneyNotification": "11111111-2222-4333-8444-555555555555|66666666-7777-4888-8999-000000000000"
  }
}
```

### deleteJourney

```graphql
deleteJourney(journeyId: ID!): [ID]!
```

Stops Journey Alerts monitoring a journey, and removes all of the journey's legs.

**Arguments**

| Argument | Type | Description |
|----------|------|-------------|
| `journeyId` | `ID!` | The leg id of any one leg of the journey |

**Returns**: `[ID]!`. The leg ids of the legs that were removed.

**Errors**

| `errorType` | When |
|-------------|------|
| `NOT_FOUND` | There is no such journey among those registered with your API keys |

**Example**

Request:

```graphql
mutation ($id: ID!) {
  deleteJourney(journeyId: $id)
}
```

Variables:

```json
{ "id": "11111111-2222-4333-8444-555555555555|66666666-7777-4888-8999-000000000000" }
```

Response:

```json
{
  "data": {
    "deleteJourney": [
      "11111111-2222-4333-8444-555555555555|66666666-7777-4888-8999-000000000000"
    ]
  }
}
```

### updateUserOptOut

```graphql
updateUserOptOut(userId: ID!, optOut: Boolean!): Boolean
```

Stops, or restarts, the [notifications](#notifications) of all of a user's active journeys: their events and, if you use Journey Alerts' messaging, their messages.

**Arguments**

| Argument | Type | Description |
|----------|------|-------------|
| `userId` | `ID!` | The user's id |
| `optOut` | `Boolean!` | `true` to stop all notifications for the user, `false` to restart them |

**Returns**: `Boolean`. `true` when the change was made.

**Errors**

| `errorType` | When |
|-------------|------|
| `NOT_FOUND` | The user has no active journeys, or has an active journey that was not registered with your API keys. Because this operation affects every journey the user has, all of them must be yours |

**Example**

Request:

```graphql
mutation ($userId: ID!, $optOut: Boolean!) {
  updateUserOptOut(userId: $userId, optOut: $optOut)
}
```

Variables:

```json
{ "userId": "aaaaaaaa-bbbb-4ccc-8ddd-eeeeeeeeeeee", "optOut": true }
```

Response:

```json
{
  "data": {
    "updateUserOptOut": true
  }
}
```

## See also

- [GraphQL types](graphql-types.md): every object, input object and scalar that these operations use
- [Events API](events-api.md): how Journey Alerts delivers the events of your journeys
- [Errors and limits](errors-and-limits.md): error codes, HTTP statuses, rate limits and size limits
- [API reference conventions](README.md#conventions): the request format, notation, identifiers, and dates and times used across the reference
- [Step 4: Register a journey](../guides/04-registering-a-journey.md): how to register one-off and regular journeys, step by step
- [Step 6: Manage journeys](../guides/06-managing-journeys.md): how to find, pause, change and remove registered journeys
