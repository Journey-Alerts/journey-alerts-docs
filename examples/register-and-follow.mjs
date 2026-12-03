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
