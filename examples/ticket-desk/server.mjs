// Ticket desk: a local demo of the Journey Alerts Client API.
//
// It pretends to be a ticket retailer. You search for a journey, "sell" a ticket for it,
// and the desk registers the journey with Journey Alerts and shows every event that comes
// back, beside every request it made to get there.
//
//   cp .env.example .env      (then put your API key in .env)
//   node server.mjs
//   open http://127.0.0.1:8787
//
// Needs Node.js 22 or later and nothing else. README.md in this folder has the details.
//
// How it is put together:
//
//   your browser  <-->  this server (127.0.0.1 only)  <-->  Journey Alerts
//
// The API key stays in this server. The browser never sees it: it talks to the small
// `/api/...` routes at the bottom of this file, and receives events over a stream.
// Each section below matches a step of the integration guide (../../guides).

import { createServer } from "node:http";
import { existsSync, mkdirSync, readFileSync, statSync, writeFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { notificationFor } from "../notifications.mjs";

if (typeof WebSocket === "undefined" || typeof fetch === "undefined") {
  console.error("The ticket desk needs Node.js 22 or later.");
  process.exit(1);
}

const HERE = path.dirname(fileURLToPath(import.meta.url));
const PUBLIC = path.join(HERE, "public");
const DATA = path.join(HERE, ".data");
const SAMPLES = path.join(HERE, "..", "events");

// --- Settings -----------------------------------------------------------------------------

loadEnv(path.join(HERE, ".env"));

const API_KEY = (process.env.API_KEY || "").trim();
const REGION = (process.env.REGION || "gb").trim().toLowerCase();
const PORT = Number(process.env.PORT || 8787);
const HOST = "127.0.0.1"; // this machine only. Do not change it: the desk has no sign-in.
/** Kinds of transport to keep to, for example RAIL or RAIL,SUBWAY. Empty means all. */
const MODES = (process.env.MODES || "").split(",").map((mode) => mode.trim().toUpperCase()).filter(Boolean);

// The key says which environment it belongs to: ja_test_ or ja_live_.
const ENVIRONMENT = API_KEY.startsWith("ja_live_") ? "production" : "test";
const prefix = ENVIRONMENT === "production" ? "" : "staging-";
const GRAPHQL = `https://${prefix}client-api.journey-alerts.com/graphql`;
const PLANNER = `https://planner.${prefix}client-api.journey-alerts.com/otp/${REGION}/gtfs/v1`;
const EVENTS_HOST = `events.${prefix}client-api.journey-alerts.com`;
const SESSION = path.join(DATA, `session-${ENVIRONMENT}-${REGION}.json`);

/** What each kind of event means, in a few words. The full list is in the Events API reference. */
const MOMENTS = {
  journeycreate: "The journey has been registered.",
  journeyupdate: "The journey's notification settings changed.",
  journeysummary: "About two hours before departure: a first look at the journey.",
  journeydepart: "About half an hour before departure.",
  legdepart: "About five minutes before this leg leaves.",
  legdeparted: "This leg has left.",
  journeydeparted_5: "A few minutes after the journey started.",
  legupdate: "A check while the passenger is on the way.",
  legarriving: "About fifteen minutes before this leg arrives.",
  legarrive: "About three minutes before this leg arrives.",
  journeyarrive: "This leg has arrived.",
  journeyarrived_2: "A couple of minutes after the journey ended.",
  journeyarrived_10: "About ten minutes after the journey ended.",
  legdepart_realtime: "Something changed before departure.",
  legdepart_realtime_cancellation: "The service was cancelled before it left.",
  legupdate_realtime: "Something changed during the journey.",
  legupdate_realtime_cancellation: "The service was cancelled during the journey.",
  realtime_update: "A cancellation, or the reason for one, on a leg that is not the next to leave.",
};

/** Recordings of real events, from ../events, to play when there are no live ones. */
const RECORDINGS = {
  delayed: { file: "delayed-journey.json", title: "A service that runs late", timeZone: "Europe/London" },
  cancelled: { file: "cancelled-journey.json", title: "A service that is cancelled", timeZone: "Europe/London" },
};

// --- State --------------------------------------------------------------------------------

const journeys = new Map(); // the tickets sold on this desk, by journey id
const options = new Map(); // the journeys last offered, by a short-lived id
const stopSearches = new Map(); // recent stop searches, so that typing costs fewer requests
const browsers = new Set(); // open pages, each receiving the stream
const seen = new Set(); // ids of events already handled
const traces = []; // the last requests and events, for the API log
let client = null; // what apiClient said about the key
let pair = null; // the platform and channel journeys are registered on
let timeZone = process.env.TIMEZONE || ""; // the region's time zone
let problem = ""; // why the desk is not ready, if it is not
let listening = false; // true while subscribed to events
let retrySeconds = 1;
let refused = false; // true once the Events API has refused the key

loadSession();

function loadEnv(file) {
  if (!existsSync(file)) return;
  for (const line of readFileSync(file, "utf8").split("\n")) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith("#") || !trimmed.includes("=")) continue;
    const index = trimmed.indexOf("=");
    const key = trimmed.slice(0, index).trim();
    let value = trimmed.slice(index + 1).trim();
    if ((value.startsWith('"') && value.endsWith('"')) || (value.startsWith("'") && value.endsWith("'"))) value = value.slice(1, -1);
    if (process.env[key] === undefined) process.env[key] = value;
  }
}

