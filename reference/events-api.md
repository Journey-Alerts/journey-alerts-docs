# Events API

The Events API delivers the events of your journeys to you as they happen, over a WebSocket connection. Each event carries the live status of the journey at that moment. This page describes the channels, the connection, the messages, the format and types of events, and how events are delivered.

**On this page**

- [Channels](#channels)
- [Open a connection](#open-a-connection)
- [Messages](#messages)
  - [Messages you send](#messages-you-send)
  - [Messages you receive](#messages-you-receive)
- [Events](#events)
  - [Events about one leg](#events-about-one-leg)
  - [Events about a whole journey](#events-about-a-whole-journey)
  - [Events for regular journeys](#events-for-regular-journeys)
- [Event types](#event-types)
  - [Set-point event types](#set-point-event-types)
  - [Live information event types](#live-information-event-types)
  - [Whole-journey event types](#whole-journey-event-types)
  - [Regular journey event types](#regular-journey-event-types)
- [Delivery](#delivery)
- [Keep the connection alive](#keep-the-connection-alive)
- [See also](#see-also)

| Property | Test environment | Production environment |
|---|---|---|
| Endpoint | `wss://events.staging-client-api.journey-alerts.com/event/realtime` | `wss://events.client-api.journey-alerts.com/event/realtime` |
| Host, for authorization | `events.staging-client-api.journey-alerts.com` | `events.client-api.journey-alerts.com` |

Events are produced for every monitored journey, whether or not you use Journey Alerts' messaging.

> [!IMPORTANT]
> Journeys are not monitored in the test environment, so no events are produced there. You can connect and subscribe in the test environment, but no events arrive.

The connection follows the [AWS AppSync Events WebSocket protocol](https://docs.aws.amazon.com/appsync/latest/eventapi/event-api-websocket-protocol.html). You can use any WebSocket library, or a client library for AppSync Events that lets you supply your own authorization token.

For a step-by-step introduction with a complete client, see [Step 5: Follow a journey](../guides/05-following-a-journey.md#receive-events).

## Channels

Events are published on channels. All of your channels are beneath one channel, your **events channel**, which [`apiClient`](graphql-api.md#apiclient) returns as `eventsChannel`. Every API key you hold has the same events channel.

| Channel | Receives |
|---------|----------|
| `{eventsChannel}/*` | The events of every journey registered with your API keys |
| `{eventsChannel}/{journey id}` | The events of one journey, for all of its legs. `{journey id}` is the first part of any of its leg ids: the part before the `\|` |

For example, with the events channel `/journeys/0b0f8a52-6c1e-4f43-9a55-3d6f0c1f7a01`:

| Channel | Receives |
|---------|----------|
| `/journeys/0b0f8a52-6c1e-4f43-9a55-3d6f0c1f7a01/*` | All of your journeys' events |
| `/journeys/0b0f8a52-6c1e-4f43-9a55-3d6f0c1f7a01/11111111-2222-4333-8444-555555555555` | The events of the journey whose journey id is `11111111-2222-4333-8444-555555555555`: for example the one whose only leg has the leg id `11111111-2222-4333-8444-555555555555\|66666666-7777-4888-8999-000000000000` |

These two forms are the only channels an API key may subscribe to. A subscription to any other channel, including your events channel on its own without `/*`, is refused.

## Open a connection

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
| `connection_ack` | `connectionTimeoutMs` | The session has started. `connectionTimeoutMs` is how long to wait for a keep-alive before treating the connection as lost: 300000 milliseconds, which is five minutes |
| `connection_error` | `errors` | The session could not be started, for example because the API key is not valid. The connection then closes |
| `ka` | None | A keep-alive. Sent once a minute |
| `subscribe_success` | `id` | The subscription has started |
| `subscribe_error` | `id`, `errors` | The subscription was refused |
| `data` | `id`, `event` | An event. `id` is the subscription's. `event` is **a string containing the event as JSON** |
| `unsubscribe_success` | `id` | The subscription has ended |
| `unsubscribe_error` | `id`, `errors` | The subscription could not be ended, for example because there is none with that `id` |
| `publish_error` | `id`, `errors` | Sent in response to a `publish` message. API keys cannot publish |

Each entry in `errors` has an `errorType` and usually a `message`:

| `errorType` | Meaning |
|-------------|---------|
| `UnauthorizedException` | The API key is not valid, or may not subscribe to that channel |
| `BadRequestException` | The message is not valid, for example a channel that is not written correctly |
| `DuplicatedOperationError` | There is already a subscription with that `id` on the connection |
| `UnknownOperationError` | There is no subscription with that `id` on the connection |

Wait for `subscribe_success` before sending `unsubscribe` for the same `id`.

A `data` message:

```json
{ "type": "data", "id": "1", "event": "{\"id\":\"9a8b7c6d-5e4f-4a3b-8c2d-1e0f9a8b7c6d\",\"source\":\"com.journey-alerts.nowandnext.trigger\",\"detail-type\":\"legdepart\",\"time\":\"2026-12-03T09:01:16Z\",\"detail\":{}}" }
```

In this example, `detail` is shown empty to keep the message short.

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
| [About one leg](#events-about-one-leg) | Most event types | The leg's status |
| [About a whole journey](#events-about-a-whole-journey) | `journeycreate`, `journeyupdate` | The journey id, and the status of each of the journey's legs |
| [For regular journeys](#events-for-regular-journeys) | `journeyhealthcheck`, `journeyhealthcheck_update` | The regular journey, the date and time of that day's journey and, in an update, the live status of the services around that time |

In events, free-form data (`customData`, and the three parts of `liveLegData.additionalData`) is given as JSON objects. In the GraphQL API the same data is given as strings containing JSON.

### Events about one leg

`detail` is the leg's status at the moment of the event. It has the fields of [`JourneyStatus`](graphql-types.md#journeystatus). Its `journeyId` is the leg id: the journey id, a `|`, and the leg's own part. Its `trigger` is the leg as it was registered, with the fields of [`Journey`](graphql-types.md#journey).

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

`_updatedDiff` is the leg's history: a list with one entry for each time its status changed, newest first. Every event about the leg has an entry, so the history can be used to replay events that were missed. See [Catch up on missed events](../guides/05-following-a-journey.md#catch-up-on-missed-events).

| Member of an entry | Type | Description |
|--------------------|------|-------------|
| `eventType` | String | The event's type: the `detail-type` of the event the change produced, or would have produced |
| `timedEvent` | Boolean | `true` when the change happened at a set point in the journey, `false` when it was caused by live information changing |
| `_updated` | Number | When the change happened, in seconds since 1 January 1970 UTC. The event's `detail._updated` has the same value |
| `_updatedDateTime` | String | The same moment, as an ISO 8601 date and time. Not on every entry |
| `_createTriggerEvent` | Boolean | `true` when the change produced an event. `false` when it was recorded without one: for example a small change to a delay soon after the last event, or a set point that had already had its event |
| `_updatedDiff` | Object | The fields of the status that changed, with their new values. For a set point in the journey, the main fields of the status as they stood at that moment |
| `_triggerReason` | String | A sentence saying what was noticed. On changes in live information |
| `_triggerDecision` | String | A sentence saying why the change did, or did not, produce an event. On changes in live information |

An entry for a change in live information, from a leg whose train became twelve minutes late:

```json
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
}
```

In the GraphQL API, [`JourneyStatus._updatedDiff`](graphql-types.md#journeystatus) is the same list, with the type [`JourneyStatusChange`](graphql-types.md#journeystatuschange). There the inner `_updatedDiff` of each entry is a string containing JSON.

### Events about a whole journey

`detail` has the journey id (the first part of its leg ids, before the `|`), the user, and `journeyLegs`: the status of each leg, in the same form as above.

| Member of `detail` | Type | Description |
|--------------------|------|-------------|
| `journeyId` | String | The journey id. Unlike in an event about one leg, this is not a whole leg id: it has no `\|` and no second part |
| `userId` | String | The user |
| `region` | String | The region's code |
| `trigger` | Object | The `platform` and `channelId` of the journey |
| `journeyLegs` | List | The status of each leg of the journey. Each has its own leg id in `journeyId` |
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

A regular journey produces two types of event on each day it is made. Both are about the journey as a whole, not about one registered leg.

| `detail-type` | When | What `detail` adds |
|---------------|------|--------------------|
| `journeyhealthcheck` | Once, ahead of the journey's time. How far ahead depends on the region: typically between half an hour and two hours | Nothing more. The event tells you that the journey is approaching |
| `journeyhealthcheck_update` | After that and before the journey's time, each time something significant changes for a service the user could take: a cancellation, a delay, a reason | `journeyStatuses` and `triggerReasons` |

| Member of `detail` | Type | In | Description |
|--------------------|------|----|-------------|
| `trigger` | Object | Both | The regular journey's leg as it was registered, with the fields of [`Journey`](graphql-types.md#journey). Its `journeyId` is the leg id you were given when you registered it |
| `regularityDateTime` | Number | Both | The date and time of this day's journey, in seconds since 1 January 1970 UTC |
| `journeyStatuses` | List of lists | `journeyhealthcheck_update` | The services the user could take around that time: up to three ways of making the journey. Each inner list is one of them, as the live status of each of its legs in travelling order, with the fields of [`JourneyStatus`](graphql-types.md#journeystatus). They are not in order of time |
| `triggerReasons` | List | `journeyhealthcheck_update` | What changed to cause this event. See below |

#### `journeyhealthcheck`

This is the event for the regular journey registered in [Register a regular journey](../guides/04-registering-a-journey.md#register-a-regular-journey), produced ahead of its 08:05 departure on Monday 7 December 2026:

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

#### `journeyhealthcheck_update`

Later the same morning, the call at Coventry of the 08:06, the first of the three services around 08:05, is cancelled, and this event follows. Its `journeyStatuses` holds three ways of making the journey, each a single train: the 08:06, now cancelled at Coventry (`originCancelled` is `true`), and the 08:12 and the 08:26, both on time.

```json
{
  "id": "d2e3f4a5-b6c7-4d8e-9f0a-1b2c3d4e5f6a",
  "source": "com.journey-alerts.journeyhealthcheck.update",
  "detail-type": "journeyhealthcheck_update",
  "time": "2026-12-07T07:41:36Z",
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
    },
    "journeyStatuses": [
      [
        {
          "journeyId": "44444444-5555-4666-8777-888888888888|20261207|bbbbbbbb-1111-4222-8333-444444444444|rail:W34105_P_2026-05-18_2026-12-11",
          "userId": "aaaaaaaa-bbbb-4ccc-8ddd-eeeeeeeeeeee",
          "active": true,
          "isHealthCheck": true,
          "region": "GB",
          "tripId": "GB|rail:W34105_P_2026-05-18_2026-12-11",
          "routeId": "GB|rail:452374",
          "legReference": "GB|rO0ABXdxABhTQ0hFRFVMRURfVFJBTlNJVF9MRUdfVjMAI3JhaWw6VzM0MTA1X1BfMjAyNi0wNS0xOF8yMDI2LTEyLTExAAoyMDI2LTEyLTA3AAAAAQAAAAMADHJhaWw6Q09WTlRSWQAMcmFpbDpCSEFNTldTAAA=",
          "itineraryReference": "",
          "originKey": "GB|GTFS|RAIL:COVNTRY",
          "origin": {
            "name": "Coventry",
            "stopCode": "rail:COVNTRY",
            "stopCodeType": "GTFS"
          },
          "originDeparture": 1796630760,
          "originDepartureTime": "2026-12-07T08:06:00.000Z",
          "originEstimatedDepartureTime": "2026-12-07T08:06:00.000Z",
          "originDepartureVariation": 0,
          "originDelayed": false,
          "originCancelled": true,
          "destinationKey": "GB|GTFS|RAIL:BHAMNWS",
          "destination": {
            "name": "Birmingham New Street",
            "stopCode": "rail:BHAMNWS",
            "stopCodeType": "GTFS"
          },
          "destinationArrival": 1796632020,
          "destinationArrivalTime": "2026-12-07T08:27:00.000Z",
          "destinationEstimatedArrivalTime": "2026-12-07T08:27:00.000Z",
          "destinationArrivalVariation": 0,
          "destinationDelayed": false,
          "destinationCancelled": false,
          "realtimeDepartureDate": "2026-12-07T08:06:00.000Z",
          "realtimeDepartureDateTime": 1796630760,
          "realtimeArrivalDate": "2026-12-07T08:27:00.000Z",
          "realtimeArrivalDateTime": 1796632020,
          "liveLegData": {
            "additionalData": {
              "origin": {
                "cancellation": "COVNTRY",
                "cancellation_v2": "{\"stopId\":\"COVNTRY\",\"prevStop\":\"EUSTON\",\"nextStop\":\"BHAMINT\"}"
              },
              "destination": {},
              "trip": {}
            }
          },
          "trigger": {
            "userId": "aaaaaaaa-bbbb-4ccc-8ddd-eeeeeeeeeeee",
            "journeyId": "44444444-5555-4666-8777-888888888888|20261207|bbbbbbbb-1111-4222-8333-444444444444|rail:W34105_P_2026-05-18_2026-12-11",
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
              "scheduledDepartureDateTime": "2026-12-07T08:06:00.000Z",
              "time": "08:06"
            },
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
            "originCrs": "",
            "destinationCrs": "",
            "travelMode": "RAIL",
            "legIndex": 0,
            "isFinalLeg": true,
            "finalLeg": true,
            "dateCreated": 1796623551,
            "lastModified": 1796623551,
            "customData": {
              "legId": "rO0ABXdxABhTQ0hFRFVMRURfVFJBTlNJVF9MRUdfVjMAI3JhaWw6VzM0MTA1X1BfMjAyNi0wNS0xOF8yMDI2LTEyLTExAAoyMDI2LTEyLTA3AAAAAQAAAAMADHJhaWw6Q09WTlRSWQAMcmFpbDpCSEFNTldTAAA=",
              "tripId": "rail:W34105_P_2026-05-18_2026-12-11",
              "routeId": "rail:452374",
              "tripHeadsign": "Birmingham New Street",
              "tripRouteShortName": "W34105",
              "routeShortName": "W34105",
              "routeLongName": "London Euston - Birmingham New Street",
              "agencyName": "Avanti West Coast",
              "agencyTimezone": "Europe/London",
              "distance": 27625.18
            },
            "scheduledDepartureDateTime": 1796630760,
            "scheduledDepartureDate": "2026-12-07",
            "outboundTimeJourneyId": "44444444-5555-4666-8777-888888888888|20261207|bbbbbbbb-1111-4222-8333-444444444444|rail:W34105_P_2026-05-18_2026-12-11",
            "_expiry": 1796632020
          },
          "_updated": 1796629290,
          "_updatedDiff": [
            {
              "eventType": "legdepart_realtime",
              "timedEvent": false,
              "_updated": 1796629290,
              "_updatedDateTime": "2026-12-07T07:41:30+00:00",
              "_createTriggerEvent": false,
              "_triggerReason": "cancellation_v2 alert received",
              "_triggerDecision": "Suppressed — health-check journeys ignore unrecognised/minor alert type cancellation_v2",
              "_updatedDiff": {
                "liveLegData": {
                  "additionalData": {
                    "origin": {
                      "cancellation_v2": "{\"stopId\":\"COVNTRY\",\"prevStop\":\"EUSTON\",\"nextStop\":\"BHAMINT\"}"
                    }
                  }
                }
              }
            },
            {
              "eventType": "legdepart_realtime_cancellation",
              "timedEvent": false,
              "_updated": 1796629290,
              "_updatedDateTime": "2026-12-07T07:41:30+00:00",
              "_createTriggerEvent": true,
              "_triggerReason": "Service has been cancelled",
              "_triggerDecision": "Triggered — first cancellation alert received",
              "_updatedDiff": {
                "liveLegData": {
                  "additionalData": {
                    "origin": {
                      "cancellation": "COVNTRY"
                    }
                  }
                },
                "originCancelled": true
              }
            }
          ],
          "_expiry": 1796709951
        }
      ],
      [
        {
          "journeyId": "44444444-5555-4666-8777-888888888888|20261207|bbbbbbbb-2222-4333-8444-555555555555|rail:Y80791-c_P_2026-11-28_2026-12-11",
          "userId": "aaaaaaaa-bbbb-4ccc-8ddd-eeeeeeeeeeee",
          "active": true,
          "isHealthCheck": true,
          "region": "GB",
          "tripId": "GB|rail:Y80791-c_P_2026-11-28_2026-12-11",
          "routeId": "GB|rail:153913",
          "legReference": "GB|rO0ABXdzABhTQ0hFRFVMRURfVFJBTlNJVF9MRUdfVjMAJXJhaWw6WTgwNzkxLWNfUF8yMDI2LTExLTI4XzIwMjYtMTItMTEACjIwMjYtMTItMDcAAAAJAAAADwAMcmFpbDpDT1ZOVFJZAAxyYWlsOkJIQU1OV1MAAA==",
          "itineraryReference": "",
          "originKey": "GB|GTFS|RAIL:COVNTRY",
          "origin": {
            "name": "Coventry",
            "stopCode": "rail:COVNTRY",
            "stopCodeType": "GTFS"
          },
          "originDeparture": 1796631120,
          "originDepartureTime": "2026-12-07T08:12:00.000Z",
          "originEstimatedDepartureTime": "2026-12-07T08:12:00.000Z",
          "originDepartureVariation": 0,
          "originDelayed": false,
          "originCancelled": false,
          "destinationKey": "GB|GTFS|RAIL:BHAMNWS",
          "destination": {
            "name": "Birmingham New Street",
            "stopCode": "rail:BHAMNWS",
            "stopCodeType": "GTFS"
          },
          "destinationArrival": 1796633040,
          "destinationArrivalTime": "2026-12-07T08:44:00.000Z",
          "destinationEstimatedArrivalTime": "2026-12-07T08:44:00.000Z",
          "destinationArrivalVariation": 0,
          "destinationDelayed": false,
          "destinationCancelled": false,
          "realtimeDepartureDate": "2026-12-07T08:12:00.000Z",
          "realtimeDepartureDateTime": 1796631120,
          "realtimeArrivalDate": "2026-12-07T08:44:00.000Z",
          "realtimeArrivalDateTime": 1796633040,
          "liveLegData": {
            "additionalData": {
              "origin": {},
              "destination": {},
              "trip": {}
            }
          },
          "trigger": {
            "userId": "aaaaaaaa-bbbb-4ccc-8ddd-eeeeeeeeeeee",
            "journeyId": "44444444-5555-4666-8777-888888888888|20261207|bbbbbbbb-2222-4333-8444-555555555555|rail:Y80791-c_P_2026-11-28_2026-12-11",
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
              "scheduledDepartureDateTime": "2026-12-07T08:12:00.000Z",
              "time": "08:12"
            },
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
            "originCrs": "",
            "destinationCrs": "",
            "travelMode": "RAIL",
            "legIndex": 0,
            "isFinalLeg": true,
            "finalLeg": true,
            "dateCreated": 1796623551,
            "lastModified": 1796623551,
            "customData": {
              "legId": "rO0ABXdzABhTQ0hFRFVMRURfVFJBTlNJVF9MRUdfVjMAJXJhaWw6WTgwNzkxLWNfUF8yMDI2LTExLTI4XzIwMjYtMTItMTEACjIwMjYtMTItMDcAAAAJAAAADwAMcmFpbDpDT1ZOVFJZAAxyYWlsOkJIQU1OV1MAAA==",
              "tripId": "rail:Y80791-c_P_2026-11-28_2026-12-11",
              "routeId": "rail:153913",
              "tripHeadsign": "Birmingham New Street",
              "tripRouteShortName": "Y80791",
              "routeShortName": "Y80791",
              "routeLongName": "London Euston - Birmingham New Street",
              "agencyName": "West Midlands Trains",
              "agencyTimezone": "Europe/London",
              "distance": 29305.43
            },
            "scheduledDepartureDateTime": 1796631120,
            "scheduledDepartureDate": "2026-12-07",
            "outboundTimeJourneyId": "44444444-5555-4666-8777-888888888888|20261207|bbbbbbbb-2222-4333-8444-555555555555|rail:Y80791-c_P_2026-11-28_2026-12-11",
            "_expiry": 1796633040
          },
          "_updated": 1796623551,
          "_updatedDiff": [],
          "_expiry": 1796709951
        }
      ],
      [
        {
          "journeyId": "44444444-5555-4666-8777-888888888888|20261207|bbbbbbbb-3333-4444-8555-666666666666|rail:C01369_P_2026-05-18_2026-12-11",
          "userId": "aaaaaaaa-bbbb-4ccc-8ddd-eeeeeeeeeeee",
          "active": true,
          "isHealthCheck": true,
          "region": "GB",
          "tripId": "GB|rail:C01369_P_2026-05-18_2026-12-11",
          "routeId": "GB|rail:445145",
          "legReference": "GB|rO0ABXdxABhTQ0hFRFVMRURfVFJBTlNJVF9MRUdfVjMAI3JhaWw6QzAxMzY5X1BfMjAyNi0wNS0xOF8yMDI2LTEyLTExAAoyMDI2LTEyLTA3AAAABAAAAAYADHJhaWw6Q09WTlRSWQAMcmFpbDpCSEFNTldTAAA=",
          "itineraryReference": "",
          "originKey": "GB|GTFS|RAIL:COVNTRY",
          "origin": {
            "name": "Coventry",
            "stopCode": "rail:COVNTRY",
            "stopCodeType": "GTFS"
          },
          "originDeparture": 1796631960,
          "originDepartureTime": "2026-12-07T08:26:00.000Z",
          "originEstimatedDepartureTime": "2026-12-07T08:26:00.000Z",
          "originDepartureVariation": 0,
          "originDelayed": false,
          "originCancelled": false,
          "destinationKey": "GB|GTFS|RAIL:BHAMNWS",
          "destination": {
            "name": "Birmingham New Street",
            "stopCode": "rail:BHAMNWS",
            "stopCodeType": "GTFS"
          },
          "destinationArrival": 1796633280,
          "destinationArrivalTime": "2026-12-07T08:48:00.000Z",
          "destinationEstimatedArrivalTime": "2026-12-07T08:48:00.000Z",
          "destinationArrivalVariation": 0,
          "destinationDelayed": false,
          "destinationCancelled": false,
          "realtimeDepartureDate": "2026-12-07T08:26:00.000Z",
          "realtimeDepartureDateTime": 1796631960,
          "realtimeArrivalDate": "2026-12-07T08:48:00.000Z",
          "realtimeArrivalDateTime": 1796633280,
          "liveLegData": {
            "additionalData": {
              "origin": {},
              "destination": {},
              "trip": {}
            }
          },
          "trigger": {
            "userId": "aaaaaaaa-bbbb-4ccc-8ddd-eeeeeeeeeeee",
            "journeyId": "44444444-5555-4666-8777-888888888888|20261207|bbbbbbbb-3333-4444-8555-666666666666|rail:C01369_P_2026-05-18_2026-12-11",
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
              "scheduledDepartureDateTime": "2026-12-07T08:26:00.000Z",
              "time": "08:26"
            },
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
            "originCrs": "",
            "destinationCrs": "",
            "travelMode": "RAIL",
            "legIndex": 0,
            "isFinalLeg": true,
            "finalLeg": true,
            "dateCreated": 1796623551,
            "lastModified": 1796623551,
            "customData": {
              "legId": "rO0ABXdxABhTQ0hFRFVMRURfVFJBTlNJVF9MRUdfVjMAI3JhaWw6QzAxMzY5X1BfMjAyNi0wNS0xOF8yMDI2LTEyLTExAAoyMDI2LTEyLTA3AAAABAAAAAYADHJhaWw6Q09WTlRSWQAMcmFpbDpCSEFNTldTAAA=",
              "tripId": "rail:C01369_P_2026-05-18_2026-12-11",
              "routeId": "rail:445145",
              "tripHeadsign": "Glasgow Central",
              "tripRouteShortName": "C01369",
              "routeShortName": "C01369",
              "routeLongName": "London Euston - Glasgow Central",
              "agencyName": "Avanti West Coast",
              "agencyTimezone": "Europe/London",
              "distance": 27625.18
            },
            "scheduledDepartureDateTime": 1796631960,
            "scheduledDepartureDate": "2026-12-07",
            "outboundTimeJourneyId": "44444444-5555-4666-8777-888888888888|20261207|bbbbbbbb-3333-4444-8555-666666666666|rail:C01369_P_2026-05-18_2026-12-11",
            "_expiry": 1796633280
          },
          "_updated": 1796623551,
          "_updatedDiff": [],
          "_expiry": 1796709951
        }
      ]
    ],
    "triggerReasons": [
      {
        "journeyId": "44444444-5555-4666-8777-888888888888|20261207|bbbbbbbb-1111-4222-8333-444444444444|rail:W34105_P_2026-05-18_2026-12-11",
        "nodeRef": "bbbbbbbb-1111-4222-8333-444444444444",
        "tripId": "rail:W34105_P_2026-05-18_2026-12-11",
        "eventType": "legdepart_realtime_cancellation",
        "_triggerReason": "Service has been cancelled",
        "_triggerDecision": "Triggered — first cancellation alert received",
        "_updated": 1796629290,
        "_updatedDateTime": "2026-12-07T07:41:30+00:00"
      }
    ]
  }
}
```

The statuses in `journeyStatuses` are of services that Journey Alerts is watching for that day only. They differ from the statuses of a registered one-off journey in these ways:

| Field or feature | In `journeyStatuses` |
|---|---|
| `journeyId` | Not a leg id. It has four parts joined by `\|`: the regular journey's journey id, the date as `YYYYMMDD`, a reference shared by the legs of one way of making the journey, and the service's id |
| `isHealthCheck` | `true` |
| `legReference` | The region, a `\|`, and the journey planner's `id` for the leg |
| Scheduled times | Written in UTC with milliseconds, for example `2026-12-07T08:06:00.000Z` |
| `trigger` | Describes the service, not something you registered. Its `customData` holds the journey planner's details of the service. Real events have two more members there, `stoptimesForDate` (the service's calls) and `tileData`, which are omitted from the example above for length. They are for Journey Alerts' own use: do not rely on them |
| Walking | A way of making the journey that involves a walk between services has a status for the walk too, with a `travelMode` of `WALK` |

Each entry in `triggerReasons` is one change that caused the event:

| Member | Type | Description |
|--------|------|-------------|
| `journeyId` | String | The `journeyId` of the status that changed, as it appears in `journeyStatuses` |
| `nodeRef` | String | The third part of that `journeyId`: the reference of the way of making the journey |
| `tripId` | String | The service's id |
| `eventType` | String | The kind of change, named as the event types in [Live information event types](#live-information-event-types) |
| `_triggerReason` | String | A sentence saying what was noticed |
| `_triggerDecision` | String | A sentence saying why it produced an event |
| `_updated`, `_updatedDateTime` | Number, String | When the change happened, in seconds since 1 January 1970 UTC and as a date and time |

## Event types

New event types are added over time. Ignore any you do not recognise.

[Build notifications from events](../guides/building-notifications.md) explains which of these events to pass on to a passenger, and how to word them. Sample events to code against are in [`examples/events/`](../examples/events).

### Set-point event types

These events are produced at set points in a journey.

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

Each of these events is about one leg. The times are approximate.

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

### Live information event types

These events are produced when live information changes. Each is about one leg, and carries the leg's updated status.

| `detail-type` | When |
|---------------|------|
| `legdepart_realtime` | Before departure: a delay, a platform, or another change to a leg that is next |
| `legdepart_realtime_cancellation` | Before departure: the leg's service is cancelled |
| `legupdate_realtime` | A change to a leg that is under way |
| `legupdate_realtime_cancellation` | The service is cancelled part-way |
| `realtime_update` | A cancellation, or the reason for one, on a leg that is not yet the next one to leave: its departure is more than two hours away, or it is a later leg of the journey |

A cancellation is the last news of a leg: once one is reported, no further events follow for that leg or for the legs after it. See [Build notifications from events: Best practices](../guides/building-notifications.md#best-practices).

To find what changed, read the first entry of `_updatedDiff`: its inner `_updatedDiff` holds the fields that changed, and `_triggerReason` says what was noticed.

### Whole-journey event types

These events are about a whole journey. See [Events about a whole journey](#events-about-a-whole-journey).

| `detail-type` | When |
|---------------|------|
| `journeycreate` | A one-off journey has been registered. Registering a regular journey does not produce one |
| `journeyupdate` | A journey's details or its notification settings changed |

### Regular journey event types

These events are produced for regular journeys.

| `detail-type` | When |
|---------------|------|
| `journeyhealthcheck` | Once on each day the journey is made, ahead of its time |
| `journeyhealthcheck_update` | After that and before the journey's time, each time something significant changes for a service the user could take |

See [Events for regular journeys](#events-for-regular-journeys).

## Delivery

| Behaviour | Description |
|---|---|
| At least once | An event can occasionally arrive twice. Keep the `id` of each event you have handled, and ignore repeats |
| Only while subscribed | Events produced while you are not subscribed are not sent later. They are not lost: each leg's status records them in `_updatedDiff`. After reconnecting, read [`journeyStatus`](graphql-api.md#journeystatus) and replay what you missed. See [Catch up on missed events](../guides/05-following-a-journey.md#catch-up-on-missed-events) |
| Usually in order | Events about a journey nearly always arrive in the order they were produced, but two produced close together can arrive in the opposite order. `time`, and `_updated` in a status, show which is later |
| Quickly | An event normally arrives within one or two seconds of being produced |
| Not while notifications are off | A journey whose notifications are off or paused, or whose user has opted out, produces no events |
| Whether or not you use messaging | Events do not depend on Journey Alerts' messaging. If you do use it, not every event produces a message to the user |

## Keep the connection alive

- A `ka` message arrives once a minute. If none arrives within the time given in `connection_ack`, treat the connection as lost: close it, open a new one, and subscribe again. You can use a shorter time of your own, such as two and a half minutes.
- Some networks, among them VPNs, proxies and mobile connections, drop a quiet connection without telling either end. The missing keep-alive is then the only sign.
- A connection is closed after 24 hours. Reconnect in the same way.
- When reconnecting after a failure, wait longer before each new attempt.

## See also

- [GraphQL API](graphql-api.md): [`apiClient`](graphql-api.md#apiclient), which returns your events channel, and [`journeyStatus`](graphql-api.md#journeystatus), which returns a leg's status and its history
- [GraphQL types](graphql-types.md): the fields of [`JourneyStatus`](graphql-types.md#journeystatus) and [`Journey`](graphql-types.md#journey), which events carry
- [Errors and limits](errors-and-limits.md): the errors and limits of every API, including the Events API
- [Step 5: Follow a journey](../guides/05-following-a-journey.md): a step-by-step introduction to receiving events, with a complete client
- [Build notifications from events](../guides/building-notifications.md): which events to pass on to a passenger, and how to word them
- [Run in production](../guides/running-in-production.md): what to plan for before you go live, including reliable event delivery
