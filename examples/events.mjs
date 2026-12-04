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