function loadSession() {
  if (!existsSync(SESSION)) return;
  try {
    for (const journey of JSON.parse(readFileSync(SESSION, "utf8"))) {
      if (journey?.journeyId) journeys.set(journey.journeyId, journey);
    }
  } catch {
    console.error("Could not read the saved tickets. Starting with none.");
  }
}

/** Tickets are kept in .data/, which is not committed, so that a restart does not lose them. */
function saveSession() {
  mkdirSync(DATA, { recursive: true });
  writeFileSync(SESSION, JSON.stringify([...journeys.values()].filter((journey) => !journey.recording), null, 2));
}

function status() {
  return {
    ready: Boolean(client && pair && timeZone && !problem),
    problem,
    environment: ENVIRONMENT,
    monitored: ENVIRONMENT === "production",
    region: REGION.toUpperCase(),
    timeZone: timeZone || Intl.DateTimeFormat().resolvedOptions().timeZone,
    modes: MODES,
    platform: pair?.platform ?? null,
    messaging: Boolean(pair && pair.platform !== "crm"),
    listening,
    recordings: Object.entries(RECORDINGS).map(([id, recording]) => ({ id, title: recording.title })),
  };
}

// --- The API log --------------------------------------------------------------------------

/** Takes the API key out of anything that is about to be shown or stored. */
function redact(value) {
  if (typeof value === "string") return value.replace(/ja_(live|test)_[A-Za-z0-9_-]+/g, "ja_$1_…");
  if (Array.isArray(value)) return value.map(redact);
  if (value && typeof value === "object") return Object.fromEntries(Object.entries(value).map(([key, item]) => [key, redact(item)]));
  return value;
}

function record(trace) {
  const entry = { id: crypto.randomUUID(), at: new Date().toISOString(), ...redact(trace) };
  traces.push(entry);
  if (traces.length > 200) traces.shift();
  broadcast({ type: "trace", trace: entry });
  return entry;
}

function broadcast(message) {
  const line = `data: ${JSON.stringify(message)}\n\n`;
  for (const browser of browsers) browser.write(line);
}

// --- Calling the GraphQL API and the journey planner API ----------------------------------

/** An error from Journey Alerts, as a sentence. The codes are in the reference: Errors and limits. */
function plainError(httpStatus, body) {
  const error = body?.errors?.[0];
  const code = error?.errorType || error?.extensions?.code;
  if (httpStatus === 401 || code === "UnauthorizedException" || code === "UNAUTHENTICATED") return "The API key was not accepted.";
  if (code === "FORBIDDEN") return "This key is not allowed to register journeys on that platform and channel.";
  if (code === "RATE_LIMITED" || httpStatus === 429) return "Too many requests this minute. Wait a moment, then try again.";
  if (code === "NOT_FOUND") return error?.message || "Journey Alerts could not find that.";
  if (code === "RESPONSE_TOO_LARGE") return "The journey planner's response was too large. Search a shorter period, or for fewer journeys.";
  if (httpStatus === 502 || code === "UPSTREAM_UNAVAILABLE") return "Journey Alerts did not answer in time. Try again.";
  if (error?.message && error.message.length < 240) return error.message;
  return "Journey Alerts could not complete that step.";
}

/**
 * Sends one GraphQL request and returns its data. Both APIs take the same kind of request:
 * a POST with a JSON body, and the key in the Authorization header.
 *
 * A query that fails for a passing reason is tried again. A mutation never is, because the
 * first attempt may have worked.
 */
async function graphql(url, query, variables, label, attempt = 1) {
  const endpoint = url === PLANNER ? "Journey planner" : "GraphQL API";
  const host = new URL(url).host;
  const started = Date.now();
  const headers = { "Content-Type": "application/json", Authorization: `Bearer ${API_KEY}` };
  const request = variables === undefined ? { query } : { query, variables };
  let response;
  let body;
  try {
    response = await fetch(url, { method: "POST", headers, body: JSON.stringify(request), signal: AbortSignal.timeout(30_000) });
    const text = await response.text();
    try {
      body = JSON.parse(text);
    } catch {
      body = text;
    }
  } catch (error) {
    record({ kind: "request", label, endpoint, host, ok: false, ms: Date.now() - started, headers, request, response: error.message });
    throw new Error("Journey Alerts did not answer in time. Try again.");
  }
  const ok = response.status === 200 && body && typeof body === "object" && !body.errors;
  record({ kind: "request", label, endpoint, host, ok, httpStatus: response.status, ms: Date.now() - started, headers, request, response: body });
  if (ok) return body.data;

  const errors = body && typeof body === "object" ? body.errors ?? [] : [];
  // RESPONSE_TOO_LARGE, also status 502, would fail again, so only these are retried.
  const passing = response.status === 500 || errors.some((error) => (error.errorType ?? error.extensions?.code) === "UPSTREAM_UNAVAILABLE");
  const repeatable = !query.trimStart().startsWith("mutation");
  if (passing && repeatable && attempt < 3) {
    await new Promise((resolve) => setTimeout(resolve, attempt * 2000));
    return graphql(url, query, variables, label, attempt + 1);
  }
  const failure = new Error(plainError(response.status, body && typeof body === "object" ? body : {}));
  failure.code = errors[0]?.errorType ?? errors[0]?.extensions?.code;
  throw failure;
}

