# Step 7: Complete example

One script that does everything in this guide, in order: checks the key, plans a journey, registers it, reads its status, and then listens for its events.

The script is [`examples/register-and-follow.mjs`](../examples/register-and-follow.mjs). It needs Node.js 22 or later and nothing else.

To see the same steps in a browser, with each request, response and event on show, run the [ticket desk demo](../examples/ticket-desk/README.md). It does what this script does, for journeys you choose, and lets you stop and remove them too.

```mermaid
sequenceDiagram
    participant S as The script
    participant G as GraphQL API
    participant P as Journey planner API
    participant E as Events API

    S->>G: apiClient
    G-->>S: Your channels and events channel
    S->>E: Connect and subscribe to your events
    S->>P: planConnection (Coventry to Birmingham New Street)
    P-->>S: Itineraries
    S->>G: createJourney (the first itinerary)
    G-->>S: The leg ids
    S->>G: journey (for the user's id), then journeyStatus
    G-->>S: The live status of every leg
    loop Until you stop it
        E-->>S: Events for the journey
    end
```

## Running it

Set four values in the environment, then run the script:

```bash
export API_KEY=YOUR_API_KEY
export PLATFORM=whatsapp
export CHANNEL_ID=YOUR_CHANNEL_ID
export USER_CHANNEL_ID=447700900123

node examples/register-and-follow.mjs
```

| Variable | Value |
|----------|-------|
| `API_KEY` | Your API key |
| `PLATFORM`, `CHANNEL_ID` | One of the platform and channel pairs your key was given |
| `USER_CHANNEL_ID` | The user's address on that channel. **If you use Journey Alerts' messaging, in production this person is messaged**, so give your own |
| `ENVIRONMENT` | Optional. `test` (the default) or `production` |
| `REGION`, `FROM`, `TO` | Optional. The region and the two stops' ids. They default to `gb`, `rail:COVNTRY` and `rail:BHAMNWS` |

In the test environment the script registers the journey and reads its status, and then waits: journeys are not monitored there, so no events arrive. In production you will see each event as it happens. If you use Journey Alerts' messaging, the user also receives messages.

