# Step 7: Run the complete example

This page runs one program that performs every step of the guide in order: it checks the API key, plans a journey, registers it, reads its status, and receives its events. The program is [`examples/register-and-follow.mjs`](../examples/register-and-follow.mjs), and needs Node.js 22 or later and nothing else.

**On this page**

- [What the program does](#what-the-program-does)
- [Before you begin](#before-you-begin)
- [Run the program](#run-the-program)
- [Configuration](#configuration)
- [Sample output](#sample-output)
- [Source code](#source-code)
- [Next steps](#next-steps)

> [!NOTE]
> The sample output on this page was produced for the 09:06 from Coventry to Birmingham New Street on 3 December 2026. When you run the program, it plans a journey from the current time, so your output shows other times and identifiers. See [About the examples](README.md#about-the-examples).

## What the program does

```mermaid
sequenceDiagram
    participant S as The program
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
    loop Until you stop it (production only)
        E-->>S: Events for the journey
    end
```

1. It reads `apiClient` and chooses the platform and channel to register on.
2. It subscribes to your events before registering, so that no event is missed.
3. It plans a journey leaving in thirty minutes or later, and takes the first itinerary. Itineraries are in order of expected departure; see [How results are ordered](03-finding-a-journey.md#how-results-are-ordered).
4. It registers the journey with the planner's ids for each leg.
5. It reads the status of every leg, to confirm that each is matched to a service.
6. In production, it prints each event as it arrives. In the test environment, journeys are not monitored, so it stops after the status.

To perform the same steps in a browser, for journeys you choose, with each request, response and event shown in full, run the [ticket desk demo](../examples/ticket-desk/README.md).

## Before you begin

- Node.js 22 or later.
- An API key that can register journeys. Unless you choose another platform, the program registers on the events-only platform, `crm`, and no one is messaged.
- A copy of this repository.

## Run the program

From the root of the repository:

```bash
export API_KEY=YOUR_API_KEY
node examples/register-and-follow.mjs
```

The key's prefix selects the environment: a key that begins `ja_test_` uses the test environment, and one that begins `ja_live_` uses production.

The program registers a real journey. To stop the program, press Ctrl+C. The journey stays registered: to remove it, call `deleteJourney` with one of the leg ids the program printed. See [Remove a journey](06-managing-journeys.md#remove-a-journey).

> [!WARNING]
> On a messaging platform in production, the person whose address you give as `USER_CHANNEL_ID` is messaged about the journey. Give your own address.

## Configuration

Only `API_KEY` is required.

| Variable | Default | Description |
|----------|---------|-------------|
| `API_KEY` | None | Your API key. Its prefix selects the environment |
| `PLATFORM`, `CHANNEL_ID` | Selected from the key | The platform and channel pair to register on. When they are not set, the program uses the events-only pair, `crm`, which every key that registers journeys has. Set them to register on a messaging platform instead |
| `USER_CHANNEL_ID` | `customer-0001` on the events-only platform; none otherwise | Who the journey is for. On the events-only platform, an identifier of your own for your customer. On a messaging platform, the person's address on that platform, such as a mobile number with its country code; required |
| `REGION` | `gb` | The region's code |
| `FROM`, `TO` | `rail:COVNTRY`, `rail:BHAMNWS` | The stop ids of the start and end of the journey |

## Sample output

In production, on the events-only platform:

```text
1. Key AbCdEfGhIjKl accepted (production environment). Events channel: /journeys/0b0f8a52-6c1e-4f43-9a55-3d6f0c1f7a01
   Registering on crm / YOUR_CHANNEL_ID for customer-0001.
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

In the test environment, the program stops after the status:

```text
1. Key AbCdEfGhIjKl accepted (test environment). Events channel: /journeys/0b0f8a52-6c1e-4f43-9a55-3d6f0c1f7a01
   Registering on crm / YOUR_CHANNEL_ID for customer-0001.
2. Subscribed to events.
3. Planned:
   RAIL  Coventry 2026-12-03T09:06:00Z -> Birmingham New Street 2026-12-03T09:27:00Z
4. Registered. Leg ids:
   11111111-2222-4333-8444-555555555555|66666666-7777-4888-8999-000000000000
5. Live status:
   GB|rail:W33945_P_2026-05-18_2026-12-11  departs 2026-12-03T09:06:00+00:00, arrives 2026-12-03T09:27:00+00:00: on time
6. Done. The test environment does not monitor journeys, so no events arrive.
```

When the planned service is running late, the plan shows its expected departure beside the scheduled one, for example `Coventry 2026-12-03T17:06:00Z (expected 2026-12-03T17:11:00Z)`.

## Source code

This is the whole of [`examples/register-and-follow.mjs`](../examples/register-and-follow.mjs).

<!-- embed: examples/register-and-follow.mjs -->
```javascript
// Plans a journey, registers it for a user, reads its status and follows its events.
//
//   API_KEY=YOUR_API_KEY node register-and-follow.mjs
//
// Needs Node.js 22 or later. The key chooses the environment: a key that begins ja_test_
// uses the test environment, and one that begins ja_live_ uses production.
//
// The platform and channel come from the key: its events-only pair (crm) if it has one,
// otherwise its only pair. Set PLATFORM and CHANNEL_ID to choose another. USER_CHANNEL_ID
// is who the journey is for: on the events-only platform, an identifier of your own (the
// default is customer-0001); on a messaging platform, the person's address there. On a
// messaging platform in production, that person is messaged, so give your own address.

const { API_KEY } = process.env;
if (!/^ja_(test|live)_/.test(API_KEY ?? "")) {
  console.error("Set API_KEY to your Journey Alerts API key. It begins ja_test_ or ja_live_.");
  process.exit(1);
}
const production = API_KEY.startsWith("ja_live_");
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
  // is not repeated, because the first attempt may have worked. A journey planner
  // response that is too large (RESPONSE_TOO_LARGE) would fail again, so is not retried.
  const temporary = response.status === 500 || (body.errors ?? []).some((error) => (error.errorType ?? error.extensions?.code) === "UPSTREAM_UNAVAILABLE");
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
console.log(`1. Key ${apiClient.keyId} accepted (${production ? "production" : "test"} environment). Events channel: ${apiClient.eventsChannel}`);

// The platform and channel to register on: one of the pairs the key was given.
const pairs = apiClient.channels;
const chosen = process.env.PLATFORM || process.env.CHANNEL_ID
  ? pairs.find((c) => (!process.env.PLATFORM || c.platform === process.env.PLATFORM) && (!process.env.CHANNEL_ID || c.channelId === process.env.CHANNEL_ID))
  : pairs.find((c) => c.platform === "crm") ?? (pairs.length === 1 ? pairs[0] : undefined);
if (!chosen) {
  throw new Error(`Set PLATFORM and CHANNEL_ID to one of this key's pairs: ${pairs.map((c) => `${c.platform} / ${c.channelId}`).join(", ") || "none"}.`);
}
const PLATFORM = chosen.platform;
const CHANNEL_ID = chosen.channelId;
const USER_CHANNEL_ID = process.env.USER_CHANNEL_ID ?? (PLATFORM === "crm" ? "customer-0001" : undefined);
if (!USER_CHANNEL_ID) throw new Error(`Set USER_CHANNEL_ID to the address on ${PLATFORM} of the person to message.`);
console.log(`   Registering on ${PLATFORM} / ${CHANNEL_ID} for ${USER_CHANNEL_ID}.`);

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
        // A refused key or channel is refused again: stop instead of reconnecting.
        if (message.errors?.some((error) => error.errorType === "UnauthorizedException")) process.exit(1);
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
        start { scheduledTime estimated { time } }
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
// Itineraries come in order of expected departure. A delayed service scheduled before the
// time asked for can come first: it is still expected to leave after that time.
const itinerary = plan.planConnection.edges[0]?.node;
if (!itinerary) throw new Error(`The planner found no journey from ${FROM} to ${TO}.`);
const legs = itinerary.legs.filter((leg) => leg.transitLeg);      // leave walking out
console.log("3. Planned:");
for (const leg of legs) {
  const expected = leg.start.estimated && leg.start.estimated.time !== leg.start.scheduledTime ? ` (expected ${leg.start.estimated.time})` : "";
  console.log(`   ${leg.mode}  ${leg.from.stop.name} ${leg.start.scheduledTime}${expected} -> ${leg.to.stop.name} ${leg.end.scheduledTime}`);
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

if (production) {
  console.log("6. Waiting for events. Press Ctrl+C to stop.");
} else {
  // Journeys registered in the test environment are not monitored, so no events arrive.
  console.log("6. Done. The test environment does not monitor journeys, so no events arrive.");
  process.exit(0);
}
```

## Next steps

- [Build notifications from events](building-notifications.md): decide which events to forward to your users, and how to word them.
- [Run in production](running-in-production.md): API keys for a service, reliable event delivery, and a go-live checklist.
- [API reference](../reference/README.md): every operation, type, event and error.
- [Ticket desk demo](../examples/ticket-desk/README.md): a fuller reference implementation, in a web application.
- For help, contact api-support@journey-alerts.com.