// --- Step 1 of the guide: check the key ---------------------------------------------------

async function start() {
  if (!API_KEY) {
    problem = "Add your API key to examples/ticket-desk/.env, then restart the desk.";
    return;
  }
  if (!/^ja_(test|live)_/.test(API_KEY)) {
    problem = "That does not look like a Journey Alerts API key. A key begins ja_test_ or ja_live_.";
    return;
  }
  try {
    const data = await graphql(GRAPHQL, "{ apiClient { keyId clientId channels { platform channelId } eventsChannel } }", undefined, "Check the key");
    client = data.apiClient;
    pair = choosePair(client.channels ?? []);
    if (!timeZone) timeZone = await regionTimeZone();
    console.log(`Key ${client.keyId} accepted: ${ENVIRONMENT} environment, region ${REGION.toUpperCase()} (${timeZone}), platform ${pair.platform}.`);
    if (ENVIRONMENT === "test") console.log("The test environment does not monitor journeys, so no live events will arrive. Play a recording to see some.");
    connectEvents();
  } catch (error) {
    problem = error.message;
  }
}

/**
 * The platform and channel to register journeys on. A key can only use the pairs it was
 * given. PLATFORM and CHANNEL_ID choose one. Without them the desk takes the events-only
 * pair (crm) if the key has one, and otherwise the key's only pair.
 */
function choosePair(pairs) {
  const list = pairs.map((item) => `${item.platform} / ${item.channelId}`).join(", ") || "none";
  const { PLATFORM, CHANNEL_ID } = process.env;
  if (PLATFORM || CHANNEL_ID) {
    const match = pairs.find((item) => (!PLATFORM || item.platform === PLATFORM) && (!CHANNEL_ID || item.channelId === CHANNEL_ID));
    if (!match) throw new Error(`This key cannot use the platform and channel in .env. It allows: ${list}.`);
    return match;
  }
  const eventsOnly = pairs.find((item) => item.platform === "crm");
  if (eventsOnly) return eventsOnly;
  if (pairs.length === 1) return pairs[0];
  if (pairs.length === 0) throw new Error("This key has no platform and channel, so it cannot register journeys. Ask for one that has.");
  throw new Error(`This key has several platforms and channels. Set PLATFORM and CHANNEL_ID in .env to one of: ${list}.`);
}

/**
 * The time zone the region's timetable is in, so that "09:06" means 09:06 there. The
 * planner knows: every operator in its timetable has one. (This query is not in our
 * reference. The planner is a standard OpenTripPlanner API, and its own reference has it.)
 */
async function regionTimeZone() {
  const data = await graphql(PLANNER, "{ feeds { agencies { timezone } } }", undefined, "Find the region's time zone");
  const counts = new Map();
  for (const feed of data.feeds ?? []) for (const agency of feed.agencies ?? []) counts.set(agency.timezone, (counts.get(agency.timezone) ?? 0) + 1);
  const [most] = [...counts.entries()].sort((a, b) => b[1] - a[1])[0] ?? [];
  if (!most) throw new Error(`The journey planner for ${REGION.toUpperCase()} did not say which time zone it uses. Set TIMEZONE in .env.`);
  return most;
}

// --- Step 3 of the guide: find a journey --------------------------------------------------

const MODE_ORDER = ["RAIL", "SUBWAY", "TRAM", "MONORAIL", "FERRY", "COACH", "BUS"];
const modeRank = (mode) => (MODE_ORDER.includes(mode) ? MODE_ORDER.indexOf(mode) : MODE_ORDER.length);

/**
 * Searches for stops by name. Where a stop is one of several platforms or stands of a
 * station, the station is offered once in place of each of them. A plan can start or end
 * at either: both have an id of the same form.
 */
async function searchStops(text) {
  const key = text.toLowerCase();
  const cached = stopSearches.get(key);
  if (cached && Date.now() - cached.at < 10 * 60 * 1000) return cached.places;

  const data = await graphql(
    PLANNER,
    `query ($name: String!) {
      stops(name: $name) { gtfsId name code vehicleMode parentStation { gtfsId name } }
    }`,
    { name: text },
    "Search for stops",
  );
  const places = new Map();
  for (const stop of data.stops ?? []) {
    if (MODES.length && !MODES.includes(stop.vehicleMode)) continue;
    const station = stop.parentStation;
    const id = station?.gtfsId ?? stop.gtfsId;
    const place = places.get(id) ?? { id, name: station?.name ?? stop.name, code: station ? null : stop.code, modes: new Set() };
    if (stop.vehicleMode) place.modes.add(stop.vehicleMode);
    places.set(id, place);
  }
  // Best matches first: names that start with the text, stations before bus stops, then
  // the shortest name.
  const starts = (place) => (place.name.toLowerCase().startsWith(key) ? 0 : 1);
  const bestMode = (place) => Math.min(MODE_ORDER.length, ...[...place.modes].map(modeRank));
  const found = [...places.values()]
    .sort((a, b) => starts(a) - starts(b) || bestMode(a) - bestMode(b) || a.name.length - b.name.length || a.name.localeCompare(b.name))
    .slice(0, 10)
    .map((place) => ({ id: place.id, name: place.name, code: place.code || null, modes: [...place.modes].sort((a, b) => modeRank(a) - modeRank(b)) }));
  stopSearches.set(key, { at: Date.now(), places: found });
  return found;
}