Stop the script with Ctrl+C. The journey stays registered. To remove it, call `deleteJourney` with one of the leg ids the script printed ([step 6](06-managing-journeys.md#remove-a-journey)).

## What it prints

```
1. Key AbCdEfGhIjKl accepted. Events channel: /journeys/0b0f8a52-6c1e-4f43-9a55-3d6f0c1f7a01
2. Subscribed to events.
3. Planned:
   RAIL  Coventry 2026-12-03T09:06:00Z -> Birmingham New Street 2026-12-03T09:27:00Z
4. Registered. Leg ids:
   11111111-2222-4333-8444-555555555555|66666666-7777-4888-8999-000000000000
5. Live status:
   GB|rail:W33945_P_2026-05-18_2026-12-11  departs 2026-12-03T09:06:00+00:00, arrives 2026-12-03T09:27:00+00:00: on time
6. Waiting for events. Press Ctrl+C to stop.
   EVENT 2026-12-03T08:21:05Z  journeycreate  11111111-2222-4333-8444-555555555555
   EVENT 2026-12-03T08:36:17Z  journeydepart  11111111-2222-4333-8444-555555555555|66666666-7777-4888-8999-000000000000
   EVENT 2026-12-03T09:01:16Z  legdepart  11111111-2222-4333-8444-555555555555|66666666-7777-4888-8999-000000000000
   EVENT 2026-12-03T09:09:15Z  legdeparted  11111111-2222-4333-8444-555555555555|66666666-7777-4888-8999-000000000000
   EVENT 2026-12-03T09:11:14Z  journeydeparted_5  11111111-2222-4333-8444-555555555555|66666666-7777-4888-8999-000000000000
   EVENT 2026-12-03T09:12:15Z  legarriving  11111111-2222-4333-8444-555555555555|66666666-7777-4888-8999-000000000000
   EVENT 2026-12-03T09:24:13Z  legarrive  11111111-2222-4333-8444-555555555555|66666666-7777-4888-8999-000000000000
   EVENT 2026-12-03T09:28:15Z  journeyarrive  11111111-2222-4333-8444-555555555555|66666666-7777-4888-8999-000000000000
   EVENT 2026-12-03T09:29:14Z  journeyarrived_2  11111111-2222-4333-8444-555555555555|66666666-7777-4888-8999-000000000000
   EVENT 2026-12-03T09:37:14Z  journeyarrived_10  11111111-2222-4333-8444-555555555555|66666666-7777-4888-8999-000000000000
```

## The script

```javascript
// Plans a journey, registers it for a user, reads its status and follows its events.
//
//   API_KEY=YOUR_API_KEY PLATFORM=whatsapp CHANNEL_ID=YOUR_CHANNEL_ID USER_CHANNEL_ID=447700900123 \
//     node register-and-follow.mjs
//
// Needs Node.js 22 or later. Uses the test environment unless ENVIRONMENT=production.
// If you use Journey Alerts' messaging, in production the user is messaged about the
// journey, so give your own address.

const { API_KEY, PLATFORM, CHANNEL_ID, USER_CHANNEL_ID } = process.env;
if (!API_KEY || !PLATFORM || !CHANNEL_ID || !USER_CHANNEL_ID) {
  console.error("Set API_KEY, PLATFORM, CHANNEL_ID and USER_CHANNEL_ID.");
  process.exit(1);
}
const production = process.env.ENVIRONMENT === "production";
const REGION = (process.env.REGION ?? "gb").toLowerCase();
const FROM = process.env.FROM ?? "rail:COVNTRY";
const TO = process.env.TO ?? "rail:BHAMNWS";

const prefix = production ? "" : "staging-";
const GRAPHQL = `https://${prefix}client-api.journey-alerts.com/graphql`;
const PLANNER = `https://planner.${prefix}client-api.journey-alerts.com/otp/${REGION}/gtfs/v1`;
const EVENTS_HOST = `events.${prefix}client-api.journey-alerts.com`;

/** Sends a GraphQL request and returns its data, or stops with the error. */
async function request(url, query, variables = {}, attempt = 1) {
  const response = await fetch(url, {
    method: "POST",
    headers: { "Content-Type": "application/json", Authorization: `Bearer ${API_KEY}` },
    body: JSON.stringify({ query, variables }),
    signal: AbortSignal.timeout(30_000),      // give up on a request after 30 seconds
  });
  const body = await response.json();
  // A failure that is worth trying again: wait a little longer each time. A mutation
  // is not repeated, because the first attempt may have worked.
  const temporary = response.status === 502 || (body.errors ?? []).some((error) => error.errorType === "UPSTREAM_UNAVAILABLE");
  const repeatable = !query.trimStart().startsWith("mutation");
  if (temporary && repeatable && attempt < 3) {
    await new Promise((resolve) => setTimeout(resolve, attempt * 2000));
    return request(url, query, variables, attempt + 1);
  }
  if (response.status !== 200 || body.errors) {
    throw new Error(`Request failed (HTTP ${response.status}): ${JSON.stringify(body.errors ?? body)}`);
  }
  return body.data;
}

// --- 1. Check the key -------------------------------------------------------------------

const { apiClient } = await request(GRAPHQL, "{ apiClient { keyId channels { platform channelId } eventsChannel } }");
console.log(`1. Key ${apiClient.keyId} accepted. Events channel: ${apiClient.eventsChannel}`);
if (!apiClient.channels.some((c) => c.platform === PLATFORM && c.channelId === CHANNEL_ID)) {
  throw new Error(`This key cannot register journeys on ${PLATFORM} / ${CHANNEL_ID}.`);
}

// --- 2. Subscribe to events, before registering, so that none is missed ------------------

const authorization = { host: EVENTS_HOST, Authorization: `Bearer ${API_KEY}` };
const seen = new Set();

function subscribe() {
  const header = Buffer.from(JSON.stringify(authorization)).toString("base64url");
  const socket = new WebSocket(`wss://${EVENTS_HOST}/event/realtime`, ["aws-appsync-event-ws", `header-${header}`]);
  let watchdog;
  const heard = () => {
    clearTimeout(watchdog);
    watchdog = setTimeout(() => socket.close(), 150_000);      // no keep-alive: reconnect
  };
  return new Promise((resolve) => {
    socket.onopen = () => socket.send(JSON.stringify({ type: "connection_init" }));
    socket.onmessage = ({ data }) => {
      heard();
      const message = JSON.parse(data);
      if (message.type === "connection_ack") {
        socket.send(JSON.stringify({ type: "subscribe", id: "all-journeys", channel: `${apiClient.eventsChannel}/*`, authorization }));
      } else if (message.type === "subscribe_success") {
        resolve();
      } else if (message.type === "data") {
        const event = JSON.parse(message.event);
        if (seen.has(event.id)) return;
        seen.add(event.id);
        const detail = event.detail;
        const late = detail.originDepartureVariation > 0 ? `, ${detail.originDepartureVariation} minute(s) late` : "";
        const id = detail.journeyId ?? detail.trigger?.journeyId;
        console.log(`   EVENT ${event.time}  ${event["detail-type"]}  ${id}${late}`);
      } else if (message.type === "connection_error" || message.type === "subscribe_error") {
        console.error("   Events refused:", JSON.stringify(message.errors));
      }
    };
    socket.onclose = () => {
      clearTimeout(watchdog);
      setTimeout(subscribe, 5000);
    };
  });
}
await subscribe();
console.log("2. Subscribed to events.");

// --- 3. Plan the journey ------------------------------------------------------------------

const inHalfAnHour = new Date(Date.now() + 30 * 60 * 1000).toISOString();
const plan = await request(
  PLANNER,
  `query ($from: String!, $to: String!, $when: OffsetDateTime!) {
    planConnection(
      origin: { location: { stopLocation: { stopLocationId: $from } } }
      destination: { location: { stopLocation: { stopLocationId: $to } } }
      dateTime: { earliestDeparture: $when }
      first: 1
      modes: { transitOnly: true }
    ) {
      edges { node { legs {
        id mode transitLeg
        start { scheduledTime }
        end { scheduledTime }
        from { stop { gtfsId name } }
        to { stop { gtfsId name } }
        trip { gtfsId }
        route { gtfsId }
      } } }
    }
  }`,
  { from: FROM, to: TO, when: inHalfAnHour },
);
const itinerary = plan.planConnection.edges[0]?.node;
if (!itinerary) throw new Error(`The planner found no journey from ${FROM} to ${TO}.`);
const legs = itinerary.legs.filter((leg) => leg.transitLeg);      // leave walking out
console.log("3. Planned:");
for (const leg of legs) {
  console.log(`   ${leg.mode}  ${leg.from.stop.name} ${leg.start.scheduledTime} -> ${leg.to.stop.name} ${leg.end.scheduledTime}`);
}

// --- 4. Register it -----------------------------------------------------------------------

const journey = {
  version: "2.1",
  region: REGION.toUpperCase(),
  service: legs.map((leg) => ({
    mode: leg.mode,
    originCode: leg.from.stop.gtfsId,
    originName: leg.from.stop.name,
    originCodeType: "GTFS",
    destinationCode: leg.to.stop.gtfsId,
    destinationName: leg.to.stop.name,
    destinationCodeType: "GTFS",
    isdeparture: true,
    isoutbound: true,
    schedule: [
      {
        time: leg.start.scheduledTime,
        originCode: leg.from.stop.gtfsId,
        originCodeType: "GTFS",
        destinationCode: leg.to.stop.gtfsId,
        destinationCodeType: "GTFS",
        // A free-form field: a string containing JSON, whose values are all strings.
        customData: JSON.stringify({
          legId: leg.id,
          tripId: leg.trip.gtfsId,
          legReference: leg.trip.gtfsId,
          routeId: leg.route.gtfsId,
        }),
      },
    ],
  })),
};
const { createJourney: legIds } = await request(
  GRAPHQL,
  `mutation ($platform: String!, $channelId: String!, $userChannelId: String!, $journey: JourneyServiceObjectInput!) {
    createJourney(platform: $platform, channelId: $channelId, userChannelId: $userChannelId, journey: $journey)
  }`,
  { platform: PLATFORM, channelId: CHANNEL_ID, userChannelId: USER_CHANNEL_ID, journey },
);
if (legIds.length === 0) throw new Error("Nothing was registered.");
console.log(`4. Registered. Leg ids:\n   ${legIds.join("\n   ")}`);

// --- 5. Read its live status --------------------------------------------------------------

// A leg id is the journey id, a "|", and the leg's own part. The journey id, with the
// id of the user the journey is for, reads the status of every leg at once.
const { journey: registeredLeg } = await request(GRAPHQL, "query ($id: ID!) { journey(journeyId: $id) { userId } }", { id: legIds[0] });
const { journeyStatus } = await request(
  GRAPHQL,
  `query ($journeyId: ID!, $userId: ID) {
    journeyStatus(journeyId: $journeyId, userId: $userId) {
      journeyId tripId
      originDepartureTime originEstimatedDepartureTime originDepartureVariation originCancelled
      destinationArrivalTime destinationEstimatedArrivalTime destinationArrivalVariation destinationCancelled
    }
  }`,
  { journeyId: legIds[0].split("|")[0], userId: registeredLeg.userId },
);
console.log("5. Live status:");
for (const status of journeyStatus) {
  const state = status.originCancelled ? "CANCELLED" : status.originDepartureVariation > 0 ? `${status.originDepartureVariation} minute(s) late` : "on time";
  console.log(`   ${status.tripId}  departs ${status.originEstimatedDepartureTime}, arrives ${status.destinationEstimatedArrivalTime}: ${state}`);
}

// --- 6. Follow it -------------------------------------------------------------------------

console.log("6. Waiting for events. Press Ctrl+C to stop.");
```

## Where to go next

- The [API reference](../reference/README.md) describes every operation and field.
- [Errors and limits](../reference/errors-and-limits.md) lists what can go wrong and the limits on requests.
- The [ticket desk demo](../examples/ticket-desk/README.md) is a fuller worked example: a web app for your own machine that registers journeys and shows their events.
- [Building notifications from events](building-notifications.md) shows what to do with the events once they arrive.
- [Running in production](running-in-production.md) covers keys for a service, queueing and volume.
- For help, contact api-support@journey-alerts.com.
