# Example Journey Flow

A worked example in the test environment: plan a journey from Coventry to Birmingham
New Street, register it for a user, read its live status, receive its events, and
remove it.

```bash
export API_KEY=ja_test_…            # your key
export GRAPHQL=https://staging-client-api.journey-alerts.com/graphql
export PLANNER=https://planner.staging-client-api.journey-alerts.com/otp/gb/gtfs/v1
```

The examples assume your key has the channel `webchat` / `my-web-chat`. Use the
platform and channel your key was issued for (`apiClient` lists them).

## Step 1: Find the stops

Either look up codes you already hold:

```bash
curl -s $GRAPHQL -H "Authorization: Bearer $API_KEY" -H "Content-Type: application/json" -d '{
  "query": "query ($input: LocationInput!) { locations(input: $input) { code name gtfsId } }",
  "variables": { "input": { "codes": ["COV", "BHM"], "codeType": "CRS", "codeOnly": "true", "region": "GB" } }
}'
```

```json
{
  "data": {
    "locations": [
      { "code": "COV", "name": "Coventry", "gtfsId": "rail:COVNTRY" },
      { "code": "BHM", "name": "Birmingham New Street", "gtfsId": "rail:BHAMNWS" }
    ]
  }
}
```

or search the planner by name:

```bash
curl -s $PLANNER -H "Authorization: Bearer $API_KEY" -H "Content-Type: application/json" -d '{
  "query": "query ($name: String) { stops(name: $name) { gtfsId code name vehicleMode } }",
  "variables": { "name": "Coventry" }
}'
```

## Step 2: Plan the journey

```bash
curl -s $PLANNER -H "Authorization: Bearer $API_KEY" -H "Content-Type: application/json" -d '{
  "query": "query ($from: String!, $to: String!) { planConnection(origin: {location: {stopLocation: {stopLocationId: $from}}}, destination: {location: {stopLocation: {stopLocationId: $to}}}, first: 3, modes: {transitOnly: true}) { edges { node { start end legs { id mode transitLeg start { scheduledTime estimated { time delay } } end { scheduledTime } from { stop { gtfsId code name } } to { stop { gtfsId code name } } trip { gtfsId } route { gtfsId shortName } } } } } }",
  "variables": { "from": "rail:COVNTRY", "to": "rail:BHAMNWS" }
}'
```

One itinerary from the answer, with a single leg:

```json
{
  "start": "2026-12-02T09:06:00Z",
  "end": "2026-12-02T09:27:00Z",
  "legs": [
    {
      "id": "rO0ABXdxABhTQ0hFRFVMRURfVFJBTlNJVF9MRUdfVjMAI3JhaWw6…",
      "mode": "RAIL",
      "transitLeg": true,
      "start": { "scheduledTime": "2026-12-02T09:06:00Z", "estimated": null },
      "end": { "scheduledTime": "2026-12-02T09:27:00Z" },
      "from": { "stop": { "gtfsId": "rail:COVNTRY", "code": "COV", "name": "Coventry" } },
      "to": { "stop": { "gtfsId": "rail:BHAMNWS", "code": "BHM", "name": "Birmingham New Street" } },
      "trip": { "gtfsId": "rail:W33938_P_2026-05-18_2026-12-11" },
      "route": { "gtfsId": "rail:451961", "shortName": "W33938" }
    }
  ]
}
```

## Step 3: Register the journey

