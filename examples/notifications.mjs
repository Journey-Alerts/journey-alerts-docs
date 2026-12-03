// Turns Journey Alerts events into short notifications for a passenger.
//
//   node notifications.mjs                               # the delayed sample journey
//   node notifications.mjs events/cancelled-journey.json
//
// Needs Node.js 22 or later. `notificationFor` is the part to copy into your own code.
// It takes an event as the Events API delivers it and returns the text to send, or
// null when the event is not worth telling the passenger about.

import { readFileSync } from "node:fs";

/** The events this example tells the passenger about. Everything else is ignored. */
const SET_POINTS = new Set(["journeysummary", "journeydepart", "legdepart", "legarrive"]);
const LIVE_CHANGES = new Set(["legdepart_realtime", "legupdate_realtime", "realtime_update", "legdepart_realtime_cancellation", "legupdate_realtime_cancellation"]);

/** "COVNTRY:3" becomes "3". A value about a stop begins with the stop, then a colon. */
const afterStop = (value) => (typeof value === "string" && value.includes(":") ? value.slice(value.lastIndexOf(":") + 1) : undefined);

/** The sentence inside a reason for a delay or a cancellation. A reason is a string containing JSON. */
function reasonText(value) {
  try {
    return JSON.parse(value).summary;
  } catch {
    return undefined;
  }
}

/** "2026-12-03T09:06:00+00:00" becomes "09:06", in the passenger's time zone. */
const clock = (isoTime, timeZone) => new Intl.DateTimeFormat("en-GB", { hour: "2-digit", minute: "2-digit", timeZone }).format(new Date(isoTime));

export function notificationFor(event, timeZone = "Europe/London") {
  const type = event["detail-type"];
  const leg = event.detail;
  // Only events about one leg carry that leg's status. Events about a whole journey
  // (journeycreate, journeyupdate) and a regular journey's events are skipped here.
  if (!leg?.origin || !leg?.destination || !leg.originDepartureTime) return null;

  const live = leg.liveLegData?.additionalData ?? {};
  const train = `${clock(leg.originDepartureTime, timeZone)} from ${leg.origin.name} to ${leg.destination.name}`;
  const departs = clock(leg.originEstimatedDepartureTime, timeZone);
  const arrives = clock(leg.destinationEstimatedArrivalTime, timeZone);
  const platform = afterStop(live.origin?.platform);
  const arrivalPlatform = afterStop(live.destination?.platform);
  const late = leg.originDepartureVariation > 0;
  const reason = reasonText(live.trip?.cancel_reason) ?? reasonText(live.trip?.delay_reason);
  const sentence = (...parts) => parts.filter(Boolean).join(" ");

  // The newest entry in the leg's history says what has just changed.
  const changed = leg._updatedDiff?.[0]?._updatedDiff ?? {};
  const changedLive = changed.liveLegData?.additionalData ?? {};

  // A cancellation outranks everything else, whichever event brings the news.
  if (leg.originCancelled || leg.destinationCancelled) {
    if (!SET_POINTS.has(type) && !LIVE_CHANGES.has(type)) return null;
    // The reason often follows the cancellation in an event of its own.
    if (changedLive.trip?.cancel_reason && !("originCancelled" in changed)) return `${reasonText(changedLive.trip.cancel_reason)}.`;
    return sentence(`Your ${train} has been cancelled.`, reason && `${reason}.`);
  }

  if (type === "journeysummary" || type === "journeydepart" || type === "legdepart") {
    if (leg.originDelayed) return sentence(`Your ${train} is delayed. No new time has been given yet.`, reason && `${reason}.`);
    return sentence(
      late ? `Your ${train} is running ${leg.originDepartureVariation} minutes late and is now expected at ${departs}.` : `Your ${train} is on time.`,
      platform && `It leaves from platform ${platform}.`,
    );
  }

  if (type === "legarrive") {
    return arrivalPlatform ? `You are due into ${leg.destination.name} at ${arrives}, on platform ${arrivalPlatform}.` : `You are due into ${leg.destination.name} at ${arrives}.`;
  }

  if (LIVE_CHANGES.has(type)) {
    if ("originDepartureVariation" in changed) {
      return late ? `Your ${train} is now expected at ${departs}, ${leg.originDepartureVariation} minutes late.` : `Your ${train} is back on time.`;
    }
    if (changed.originDelayed === true) return `Your ${train} is delayed. No new time has been given yet.`;
    if (changedLive.origin?.platform) return `Your ${train} will leave from platform ${afterStop(changedLive.origin.platform)}.`;
    if (changedLive.trip?.delay_reason) return `${reasonText(changedLive.trip.delay_reason)}.`;
    return null; // a change this example does not report, such as the number of carriages
  }

  return null; // legdeparted, legupdate, journeyarrive and the rest: nothing to tell the passenger
}

// --- Run against a file of sample events --------------------------------------------------

if (import.meta.url === `file://${process.argv[1]}`) {
  const file = process.argv[2] ?? new URL("events/delayed-journey.json", import.meta.url);
  for (const event of JSON.parse(readFileSync(file, "utf8"))) {
    const text = notificationFor(event);
    console.log(`${event.time.slice(11, 16)}  ${event["detail-type"].padEnd(32)} ${text ?? "(nothing sent)"}`);
  }
}
