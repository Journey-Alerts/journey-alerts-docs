# Step 5: Following a journey

Once a journey is registered there are two ways to know how it is going:

| | How it works | Use it when |
|---|---|---|
| [Reading live status](#reading-live-status) | You ask, with the `journeyStatus` query on the GraphQL API | You want the latest position at a moment of your choosing, for example when a user opens a page |
| [Receiving events](#receiving-events) | Journey Alerts tells you, over a WebSocket connection to the Events API | You want to react as things happen |

They carry the same information. Most integrations use both: events to know that something has changed, and status to catch up after being disconnected.

> In the test environment journeys are not monitored. Status can be read there, but it does not change after registering and no events are produced. See [Environments](01-getting-access.md#environments).

## Reading live status

The `journeyStatus` query returns the live status of every leg of a journey. Give it the id of any one of the journey's legs.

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
  }
}
```

```json
{ "id": "11111111-2222-4333-8444-555555555555|66666666-7777-4888-8999-000000000000" }
```

The response is a list with one status for each leg. This journey has one leg, and its train is on time:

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
            "origin": "{}",
            "destination": "{}",
            "trip": "{}"
          }
        }
      }
    ]
  }
}
```

### Reading a status

| To find out | Look at |
|-------------|---------|
| Which service is being followed | `tripId`. If it is `null`, no service was found for the leg and it cannot be followed |
| When the leg is scheduled to leave and arrive | `originDepartureTime`, `destinationArrivalTime` |
| When it is now expected to leave and arrive | `originEstimatedDepartureTime`, `destinationEstimatedArrivalTime` |
| How late it is | `originDepartureVariation`, `destinationArrivalVariation`: minutes late, or negative for early |
| Whether it is cancelled | `originCancelled`, `destinationCancelled` |
| Anything else that is known, such as platforms | `liveLegData.additionalData` |

The same status when the train is running twelve minutes late and platforms have been announced:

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
        "originDelayed": true,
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
        "destinationDelayed": true,
        "destinationCancelled": false,
        "realtimeDepartureDateTime": 1796289480,
        "realtimeArrivalDateTime": 1796290740,
        "liveLegData": {
          "additionalData": {
            "origin": "{\"platform\":\"COVNTRY:3\"}",
            "destination": "{\"platform\":\"BHAMNWS:6\"}",
            "trip": "{}"
          }
        }
      }
    ]
  }
}
```

`liveLegData.additionalData` has three parts, each a string containing JSON: what is known about the leg's first stop (`origin`), its last stop (`destination`) and the service as a whole (`trip`). What appears there depends on the region and the operator. Each value begins with the stop it is about, then a colon: `COVNTRY:3` is platform 3 at Coventry.

All the fields are described in [`JourneyStatus`](../reference/graphql-types.md#journeystatus).

### How often to ask

Status changes when live information changes, and at set points before and during the journey. Asking more than once a minute for the same journey gains nothing. If you want to know the moment something changes, use events instead.

## Receiving events

Journey Alerts produces an event whenever something worth knowing happens to a journey. The Events API delivers the events of your journeys to you over a WebSocket connection.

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

Events are published on channels. Yours are all beneath one channel, which `apiClient` gives you:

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

| Subscribe to | You receive |
|--------------|-------------|
| `{eventsChannel}/*` | The events of every journey registered with your API keys |
| `{eventsChannel}/{journey}` | One journey's events. `{journey}` is the part of a leg's id before the `\|` |

For the journey registered in step 4, the second form is `/journeys/0b0f8a52-6c1e-4f43-9a55-3d6f0c1f7a01/11111111-2222-4333-8444-555555555555`.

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

   (`detail` is shown empty here to keep the message short. A complete event is below.)

5. **Watch the keep-alives.** `{"type":"ka"}` arrives once a minute. If none has arrived for a few minutes, the connection has been lost: open a new one and subscribe again.

Every message type is described in the [Events API reference](../reference/events-api.md).

### A complete client

A Node.js client that does all of the above (Node 22 or later, nothing to install). It is [`examples/events.mjs`](../examples/events.mjs). Run it with `API_KEY=YOUR_API_KEY node examples/events.mjs`.

It reconnects when the connection closes or the keep-alives stop, waiting longer after each failure, and ignores an event it has already had.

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
    // A regular journey's check: journeyhealthcheck, journeyhealthcheck_update.
    console.log(`${event.time}  ${type}  regular journey ${detail.trigger.journeyId}`);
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

### What an event looks like

Every event has the same five members:

| Member | Meaning |
|--------|---------|
| `id` | Unique to the event. Use it to ignore an event you have already had |
| `detail-type` | What happened, for example `legdepart` |
| `source` | Which part of Journey Alerts produced the event. For information only |
| `time` | When the event was produced |
| `detail` | What the event is about |

For an event about one leg, `detail` is that leg's status at that moment: the same fields as `journeyStatus` returns, plus `trigger`, the leg as it was registered. This is the event sent five minutes before the 09:06 was due to leave:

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

`_updatedDiff` is the leg's history, newest first: one entry for each time its status changed, with what changed.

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

### Things to allow for

- **An event can arrive twice.** Keep the `id` of each event you have handled and ignore repeats.
- **Events are not kept for you.** Those produced while you are not connected are not sent later. After reconnecting, read `journeyStatus` to catch up.
- **Events can arrive out of order.** It is rare, but two produced close together can swap. `time`, and `_updated` in a status, say which is later.
- **Connections end.** A connection lasts at most 24 hours, and some networks (VPNs, proxies, mobile connections) drop a quiet connection without telling either end. Reconnect when the connection closes, and when the keep-alives stop.
- **Not every event is a message.** `_createTriggerEvent` in a status says whether the change is one the user is told about.
- **New event types and fields are added.** Ignore any you do not recognise.

Next: [Managing journeys](06-managing-journeys.md)