Build one `service` entry per leg from the planner's answer (see the
[mapping table](api-integration-guide.md#registering-a-journey)). This is rail in Great
Britain, so the stops are given by station code with the code type `CRS`.

```bash
curl -s $GRAPHQL -H "Authorization: Bearer $API_KEY" -H "Content-Type: application/json" -d '{
  "query": "mutation ($journey: JourneyServiceObjectInput!) { createJourney(platform: \"webchat\", channelId: \"my-web-chat\", userChannelId: \"visitor-42\", journey: $journey) }",
  "variables": {
    "journey": {
      "version": "2.1",
      "region": "GB",
      "customData": "{\"bookingRef\":\"ABC123\"}",
      "service": [
        {
          "mode": "RAIL",
          "originCode": "COV", "originName": "Coventry", "originCodeType": "CRS",
          "destinationCode": "BHM", "destinationName": "Birmingham New Street", "destinationCodeType": "CRS",
          "isdeparture": true,
          "isoutbound": true,
          "schedule": [
            {
              "time": "2026-12-02T09:06:00Z",
              "originCode": "COV", "originCodeType": "CRS",
              "destinationCode": "BHM", "destinationCodeType": "CRS",
              "customData": "{\"legId\":\"rO0ABXdxABhTQ0hFRFVMRURfVFJBTlNJVF9MRUdfVjMAI3JhaWw6…\",\"tripId\":\"rail:W33938_P_2026-05-18_2026-12-11\",\"routeId\":\"rail:451961\",\"legReference\":\"rail:W33938_P_2026-05-18_2026-12-11\"}"
            }
          ]
        }
      ]
    }
  }
}'
```

```json
{ "data": { "createJourney": ["11111111-2222-4333-8444-555555555555|66666666-7777-4888-8999-000000000000"] } }
```

Keep the id. From now on Journey Alerts monitors the journey and messages the user on
the channel.

## Step 4: Read the journey and its live status

```bash
curl -s $GRAPHQL -H "Authorization: Bearer $API_KEY" -H "Content-Type: application/json" -d '{
  "query": "query ($id: ID!) { journey(journeyId: $id) { userId active notification originKey destinationKey customData } journeyStatus(journeyId: $id) { journeyId tripId originDepartureTime originEstimatedDepartureTime originDepartureVariation originCancelled destinationCancelled liveLegData { additionalData { origin destination } } } }",
  "variables": { "id": "11111111-2222-4333-8444-555555555555|66666666-7777-4888-8999-000000000000" }
}'
```

```json
{
  "data": {
    "journey": {
      "userId": "aaaaaaaa-bbbb-4ccc-8ddd-eeeeeeeeeeee",
      "active": true,
      "notification": true,
      "originKey": "GB|CRS|COV",
      "destinationKey": "GB|CRS|BHM",
      "customData": "{\"bookingRef\":\"ABC123\",\"legId\":\"rO0ABXdx…\",\"tripId\":\"rail:W33938_P_2026-05-18_2026-12-11\",\"routeId\":\"rail:451961\",\"legReference\":\"rail:W33938_P_2026-05-18_2026-12-11\",\"apiKeyId\":\"AbCdEfGhIjKl\",\"apiOwnerId\":\"0b0f8a52-6c1e-4f43-9a55-3d6f0c1f7a01\"}"
    },
    "journeyStatus": [
      {
        "journeyId": "11111111-2222-4333-8444-555555555555|66666666-7777-4888-8999-000000000000",
        "tripId": "GB|rail:W33938_P_2026-05-18_2026-12-11",
        "originDepartureTime": "2026-12-02T09:06:00+00:00",
        "originEstimatedDepartureTime": "2026-12-02T09:18:00+00:00",
        "originDepartureVariation": 12,
        "originCancelled": false,
        "destinationCancelled": false,
        "liveLegData": {
          "additionalData": {
            "origin": "{\"departure_delayed\":\"COVNTRY:false\",\"platform\":\"COVNTRY:3\"}",
            "destination": "{\"platform\":\"BHAMNWS:6\",\"carriages\":\"BHAMNWS:9\"}"
          }
        }
      }
    ]
  }
}
```

Here the train is expected twelve minutes late, from platform 3, arriving at platform 6.

## Step 5: Receive events

A minimal Node.js client (Node 22 or later, no dependencies). It asks the GraphQL API
for your events channel, then subscribes to every journey registered with your keys:

```javascript
const GRAPHQL = "https://staging-client-api.journey-alerts.com/graphql";
const EVENTS_HOST = "events.staging-client-api.journey-alerts.com";
const auth = { host: EVENTS_HOST, Authorization: `Bearer ${process.env.API_KEY}` };

// Where your events are published.
const answer = await fetch(GRAPHQL, {
  method: "POST",
  headers: { "Content-Type": "application/json", Authorization: auth.Authorization },
  body: JSON.stringify({ query: "{ apiClient { eventsChannel } }" }),
});
const { eventsChannel } = (await answer.json()).data.apiClient;

const header = Buffer.from(JSON.stringify(auth)).toString("base64url");
const ws = new WebSocket(`wss://${EVENTS_HOST}/event/realtime`, ["aws-appsync-event-ws", `header-${header}`]);
const seen = new Set();

ws.onopen = () => ws.send(JSON.stringify({ type: "connection_init" }));

ws.onmessage = ({ data }) => {
  const message = JSON.parse(data);
  switch (message.type) {
    case "connection_ack":
      // Every journey created with your API keys. For one journey, end the channel
      // with the part of its id before the "|" instead of the "*".
      ws.send(JSON.stringify({ type: "subscribe", id: "1", channel: `${eventsChannel}/*`, authorization: auth }));
      break;
    case "subscribe_success":
      console.log("subscribed");
      break;
    case "data": {
      const event = JSON.parse(message.event);
      if (seen.has(event.id)) break;          // delivery is at least once
      seen.add(event.id);
      const status = event.detail;
      console.log(event.time, event["detail-type"], status.journeyId);
      if (status.originCancelled || status.destinationCancelled) console.log("  cancelled");
      else if (status.originDepartureVariation > 0) console.log(`  ${status.originDepartureVariation} minutes late`);
      break;
    }
    case "subscribe_error":
    case "connection_error":
      console.error("refused:", JSON.stringify(message.errors));
      break;
  }
};

ws.onclose = () => console.log("closed: reconnect and subscribe again");
```

Save it as `events.mjs` and run it with `API_KEY=… node events.mjs`.

A real client should also reconnect when the connection drops or the keep-alive
messages stop. See [Event Types](event-types.md) for what each `detail-type` means.

## Step 6: Manage the journey

Stop notifications for the journey, and start them again:

```bash
curl -s $GRAPHQL -H "Authorization: Bearer $API_KEY" -H "Content-Type: application/json" -d '{
  "query": "mutation ($id: ID!) { updateJourneyNotification(journeyId: $id, notification: false) }",
  "variables": { "id": "11111111-2222-4333-8444-555555555555|66666666-7777-4888-8999-000000000000" }
}'
```

Stop monitoring it:

```bash
curl -s $GRAPHQL -H "Authorization: Bearer $API_KEY" -H "Content-Type: application/json" -d '{
  "query": "mutation ($id: ID!) { deleteJourney(journeyId: $id) }",
  "variables": { "id": "11111111-2222-4333-8444-555555555555|66666666-7777-4888-8999-000000000000" }
}'
```

Opt the user out of notifications for all of their journeys:

```bash
curl -s $GRAPHQL -H "Authorization: Bearer $API_KEY" -H "Content-Type: application/json" -d '{
  "query": "mutation ($user: ID!) { updateUserOptOut(userId: $user, optOut: true) }",
  "variables": { "user": "aaaaaaaa-bbbb-4ccc-8ddd-eeeeeeeeeeee" }
}'
```

## From a departure board

Instead of steps 1 to 3, you can start from a stop's departure board: show the next
departures, let the user pick theirs and where they get off, and register that. Steps
4 to 6 are then the same.

The next departures from Coventry:

```bash
curl -s $PLANNER -H "Authorization: Bearer $API_KEY" -H "Content-Type: application/json" -d '{
  "query": "query ($stop: String!, $n: Int!) { stop(id: $stop) { gtfsId name code stoptimesWithoutPatterns(numberOfDepartures: $n, omitNonPickups: true) { serviceDay scheduledDeparture realtimeDeparture departureDelay realtime headsign trip { gtfsId route { gtfsId mode shortName longName } } } } }",
  "variables": { "stop": "rail:COVNTRY", "n": 5 }
}'
```

One departure from the answer:

```json
{
  "serviceDay": 1796169600,
  "scheduledDeparture": 72360,
  "realtimeDeparture": 72360,
  "departureDelay": 0,
  "realtime": false,
  "headsign": "Birmingham New Street",
  "trip": {
    "gtfsId": "rail:C01352_P_2026-05-18_2026-12-11",
    "route": { "gtfsId": "rail:445129", "mode": "RAIL", "shortName": "C01352", "longName": "London Euston - Birmingham New Street" }
  }
}
```

`serviceDay + scheduledDeparture` is 1796241960: 20:06 on 2 December 2026. The service's
day is 2 December, so its stops are asked for with the date `20261202`:

```bash
curl -s $PLANNER -H "Authorization: Bearer $API_KEY" -H "Content-Type: application/json" -d '{
  "query": "query ($trip: String!, $date: String!) { trip(id: $trip) { gtfsId route { gtfsId mode } stoptimesForDate(serviceDate: $date) { stopPosition scheduledArrival scheduledDeparture realtimeArrival realtimeDeparture stop { gtfsId code name } } } }",
  "variables": { "trip": "rail:C01352_P_2026-05-18_2026-12-11", "date": "20261202" }
}'
```

The stops after Coventry are Birmingham International (arriving 20:15) and Birmingham
New Street (20:27). The user is getting off at Birmingham International:

```bash
curl -s $GRAPHQL -H "Authorization: Bearer $API_KEY" -H "Content-Type: application/json" -d '{
  "query": "mutation ($journey: JourneyServiceObjectInput!) { createJourney(platform: \"webchat\", channelId: \"my-web-chat\", userChannelId: \"visitor-42\", journey: $journey) }",
  "variables": {
    "journey": {
      "version": "2.1",
      "region": "GB",
      "service": [
        {
          "mode": "RAIL",
          "originCode": "COV", "originName": "Coventry", "originCodeType": "CRS",
          "destinationCode": "BHI", "destinationName": "Birmingham International", "destinationCodeType": "CRS",
          "isdeparture": true,
          "isoutbound": true,
          "schedule": [
            {
              "time": "2026-12-02T20:06:00+00:00",
              "originCode": "COV", "originCodeType": "CRS",
              "destinationCode": "BHI", "destinationCodeType": "CRS",
              "customData": "{\"tripId\":\"rail:C01352_P_2026-05-18_2026-12-11\",\"routeId\":\"rail:445129\",\"legReference\":\"rail:C01352_P_2026-05-18_2026-12-11\"}"
            }
          ]
        }
      ]
    }
  }
}'
```

The journey's status then shows the arrival at Birmingham International, 20:15, worked
out from the service.

## A regular journey

> **Not available yet.** `createRegularJourney` currently answers with the error
> `NOT_AVAILABLE`. This section shows how it will work.

The same user travels from Coventry to Birmingham New Street at 08:05 on weekdays:

```bash
curl -s $GRAPHQL -H "Authorization: Bearer $API_KEY" -H "Content-Type: application/json" -d '{
  "query": "mutation ($journey: RegularJourneyRequestInput!) { createRegularJourney(platform: \"webchat\", channelId: \"my-web-chat\", userChannelId: \"visitor-42\", journey: $journey) }",
  "variables": {
    "journey": {
      "origin": { "name": "Coventry", "stopCode": "COV", "stopCodeType": "CRS" },
      "destination": { "name": "Birmingham New Street", "stopCode": "BHM", "stopCodeType": "CRS" },
      "region": "GB",
      "regularity": [true, true, true, true, true, false, false],
      "startTime": 1764662700,
      "isReturn": false,
      "legs": [
        {
          "name": "Coventry", "destinationName": "Birmingham New Street",
          "stopCodeOrigin": "COV", "stopCodeType": "CRS",
          "stopCodeDestination": "BHM", "stopCodeTypeDestination": "CRS",
          "legIndex": 0, "isOutbound": true, "travelMode": "RAIL", "startTime": 1764662700
        }
      ],
      "outboundJourney": { "departAtTime": true, "time": "08:05", "date": 1764662700 }
    }
  }
}'
```

Pause it for a week (for a holiday, say), with `muteUntil` in seconds since 1 January
1970 UTC:

```bash
curl -s $GRAPHQL -H "Authorization: Bearer $API_KEY" -H "Content-Type: application/json" -d '{
  "query": "mutation ($id: ID!, $until: AWSTimestamp) { updateJourneyNotification(journeyId: $id, notification: false, muteUntil: $until) }",
  "variables": { "id": "<the regular journey leg id>", "until": 1765267200 }
}'
```

Change it to weekends:

```bash
curl -s $GRAPHQL -H "Authorization: Bearer $API_KEY" -H "Content-Type: application/json" -d '{
  "query": "mutation ($id: ID!, $days: [Boolean!]!, $start: AWSTimestamp!) { updateRegularJourney(journeyId: $id, regularity: $days, startTime: $start) }",
  "variables": { "id": "<the regular journey leg id>", "days": [false, false, false, false, false, true, true], "start": 1765008300 }
}'
```