/** "2026-12-03T09:00", meant as a time on the clock in the region, as a moment in time. */
function localToIso(local) {
  const match = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})$/.exec(local || "");
  if (!match) throw new Error("Choose a date and time.");
  const [, year, month, day, hour, minute] = match.map(Number);
  const guess = Date.UTC(year, month - 1, day, hour, minute);
  const parts = Object.fromEntries(
    new Intl.DateTimeFormat("en-GB", { timeZone, hourCycle: "h23", year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", second: "2-digit" })
      .formatToParts(new Date(guess))
      .map((part) => [part.type, part.value]),
  );
  const asUtc = Date.UTC(Number(parts.year), Number(parts.month) - 1, Number(parts.day), Number(parts.hour), Number(parts.minute), Number(parts.second));
  return new Date(guess - (asUtc - guess)).toISOString();
}

/** Plans journeys between two stops, leaving at or after a time (the guide's option A). */
async function findJourneys(fromId, toId, whenLocal) {
  if (!fromId || !toId) throw new Error("Choose both stops from the list.");
  if (fromId === toId) throw new Error("Choose two different stops.");
  const data = await graphql(
    PLANNER,
    `query ($from: String!, $to: String!, $when: OffsetDateTime!, $modes: [PlanTransitModePreferenceInput!]) {
      planConnection(
        origin: { location: { stopLocation: { stopLocationId: $from } } }
        destination: { location: { stopLocation: { stopLocationId: $to } } }
        dateTime: { earliestDeparture: $when }
        first: 5
        searchWindow: "PT8H"
        modes: { transitOnly: true, transit: { transit: $modes } }
      ) {
        edges { node { legs {
          id mode transitLeg
          start { scheduledTime estimated { time } }
          end { scheduledTime estimated { time } }
          from { stop { gtfsId name } }
          to { stop { gtfsId name } }
          headsign
          trip { gtfsId tripHeadsign }
          route { gtfsId shortName agency { name } }
        } } }
      }
    }`,
    { from: fromId, to: toId, when: localToIso(whenLocal), modes: MODES.length ? MODES.map((mode) => ({ mode })) : null },
    "Plan journeys",
  );

  const now = Date.now();
  for (const [id, option] of options) if (now - option.at > 20 * 60 * 1000) options.delete(id);

  const results = [];
  for (const edge of data.planConnection?.edges ?? []) {
    // Only the legs made on a service are registered. Walking between them is not.
    const legs = (edge.node?.legs ?? []).filter((leg) => leg.transitLeg && leg.from?.stop && leg.to?.stop && leg.trip?.gtfsId);
    if (!legs.length) continue;
    const id = crypto.randomUUID();
    const summary = {
      id,
      from: legs[0].from.stop.name,
      to: legs.at(-1).to.stop.name,
      depart: legs[0].start.scheduledTime,
      arrive: legs.at(-1).end.scheduledTime,
      // Live information, where the planner has it. Results come in order of expected
      // departure, so a delayed service scheduled before the time asked for can come first.
      expectedDepart: legs[0].start.estimated?.time || null,
      operator: [...new Set(legs.map((leg) => leg.route?.agency?.name).filter(Boolean))].join(" · "),
      changes: legs.length - 1,
      legs: legs.map((leg) => ({
        depart: leg.start.scheduledTime,
        arrive: leg.end.scheduledTime,
        expectedDepart: leg.start.estimated?.time || null,
        expectedArrive: leg.end.estimated?.time || null,
        from: leg.from.stop.name,
        to: leg.to.stop.name,
        mode: leg.mode,
        line: leg.route?.shortName || "",
        headsign: leg.trip?.tripHeadsign || leg.headsign || leg.to.stop.name,
        operator: leg.route?.agency?.name || "",
      })),
    };
    options.set(id, { at: now, legs, summary });
    results.push(summary);
  }
  return results;
}

// --- Step 4 of the guide: register the journey --------------------------------------------

/** One leg of a plan, as an entry in the `service` list of a registration. */
function serviceEntry(leg) {
  const originCode = leg.from.stop.gtfsId;
  const destinationCode = leg.to.stop.gtfsId;
  return {
    mode: leg.mode,
    originCode,
    originName: leg.from.stop.name,
    originCodeType: "GTFS",
    destinationCode,
    destinationName: leg.to.stop.name,
    destinationCodeType: "GTFS",
    isdeparture: true,
    isoutbound: true,
    schedule: [
      {
        time: leg.start.scheduledTime,
        originCode,
        originCodeType: "GTFS",
        destinationCode,
        destinationCodeType: "GTFS",
        // The planner's ids, which tie the leg to its service.
        customData: JSON.stringify({
          legId: leg.id,
          tripId: leg.trip.gtfsId,
          legReference: leg.trip.gtfsId,
          ...(leg.route?.gtfsId ? { routeId: leg.route.gtfsId } : {}),
        }),
      },
    ],
  };
}

/**
 * Who the journey is for: `userChannelId`. On the events-only platform it is your own
 * identifier for your customer, and nobody is contacted. On a messaging platform it is
 * the person's address there, such as a phone number, and that person is messaged.
 */
function userChannelIdFor(passenger) {
  if (pair.platform !== "crm") {
    const address = passenger.replace(/[\s()+-]/g, "");
    if (!address) throw new Error("Enter the address to message, for example a mobile number with its country code.");
    return address;
  }
  const slug = passenger.normalize("NFKD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 40);
  if (!slug) throw new Error("Enter the passenger's name.");
  return `cust-${slug}`;
}

/** "Sells a ticket": registers the chosen journey, then checks what was registered. */
async function purchase(optionId, passengerName) {
  const option = options.get(optionId);
  if (!option) throw new Error("Those journeys have expired. Search again.");
  const passenger = String(passengerName || "").trim();
  if (!passenger || passenger.length > 80) throw new Error(pair.platform === "crm" ? "Enter the passenger's name." : "Enter the address to message.");
  const customerId = userChannelIdFor(passenger);
  const bookingRef = `TCK${Math.floor(100000 + Math.random() * 900000)}`;

  const created = await graphql(
    GRAPHQL,
    `mutation ($platform: String!, $channelId: String!, $userChannelId: String!, $journey: JourneyServiceObjectInput!) {
      createJourney(platform: $platform, channelId: $channelId, userChannelId: $userChannelId, journey: $journey)
    }`,
    {
      platform: pair.platform,
      channelId: pair.channelId,
      userChannelId: customerId,
      journey: {
        version: "2.1",
        region: REGION.toUpperCase(),
        customData: JSON.stringify({ bookingRef }), // your own values, returned with every event
        service: option.legs.map(serviceEntry),
      },
    },
    "Register the journey",
  );
  const legIds = created.createJourney ?? [];
  if (!legIds.length) throw new Error("The journey was not registered. Check the passenger details and try again.");
  const journeyId = legIds[0].split("|")[0];

  // Always check after registering: is each leg tied to a service, at the time you meant?
  let statuses = [];
  let userId = null;
  try {
    const registered = await graphql(GRAPHQL, `query ($id: ID!) { journey(journeyId: $id) { userId } }`, { id: legIds[0] }, "Read the registered journey");
    userId = registered.journey?.userId ?? null;
    if (userId) {
      const watched = await graphql(
        GRAPHQL,
        `query ($journeyId: ID!, $userId: ID) {
          journeyStatus(journeyId: $journeyId, userId: $userId) {
            journeyId
            tripId
            originDepartureTime
            destinationArrivalTime
            origin { name }
            destination { name }
            trigger { legIndex }
          }
        }`,
        { journeyId, userId },
        "Check the right service is followed",
      );
      statuses = [...(watched.journeyStatus ?? [])].sort((a, b) => (a.trigger?.legIndex ?? 0) - (b.trigger?.legIndex ?? 0));
    }
  } catch (error) {
    console.error("Registered, but the status could not be read:", error.message);
  }

  const journey = {
    journeyId,
    legIds,
    userId,
    passenger,
    customerId,
    bookingRef,
    from: statuses[0]?.origin?.name || option.summary.from,
    to: statuses.at(-1)?.destination?.name || option.summary.to,
    depart: statuses[0]?.originDepartureTime || option.summary.depart,
    arrive: statuses.at(-1)?.destinationArrivalTime || option.summary.arrive,
    operator: option.summary.operator,
    changes: option.summary.changes,
    matched: statuses.length > 0 && statuses.every((leg) => leg.tripId),
    legs: option.summary.legs.map((leg, index) => ({
      ...leg,
      index,
      legId: statuses.find((item) => (item.trigger?.legIndex ?? 0) === index)?.journeyId || null,
    })),
  };
  journeys.set(journeyId, journey);
  saveSession();
  broadcast({ type: "journey", journey: publicJourney(journey) });
  return publicJourney(journey);
}

function publicJourney(journey) {
  return {
    journeyId: journey.journeyId,
    legIds: journey.legIds,
    userId: journey.userId || null,
    muted: Boolean(journey.muted),
    recording: Boolean(journey.recording),
    timeZone: journey.timeZone || null,
    passenger: journey.passenger,
    customerId: journey.customerId,
    bookingRef: journey.bookingRef,
    from: journey.from,
    to: journey.to,
    depart: journey.depart,
    arrive: journey.arrive,
    operator: journey.operator,
    changes: journey.changes,
    matched: journey.matched,
    legs: journey.legs || [],
  };
}

// --- Step 5 of the guide: follow the journey ----------------------------------------------

/** An event, reduced to what the page shows. `passenger` is the sentence you might send. */
function describe(event, zone = timeZone) {
  const type = event["detail-type"];
  const updated = event.detail?._updated;
  return {
    id: type && updated ? `${type}:${updated}` : event.id,
    eventId: event.id,
    at: event.time,
    type,
    moment: MOMENTS[type] || "Journey Alerts sent an update.",
    passenger: notificationFor(event, zone), // ../notifications.mjs: Building notifications from events
    reason: event.detail?._updatedDiff?.[0]?._triggerReason || null,
    legIndex: Number.isInteger(event.detail?.trigger?.legIndex) ? event.detail.trigger.legIndex : null,
    legId: typeof event.detail?.journeyId === "string" && event.detail.journeyId.includes("|") ? event.detail.journeyId : null,
  };
}

/** Handles one event from the Events API (or, with `recording`, one from a sample file). */
function takeEvent(event, socketMessage, recording = null) {
  // The same event can be delivered twice. Its id says so.
  const duplicate = Boolean(!recording && event?.id && seen.has(event.id));
  if (event?.id && !recording) seen.add(event.id);
  record({
    kind: "event",
    label: `${event?.["detail-type"] || "Event"}${recording ? " (recording)" : ""}`,
    host: recording ? "A recording, not a live event" : EVENTS_HOST,
    ok: true,
    duplicate,
    socketMessage,
    event,
  });
  if (duplicate || !event?.id) return;
  // A leg's id is the journey's id, a "|", and the leg's own id.
  const journeyId = recording?.journeyId ?? String(event.detail?.journeyId || event.detail?.trigger?.journeyId || "").split("|")[0];
  if (!journeyId) return;
  broadcast({ type: "news", journeyId, item: { ...describe(event, recording?.timeZone), raw: event } });
}

/** Connects to the Events API and subscribes to every journey registered with this key's owner. */
function connectEvents() {
  if (!client?.eventsChannel) return;
  // The key goes in twice: in a subprotocol when connecting, and in each subscribe message.
  const authorization = { host: EVENTS_HOST, Authorization: `Bearer ${API_KEY}` };
  const header = Buffer.from(JSON.stringify(authorization)).toString("base64url");
  const socket = new WebSocket(`wss://${EVENTS_HOST}/event/realtime`, ["aws-appsync-event-ws", `header-${header}`]);
  let watchdog;
  // Keep-alives arrive about once a minute. If they stop, the connection has died quietly.
  const heard = () => {
    clearTimeout(watchdog);
    watchdog = setTimeout(() => socket.close(), 150_000);
  };
  const log = (label, ok, request, response) => record({ kind: "request", label, endpoint: "Events", host: EVENTS_HOST, ok, request, response });
  const send = (frame) => {
    socket.send(JSON.stringify(frame));
    log(frame.type, true, frame, null);
  };

  socket.onopen = () => send({ type: "connection_init" });
  socket.onmessage = ({ data }) => {
    heard();
    let message;
    try {
      message = JSON.parse(data);
    } catch {
      return log("Events message", false, null, data);
    }
    if (message.type === "connection_ack") {
      log(message.type, true, null, message);
      send({ type: "subscribe", id: "ticket-desk", channel: `${client.eventsChannel}/*`, authorization });
    } else if (message.type === "subscribe_success") {
      listening = true;
      retrySeconds = 1;
      broadcast({ type: "connection", listening: true });
      log(message.type, true, null, message);
      console.log("Subscribed to events.");
    } else if (message.type === "data") {
      // The event arrives as a string containing JSON.
      let event = message.event;
      if (typeof event === "string") {
        try {
          event = JSON.parse(event);
        } catch {
          return log("Event", false, null, message);
        }
      }
      takeEvent(event, { ...message, event });
    } else if (message.type === "ka") {
      // A keep-alive. Nothing to do: `heard` has already noted it.
    } else if (message.type === "connection_error" || message.type === "subscribe_error") {
      log(message.type, false, null, message);
      console.error("The Events API refused:", JSON.stringify(message.errors));
      // A refused key is refused again: stop reconnecting, and say so on the page.
      if (message.errors?.some((error) => error.errorType === "UnauthorizedException")) {
        refused = true;
        problem = "The Events API did not accept the API key. Check the key, then restart the desk.";
        socket.close();
      }
    } else {
      log(message.type || "Events message", true, null, message);
    }
  };
  // Connections end: at most 24 hours, and sooner on some networks. Reconnect, waiting a
  // little longer each time.
  socket.onclose = () => {
    clearTimeout(watchdog);
    if (listening) broadcast({ type: "connection", listening: false });
    listening = false;
    if (refused) return;
    const wait = retrySeconds;
    retrySeconds = Math.min(retrySeconds * 2, 60);
    setTimeout(connectEvents, wait * 1000);
  };
  socket.onerror = () => socket.close();
}

/** A journey's history, read from its status. It is how to catch up on events that were missed. */
async function journeyHistory(journeyId, userId, legId) {
  // The leg itself says who it is for, and whether its notifications are switched on.
  let id = userId;
  let muted = false;
  if (legId) {
    const registered = await graphql(GRAPHQL, `query ($id: ID!) { journey(journeyId: $id) { userId notification } }`, { id: legId }, "Read the journey");
    if (!registered.journey) throw new Error("This journey is no longer registered with Journey Alerts.");
    id = id || registered.journey.userId;
    muted = registered.journey.notification === false;
  }
  if (!id) throw new Error("This ticket has no saved user, so its history cannot be read.");
  const watched = await graphql(
    GRAPHQL,
    `query ($journeyId: ID!, $userId: ID) {
      journeyStatus(journeyId: $journeyId, userId: $userId) {
        journeyId tripId
        originDepartureTime originEstimatedDepartureTime originDepartureVariation originDelayed originCancelled
        destinationArrivalTime destinationEstimatedArrivalTime destinationArrivalVariation destinationDelayed destinationCancelled
        origin { name }
        destination { name }
        trigger { legIndex }
        _updatedDiff { eventType _updated _updatedDateTime _createTriggerEvent _triggerReason _triggerDecision _updatedDiff }
      }
    }`,
    { journeyId, userId: id },
    "Read journey history",
  );
  const statuses = [...(watched.journeyStatus ?? [])].sort((a, b) => (a.trigger?.legIndex ?? 0) - (b.trigger?.legIndex ?? 0));
  const events = [];
  for (const leg of statuses) {
    for (const change of leg._updatedDiff ?? []) {
      let diff = change._updatedDiff; // a string containing JSON: the fields that changed
      try {
        if (typeof diff === "string") diff = JSON.parse(diff);
      } catch {
        // Keep the string as it is.
      }
      events.push({
        id: `${change.eventType}:${change._updated}`,
        at: change._updatedDateTime || (change._updated ? new Date(change._updated * 1000).toISOString() : null),
        type: change.eventType,
        moment: MOMENTS[change.eventType] || change.eventType || "Update",
        passenger: null,
        reason: change._triggerReason || null,
        legIndex: leg.trigger?.legIndex ?? 0,
        legId: leg.journeyId,
        diff,
        detail: change,
      });
    }
  }
  events.sort((a, b) => String(a.at).localeCompare(String(b.at)));
  const first = statuses[0];
  const last = statuses.at(-1);
  return {
    userId: id,
    matched: statuses.length > 0 && statuses.every((leg) => leg.tripId),
    muted,
    events,
    legs: statuses.map((leg, index) => ({
      index: leg.trigger?.legIndex ?? index,
      legId: leg.journeyId,
      from: leg.origin?.name,
      to: leg.destination?.name,
      depart: leg.originDepartureTime,
      arrive: leg.destinationArrivalTime,
    })),
    now: first
      ? {
          depart: first.originEstimatedDepartureTime || first.originDepartureTime,
          arrive: last?.destinationEstimatedArrivalTime || last?.destinationArrivalTime,
          late: first.originDepartureVariation || 0,
          delayed: Boolean(first.originDelayed),
          cancelled: statuses.some((leg) => leg.originCancelled || leg.destinationCancelled),
        }
      : null,
  };
}

/**
 * Plays a recording of real events from ../events through the desk, as if they were
 * arriving now. Use it to see what events look like without waiting for a journey.
 */
function playRecording(name) {
  const recording = RECORDINGS[name];
  if (!recording) throw new Error("There is no such recording.");
  const events = JSON.parse(readFileSync(path.join(SAMPLES, recording.file), "utf8"));
  const leg = events.find((event) => event.detail?.origin && event.detail?.originDepartureTime)?.detail;
  if (!leg) throw new Error("That recording could not be read.");
  const journeyId = `recording-${name}`;
  const journey = {
    journeyId,
    legIds: [],
    userId: null,
    recording: true,
    timeZone: recording.timeZone,
    passenger: "A recording",
    customerId: "",
    bookingRef: recording.title,
    from: leg.origin.name,
    to: leg.destination.name,
    depart: leg.originDepartureTime,
    arrive: leg.destinationArrivalTime,
    operator: "",
    changes: 0,
    matched: true,
    legs: [{ index: 0, legId: leg.journeyId, from: leg.origin.name, to: leg.destination.name, depart: leg.originDepartureTime, arrive: leg.destinationArrivalTime, headsign: leg.destination.name, operator: "" }],
  };
  broadcast({ type: "journey", journey: publicJourney(journey) });
  events.forEach((event, index) => {
    setTimeout(() => takeEvent(event, { type: "data", id: "recording", event }, { journeyId, timeZone: recording.timeZone }), 700 * (index + 1));
  });
  return publicJourney(journey);
}

// --- Step 6 of the guide: manage the journey ----------------------------------------------

/** Stops or restarts a journey's notifications. It stays registered either way. */
async function setNotification(journeyId, legId, notification) {
  const journey = journeys.get(journeyId);
  const id = legId || journey?.legIds?.[0];
  if (!id) throw new Error("That ticket is not on this desk.");
  await graphql(
    GRAPHQL,
    `mutation ($id: ID!, $notification: Boolean!) {
      updateJourneyNotification(journeyId: $id, notification: $notification)
    }`,
    { id, notification },
    notification ? "Restart notifications" : "Stop notifications",
  );
  if (journey) {
    journey.muted = !notification;
    saveSession();
  }
}

/** Removes a journey, as for a refunded ticket. Its events stop. */
async function removeJourney(journeyId, legId) {
  const journey = journeys.get(journeyId);
  const id = legId || journey?.legIds?.[0];
  try {
    if (id) await graphql(GRAPHQL, `mutation ($id: ID!) { deleteJourney(journeyId: $id) }`, { id }, "Remove the journey");
  } catch (error) {
    if (error.code !== "NOT_FOUND") throw error; // already gone: take it off the desk all the same
  }
  journeys.delete(journeyId);
  saveSession();
  broadcast({ type: "removed", journeyId });
}

// --- The page, and the routes it calls ----------------------------------------------------

function sendJson(res, code, body) {
  res.writeHead(code, { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store" });
  res.end(JSON.stringify(body));
}

function readBody(req) {
  return new Promise((resolve, reject) => {
    const chunks = [];
    let size = 0;
    req.on("data", (chunk) => {
      size += chunk.length;
      if (size > 100_000) {
        reject(new Error("That was too large."));
        req.destroy();
      } else chunks.push(chunk);
    });
    req.on("end", () => {
      if (!chunks.length) return resolve({});
      try {
        resolve(JSON.parse(Buffer.concat(chunks).toString("utf8")));
      } catch {
        reject(new Error("That could not be read."));
      }
    });
    req.on("error", reject);
  });
}

function serveStatic(res, pathname) {
  const relative = pathname === "/" ? "index.html" : pathname.slice(1);
  const file = path.normalize(path.join(PUBLIC, relative));
  if (!file.startsWith(PUBLIC + path.sep) || !existsSync(file) || !statSync(file).isFile()) return sendJson(res, 404, { error: "Not found." });
  const types = { ".html": "text/html; charset=utf-8", ".css": "text/css; charset=utf-8", ".js": "text/javascript; charset=utf-8" };
  res.writeHead(200, { "Content-Type": types[path.extname(file)] || "application/octet-stream", "Cache-Control": "no-store" });
  res.end(readFileSync(file));
}

/**
 * The desk acts with your API key and has no sign-in, so it answers only the page it
 * served: requests addressed to this machine, and not sent from a page on another site.
 */
function fromThisDesk(req) {
  const own = new Set([`${HOST}:${PORT}`, `localhost:${PORT}`]);
  if (!own.has(req.headers.host)) return false;
  const origin = req.headers.origin;
  if (origin && !own.has(origin.replace(/^http:\/\//, ""))) return false;
  if (req.method === "POST" && !String(req.headers["content-type"] || "").startsWith("application/json")) return false;
  return req.method === "GET" || req.method === "POST";
}

const server = createServer(async (req, res) => {
  if (!fromThisDesk(req)) return sendJson(res, 403, { error: "The ticket desk only answers its own page." });
  const url = new URL(req.url, `http://${HOST}:${PORT}`);
  const route = `${req.method} ${url.pathname}`;
  try {
    if (route === "GET /api/status") return sendJson(res, 200, status());
    if (route === "GET /api/journeys") return sendJson(res, 200, { journeys: [...journeys.values()].map(publicJourney) });
    if (route === "GET /api/traces") return sendJson(res, 200, { traces: [...traces].reverse() });
    if (route === "GET /api/stream") {
      res.writeHead(200, { "Content-Type": "text/event-stream", "Cache-Control": "no-cache", Connection: "keep-alive" });
      res.write(`data: ${JSON.stringify({ type: "connection", listening })}\n\n`);
      browsers.add(res);
      req.on("close", () => browsers.delete(res));
      return;
    }
    if (req.method === "GET" && !url.pathname.startsWith("/api/")) return serveStatic(res, url.pathname);

    if (route === "POST /api/recording") {
      const body = await readBody(req);
      return sendJson(res, 200, { journey: playRecording(body.recording) });
    }
    if (!status().ready) throw new Error(problem || "The desk is still starting. Try again in a moment.");
    if (route === "GET /api/stops") {
      const text = (url.searchParams.get("q") || "").trim();
      return sendJson(res, 200, { stops: text.length < 3 ? [] : await searchStops(text) });
    }
    if (req.method === "POST") {
      const body = await readBody(req);
      if (route === "POST /api/journeys/find") return sendJson(res, 200, { journeys: await findJourneys(body.from, body.to, body.when) });
      if (route === "POST /api/purchase") return sendJson(res, 200, { journey: await purchase(body.optionId, body.passenger) });
      if (route === "POST /api/history") return sendJson(res, 200, await journeyHistory(body.journeyId, body.userId, body.legId));
      if (route === "POST /api/notifications") {
        await setNotification(body.journeyId, body.legId, body.notification === true);
        return sendJson(res, 200, { ok: true });
      }
      if (route === "POST /api/remove") {
        await removeJourney(body.journeyId, body.legId);
        return sendJson(res, 200, { ok: true });
      }
    }
    sendJson(res, 404, { error: "Not found." });
  } catch (error) {
    if (!res.headersSent) sendJson(res, 400, { error: error.message || "Something went wrong." });
  }
});

// Keep the stream to each open page alive.
setInterval(() => {
  for (const browser of browsers) browser.write(": ping\n\n");
}, 20_000);

server.on("error", (error) => {
  console.error(error.code === "EADDRINUSE" ? `Port ${PORT} is in use. Set PORT in .env to another, for example 8788.` : error.message);
  process.exit(1);
});

server.listen(PORT, HOST, async () => {
  console.log(`Ticket desk: http://${HOST}:${PORT}`);
  await start();
  if (problem) console.error(problem);
});
