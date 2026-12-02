# Events API

Delivers the events of your journeys to you, as they happen, over a WebSocket connection.

| | Test | Production |
|---|---|---|
| Endpoint | `wss://events.staging-client-api.journey-alerts.com/event/realtime` | `wss://events.client-api.journey-alerts.com/event/realtime` |
| Host, for authorization | `events.staging-client-api.journey-alerts.com` | `events.client-api.journey-alerts.com` |

Journeys are not monitored in the test environment, so no events are produced there. You can connect and subscribe in test, but nothing will arrive.

The connection follows the [AWS AppSync Events WebSocket protocol](https://docs.aws.amazon.com/appsync/latest/eventapi/event-api-websocket-protocol.html). Any WebSocket library can be used, as can a client library for AppSync Events that lets you supply your own authorization token.

For a step-by-step introduction with a complete client, see [Following a journey](../guides/05-following-a-journey.md#receiving-events).

## Channels

Events are published on channels. All of yours are beneath one channel, your **events channel**, which [`apiClient`](graphql-api.md#apiclient) returns as `eventsChannel`. Every key you hold has the same one.

| Channel | Receives |
|---------|----------|
| `{eventsChannel}/*` | The events of every journey registered with your API keys |
| `{eventsChannel}/{journey}` | The events of one journey. `{journey}` is the part of a leg's id before the `\|` |

For example, with the events channel `/journeys/0b0f8a52-6c1e-4f43-9a55-3d6f0c1f7a01`:

| Channel | Receives |
|---------|----------|
| `/journeys/0b0f8a52-6c1e-4f43-9a55-3d6f0c1f7a01/*` | All of your journeys' events |
| `/journeys/0b0f8a52-6c1e-4f43-9a55-3d6f0c1f7a01/11111111-2222-4333-8444-555555555555` | The events of the journey whose legs' ids begin `11111111-2222-4333-8444-555555555555` |

These two forms are the only channels a key may subscribe to. A subscription to any other channel, including your events channel on its own without `/*`, is refused.

## Connecting

```mermaid
sequenceDiagram
    participant Y as Your system
    participant E as Events API

    Y->>E: Open the WebSocket (subprotocols: the protocol's name, your authorization)
    Y->>E: connection_init
    alt The key is valid
        E-->>Y: connection_ack
    else The key is not valid
        E-->>Y: connection_error, then the connection closes
    end
    Y->>E: subscribe (id, channel, authorization)
    alt The channel is one of yours
        E-->>Y: subscribe_success
    else It is not
        E-->>Y: subscribe_error
    end
    loop While connected
        E-->>Y: data (an event)
        E-->>Y: ka (once a minute)
    end
    Y->>E: unsubscribe (id)
    E-->>Y: unsubscribe_success
```

Open a WebSocket to the endpoint with two subprotocols:

| Subprotocol | Value |
|-------------|-------|
| The protocol's name | `aws-appsync-event-ws` |
| Your authorization | `header-` followed by your authorization object, encoded as base64url |

The authorization object:

```json
{ "host": "events.staging-client-api.journey-alerts.com", "Authorization": "Bearer YOUR_API_KEY" }
```

| Member | Value |
|--------|-------|
| `host` | The Events API's host for the environment, from the table at the top of this page |
| `Authorization` | `Bearer ` followed by your API key |

Base64url is base64 with `-` in place of `+`, `_` in place of `/`, and no `=` padding.

A connection lasts at most 24 hours. It can carry several subscriptions.

## Messages

Every message, in both directions, is a JSON object with a `type`.

### Messages you send

| `type` | Other members | Purpose |
|--------|---------------|---------|
| `connection_init` | None | Starts the session. Send it once, as soon as the WebSocket is open |
| `subscribe` | `id`, `channel`, `authorization` | Subscribes to a channel |
| `unsubscribe` | `id` | Ends a subscription |

`subscribe` in full:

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

| Member | Description |
|--------|-------------|
| `id` | A name you choose for the subscription: up to 128 letters, digits, `-`, `_` and `+`. It must be different for each subscription on the connection. Messages about the subscription carry it back to you |
| `channel` | The channel to subscribe to. See [Channels](#channels) |
| `authorization` | The same authorization object as when connecting |

### Messages you receive

| `type` | Other members | Meaning |
|--------|---------------|---------|
| `connection_ack` | `connectionTimeoutMs` | The session has started. `connectionTimeoutMs` is how long to wait for a keep-alive before treating the connection as lost: 300000, five minutes |
| `connection_error` | `errors` | The session could not be started, for example because the key is not valid. The connection then closes |
| `ka` | None | A keep-alive. Sent once a minute |
| `subscribe_success` | `id` | The subscription has started |
| `subscribe_error` | `id`, `errors` | The subscription was refused |
| `data` | `id`, `event` | An event. `id` is the subscription's. `event` is **a string containing the event as JSON** |
| `unsubscribe_success` | `id` | The subscription has ended |
| `unsubscribe_error` | `id`, `errors` | The subscription could not be ended, for example because there is none with that `id` |
| `publish_error` | `id`, `errors` | Sent in answer to a `publish` message. Keys cannot publish |

Each entry in `errors` has an `errorType` and usually a `message`:

| `errorType` | Meaning |
|-------------|---------|
| `UnauthorizedException` | The key is not valid, or may not subscribe to that channel |
| `BadRequestException` | The message is not valid, for example a channel that is not written correctly |
| `DuplicatedOperationError` | There is already a subscription with that `id` on the connection |
| `UnknownOperationError` | There is no subscription with that `id` on the connection |

Wait for `subscribe_success` before sending `unsubscribe` for the same `id`.

A `data` message:

```json
{ "type": "data", "id": "1", "event": "{\"id\":\"9a8b7c6d-5e4f-4a3b-8c2d-1e0f9a8b7c6d\",\"source\":\"com.journey-alerts.nowandnext.trigger\",\"detail-type\":\"legdepart\",\"time\":\"2026-12-03T09:01:16Z\",\"detail\":{}}" }
```

(`detail` is shown empty here to keep the message short.)

## Events

Every event is a JSON object with the same five members:

| Member | Type | Description |
|--------|------|-------------|
| `id` | String | Unique to the event |
| `detail-type` | String | What happened. See [Event types](#event-types) |
| `source` | String | Which part of Journey Alerts produced the event. For information only |
| `time` | String | When the event was produced, as an ISO 8601 date and time in UTC |
| `detail` | Object | What the event is about. Its contents depend on the kind of event |

There are three kinds of event, which differ in what `detail` holds:

| Kind | `detail-type` | `detail` |
|------|---------------|----------|
| [About one leg](#events-about-one-leg) | Most of them | The leg's status |
| [About a whole journey](#events-about-a-whole-journey) | `journeycreate`, `journeyupdate` | The journey's id, and the status of each of its legs |
| [For regular journeys](#events-for-regular-journeys) | `journeyhealthcheck`, `journeyhealthcheck_update` | The regular journey, and the day being checked |

In events, free-form data (`customData`, and the three parts of `liveLegData.additionalData`) is given as JSON objects. In the GraphQL API the same data is given as strings containing JSON.

### Events about one leg

`detail` is the leg's status at the moment of the event. It has the fields of [`JourneyStatus`](graphql-types.md#journeystatus), and its `trigger` is the leg as it was registered, with the fields of [`Journey`](graphql-types.md#journey).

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

#### `_updatedDiff`

`_updatedDiff` is the leg's history: a list with one entry for each time its status changed, newest first.

| Member of an entry | Type | Description |
|--------------------|------|-------------|
| `eventType` | String | The `detail-type` of the event produced by the change |
| `timedEvent` | Boolean | `true` when the change happened at a set point in the journey, `false` when it was caused by live information changing |
| `_updated` | Number | When the change happened, in seconds since 1 January 1970 UTC |
| `_updatedDateTime` | String | The same moment, as an ISO 8601 date and time |
| `_createTriggerEvent` | Boolean | Whether the change was one that the user is told about |
| `_updatedDiff` | Object | The fields of the status that changed, with their new values |
| `_triggerReason`, `_triggerDecision` | String | Present on some entries: a sentence saying what was noticed, and what was decided about telling the user |

### Events about a whole journey

`detail` has the journey's id (the part of its legs' ids before the `|`), the user, and `journeyLegs`: the status of each leg, in the same form as above.

| Member of `detail` | Type | Description |
|--------------------|------|-------------|
| `journeyId` | String | The journey's id |
| `userId` | String | The user |
| `region` | String | The region's code |
| `trigger` | Object | The `platform` and `channelId` of the journey |
| `journeyLegs` | List | The status of each leg of the journey |
| `_updated` | Number | When the event was produced, in seconds since 1 January 1970 UTC |

```json
{
  "id": "5d0c7c0e-1a2b-4c3d-8e4f-a1b2c3d4e5f6",
  "source": "com.journey-alerts.nowandnext.trigger",
  "detail-type": "journeycreate",
  "time": "2026-12-03T08:21:05Z",
  "detail": {
    "journeyId": "11111111-2222-4333-8444-555555555555",
    "userId": "aaaaaaaa-bbbb-4ccc-8ddd-eeeeeeeeeeee",
    "region": "GB",
    "trigger": {
      "platform": "whatsapp",
      "channelId": "YOUR_CHANNEL_ID",
      "customData": {}
    },
    "journeyLegs": [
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
            "departAtTime": true,
            "scheduledDepartureDateTime": "2026-12-03T09:06:00+00:00",
            "time": "09:06"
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
        "_updated": 1796286065,
        "_createTriggerEvent": true,
        "_updatedDiff": [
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
    ],
    "_updated": 1796286065
  }
}
```

### Events for regular journeys

A regular journey is checked ahead of each day it is made.

| Member of `detail` | Type | In | Description |
|--------------------|------|----|-------------|
| `trigger` | Object | Both | The regular journey's leg, with the fields of [`Journey`](graphql-types.md#journey) |
| `regularityDateTime` | Number | Both | The occasion being checked: the day's departure time, in seconds since 1 January 1970 UTC |
| `journeyStatuses` | List of lists | `journeyhealthcheck_update` | The services that could be taken on that occasion. Each inner list is one way of making the journey, as the status of each of its legs |
| `triggerReasons` | List | `journeyhealthcheck_update` | What changed. Each entry has the `journeyId` and `tripId` affected, `eventType`, `_triggerReason`, `_triggerDecision`, `_updated` and `_updatedDateTime` |

A `journeyhealthcheck` event for the regular journey registered in [the guide](../guides/04-registering-a-journey.md#registering-a-regular-journey), produced ahead of its 08:05 departure on Monday 7 December 2026:

```json
{
  "id": "c1d2e3f4-a5b6-4c7d-8e9f-0a1b2c3d4e5f",
  "source": "com.journey-alerts.journeyhealthcheck.trigger",
  "detail-type": "journeyhealthcheck",
  "time": "2026-12-07T06:05:46Z",
  "detail": {
    "regularityDateTime": 1796630700,
    "trigger": {
      "userId": "aaaaaaaa-bbbb-4ccc-8ddd-eeeeeeeeeeee",
      "journeyId": "44444444-5555-4666-8777-888888888888|aaaaaaaa-1111-4222-8333-444444444444",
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
        "time": "08:05",
        "departAtTime": true,
        "monitoringWindow": 0,
        "scheduledDepartureDateTime": "2026-12-07T08:05:00+00:00"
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
      "dateCreated": 1796292000,
      "lastModified": 1796292000,
      "customData": {
        "apiKeyId": "AbCdEfGhIjKl",
        "apiOwnerId": "0b0f8a52-6c1e-4f43-9a55-3d6f0c1f7a01"
      },
      "regularity": [
        true,
        true,
        true,
        true,
        true,
        false,
        false
      ],
      "regularityDays": "mon_tue_wed_thu_fri_08",
      "regularityTime": "08:05",
      "outboundTime|journeyId": "08:05|44444444-5555-4666-8777-888888888888|aaaaaaaa-1111-4222-8333-444444444444"
    }
  }
}
```

## Event types

New event types are added over time. Ignore any you do not recognise.

### At set points in a journey

```mermaid
flowchart LR
    S[journeysummary<br/>2 hours before] --> D[journeydepart<br/>30 minutes before]
    D --> L[legdepart<br/>5 minutes before]
    L --> LD[legdeparted<br/>after leaving]
    LD --> U[legupdate<br/>every 30 minutes]
    U --> A[legarriving<br/>15 minutes before arriving]
    A --> AR[legarrive<br/>3 minutes before arriving]
    AR --> J[journeyarrive<br/>after arriving]
```

Each is about one leg. The times are approximate.

| `detail-type` | When |
|---------------|------|
| `journeysummary` | Two hours before the journey's first departure |
| `journeydepart` | Thirty minutes before the journey's first departure |
| `legdepart` | Five minutes before a leg's expected departure |
| `legdeparted` | A few minutes after a leg departed |
| `journeydeparted_5` | Five minutes after the journey's first leg departed |
| `legupdate` | Every thirty minutes while a leg is under way |
| `legarriving` | Fifteen minutes before a leg's expected arrival |
| `legarrive` | Three minutes before a leg's expected arrival |
| `journeyarrive` | Just after a leg arrived |
| `journeyarrived_2` | Two minutes after the journey's last leg arrived |
| `journeyarrived_10` | Ten minutes after the journey's last leg arrived |

A set point that has already passed when the journey is registered is skipped: a journey registered an hour before departure has no `journeysummary`.

### When live information changes

Each is about one leg, and carries its updated status.

| `detail-type` | When |
|---------------|------|
| `legdepart_realtime` | Before departure: a delay, a platform, or another change to a leg that is next |
| `legdepart_realtime_cancellation` | Before departure: the leg's service is cancelled |
| `legupdate_realtime` | A change to a leg that is under way |
| `legupdate_realtime_cancellation` | The service is cancelled part-way |
| `realtime_update` | Any other change in live information |

To find what changed, read the first entry of `_updatedDiff`.

### About a whole journey

| `detail-type` | When |
|---------------|------|
| `journeycreate` | A journey has been registered |
| `journeyupdate` | A journey's details or its notification settings changed |

### For regular journeys

| `detail-type` | When |
|---------------|------|
| `journeyhealthcheck` | Ahead of the journey's usual time on a day it is made, with how the journey is looking |
| `journeyhealthcheck_update` | Something significant changed after the check |

## Delivery

| | |
|---|---|
| **At least once** | An event can occasionally arrive twice. Keep the `id` of each event you have handled, and ignore repeats |
| **Only while subscribed** | Events produced while you are not subscribed are not sent later. After reconnecting, read [`journeyStatus`](graphql-api.md#journeystatus) to catch up |
| **Usually in order** | Events about a journey nearly always arrive in the order they were produced, but two produced close together can swap. `time`, and `_updated` in a status, say which is later |
| **Quickly** | An event normally arrives within a second or two of being produced |
| **Not while notifications are off** | A journey whose notifications are off or paused, or whose user has opted out, produces no events |

## Keeping the connection alive

- A `ka` message arrives once a minute. If none arrives within the time given in `connection_ack`, treat the connection as lost: close it, open a new one, and subscribe again. You can use a shorter time of your own, such as two and a half minutes.
- Some networks, among them VPNs, proxies and mobile connections, drop a quiet connection without telling either end. The missing keep-alive is then the only sign.
- A connection is closed after 24 hours. Reconnect in the same way.
- When reconnecting after a failure, wait a little longer each time.
