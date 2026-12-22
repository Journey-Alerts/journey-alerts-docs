# Build notifications from events

Events are designed for your system, not for your passengers. This page explains how to turn events into notifications for your users: which events to forward, which fields to use, and an example implementation that you can run. It applies when you notify your users about their journeys yourself; if you use Journey Alerts' messaging, Journey Alerts does this for you.

**On this page**

- [Choose which events to forward](#choose-which-events-to-forward)
  - [Events that Journey Alerts' messaging uses](#events-that-journey-alerts-messaging-uses)
- [Fields to use in a notification](#fields-to-use-in-a-notification)
- [Set-point events and change events](#set-point-events-and-change-events)
- [Notifications for a regular journey](#notifications-for-a-regular-journey)
- [Example implementation](#example-implementation)
  - [Run the example](#run-the-example)
  - [Sample events](#sample-events)
- [Best practices](#best-practices)
- [Next steps](#next-steps)

The following diagram shows how to decide what to send for each event.

```mermaid
flowchart LR
    E[Event arrives] --> K{Is it one you<br/>pass on?}
    K -- no --> X[Ignore it]
    K -- yes --> C{Cancelled?}
    C -- yes --> M1[Cancellation,<br/>with the reason]
    C -- no --> T{A set point,<br/>or a change?}
    T -- "set point" --> M2[Where things stand:<br/>time, delay, platform]
    T -- "change" --> M3[What has just changed:<br/>read the newest entry<br/>of _updatedDiff]
```

## Choose which events to forward

A journey of one leg produces about ten events even when nothing goes wrong ([The events of a journey](05-following-a-journey.md#the-events-of-a-journey)). Forwarding every event to the passenger sends too many notifications. The following table gives a recommended starting point.

| Event | When it is produced | Recommendation |
|-------|---------------------|----------------|
| `journeysummary` | Two hours before the journey starts | Optional. It gives an early overview of the state of the journey |
| `journeydepart` | Thirty minutes before the journey starts | Forward it. Say whether the journey is on time or late, and give the platform if it is known |
| `legdepart` | Five minutes before each leg leaves | Forward it. Tell the passenger that it is time to go, and give the platform |
| `legdepart_realtime` | Information about the leg changes before it leaves, such as a delay, a platform or a reason | Forward it |
| `legdepart_realtime_cancellation` | The service is cancelled before it leaves | Always forward it |
| `legupdate_realtime` | Information about the leg changes while the passenger is travelling, such as a later arrival | Forward it |
| `legupdate_realtime_cancellation` | The service is cancelled part-way | Always forward it |
| `realtime_update` | A cancellation, or the reason for one, on a leg that is not yet the next one to leave: its departure is more than two hours away, or it is a later leg of the journey | Always forward it when the leg's `originCancelled` or `destinationCancelled` is `true`: this is how a cancellation announced early reaches you. Otherwise optional |
| `legarrive` | Three minutes before a leg arrives | Useful when the passenger has a connection to make |
| `legarriving` | Fifteen minutes before a leg arrives | Optional |
| `legdeparted`, `legupdate`, `journeyarrive` | The leg has left; every thirty minutes during the leg; the leg has arrived | Usually do not forward them. They confirm what the passenger can already see |
| `journeydeparted_5`, `journeyarrived_2`, `journeyarrived_10` | A few minutes after leaving and after arriving | Do not forward them as travel information. They are convenient moments for content of your own, such as a request for feedback after arrival |
| `journeycreate`, `journeyupdate` | The journey was registered, or its settings changed | Do not forward them. These events are for your records |
| `journeyhealthcheck` | Ahead of each day a regular journey is made | Forward it, as one notification about the day's journey. See [Notifications for a regular journey](#notifications-for-a-regular-journey) |
| `journeyhealthcheck_update` | One of the services monitored for a regular journey is cancelled or delayed before the journey's time | Forward it. Report only the services that changed |

You do not need to filter out small changes yourself. Journey Alerts produces an event only for a significant change: a delay that changes by one minute is recorded in the status without an event (see [Step 5: Delivery behaviour](05-following-a-journey.md#delivery-behaviour)).

### Events that Journey Alerts' messaging uses

For comparison, the following table lists the events for which Journey Alerts can send a message when it messages a user itself. Which of these events produce a message depends on how the messaging channel is configured.

| A message can be sent for | No message is sent for |
|---------------------------|------------------------|
| `journeysummary`, `journeydepart`, `legdepart`, `legdepart_realtime`, `legdepart_realtime_cancellation`, `legdeparted`, `legupdate`, `legupdate_realtime`, `legupdate_realtime_cancellation`, `legarriving`, `legarrive`, `journeyarrive` | `journeycreate`, `journeyupdate`, `journeydeparted_5`, `journeyarrived_2`, `journeyarrived_10`, `realtime_update` |

## Fields to use in a notification

Every event about a leg carries the leg's complete status in `detail`, so a single event contains everything you need to write a notification. You do not need to look up anything else.

| Information | Field in `detail` | Notes |
|-------------|-------------------|-------|
| The train | `originDepartureTime`, `origin.name`, `destination.name` | The scheduled departure identifies the train to the passenger, for example "your 09:06 from Coventry" |
| The expected departure and arrival times | `originEstimatedDepartureTime`, `destinationEstimatedArrivalTime` | Dates and times with an offset. Show them in the passenger's own time zone |
| How late the train is | `originDepartureVariation`, `destinationArrivalVariation` | In minutes: `0` when on time, negative when early |
| A delay of unknown length | `originDelayed`, `destinationDelayed` | `true` only when no new time has been given. When the length of the delay is known, these fields stay `false` and the variation holds the delay |
| A cancellation | `originCancelled`, `destinationCancelled` | `originCancelled` concerns the stop where the passenger boards, and `destinationCancelled` the stop where they get off. See [Best practices](#best-practices) |
| The platform | `liveLegData.additionalData.origin.platform` and `.destination.platform` | A value such as `COVNTRY:3`. The platform is the part after the last colon |
| The reason for a delay or a cancellation | `liveLegData.additionalData.trip.delay_reason` and `.cancel_reason` | A string containing JSON. Parse it and show its `summary`, which is written for passengers, unless its `SiriProgress` is `closed`: the disruption has then [ended](../reference/alerts.md#reasons-that-have-ended) |
| The booking | `trigger.customData` | Your own values, such as a booking reference, exactly as you sent them |

[Live alerts](../reference/alerts.md) defines every name that can appear under `liveLegData.additionalData`, and what its value means.

## Set-point events and change events

There are two kinds of event, and each calls for a different kind of notification.

**Set-point events** (`journeydepart`, `legdepart`, `legarrive` and the others in [Set-point event types](../reference/events-api.md#set-point-event-types)) occur at a fixed moment, whatever the state of the journey. Report the current state: the time, any delay and the platform.

**Change events** (`legdepart_realtime`, `legupdate_realtime`, their `_cancellation` forms, and `realtime_update`) occur because live information has changed. Report what has changed. The newest entry in the status history, `detail._updatedDiff[0]`, identifies the change: its own `_updatedDiff` holds only the fields that changed, with their new values.

The following example is the newest history entry of an event produced when a train became 12 minutes late:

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

The fields in its `_updatedDiff` all concern times, so the change is a delay. If it held `liveLegData.additionalData.origin.platform` instead, the change would be to the platform.

`_triggerReason` and `_triggerDecision` are short English sentences that describe what was detected. They are useful in your logs, but they are not written for passengers.

## Notifications for a regular journey

A regular journey's two events differ from the events of a one-off journey. Each is about that day's journey as a whole, and each carries several services in `detail.monitoredJourneys`: up to three ways of making the journey, each a list with the status of every leg ([Events produced by a regular journey](04-registering-a-journey.md#events-produced-by-a-regular-journey)). The fields of each status are those in [Fields to use in a notification](#fields-to-use-in-a-notification).

| Event | What to send |
|-------|--------------|
| `journeyhealthcheck` | One notification that says how the day's journey looks: each service the user could take, in order of departure, and whether it is on time, late or cancelled. When every service is on time, a short confirmation is enough |
| `journeyhealthcheck_update` | One notification about what has changed. The event carries every monitored service again, so report only the services named in `detail.monitoredTriggerReasons` |

To build the notification:

1. Identify the journey to the user by its own time of day, `detail.trigger.regularityTime`, and its origin and destination, `detail.trigger.origin.name` and `detail.trigger.destination.name`. These are the journey as the user set it up, not a particular service.
2. Sort the inner lists of `monitoredJourneys` by the `originDeparture` of their first status. In an update they are not in order of time.
3. For each inner list, describe the service the user boards: the first status whose `trigger.travelMode` is not `WALK`. Use its scheduled departure to name it, and its `originCancelled`, `originDelayed`, `originDepartureVariation` and `originEstimatedDepartureTime` to say how it is running. Treat the whole list as cancelled when any of its services is cancelled, because the user can no longer complete the journey that way.
4. Give the reason for a delay or a cancellation when there is one, from `liveLegData.additionalData.trip`. A reason for a delay can be published before any new time: the service still reads as on time, so say that it may be delayed.
5. For an update, keep only the inner lists that hold a status whose `journeyId` is the `journeyId` of an entry in `monitoredTriggerReasons`. Two ways of making the journey can begin with the same service, and then both are named: report that service once.

These events cover the time before the journey only: none is produced after the journey's time. To inform the user while they travel, register the service they choose as a one-off journey ([Step 4: Register a journey](04-registering-a-journey.md)).

## Example implementation

The example program [`examples/notifications.mjs`](../examples/notifications.mjs) combines the guidance on this page in one function, `notificationFor`. The function takes an event and returns the text to send, or `null` when the event is not one to forward. The program requires Node.js 22 or later, and nothing else.

<!-- embed: examples/notifications.mjs -->
```javascript
// Turns Journey Alerts events into short notifications for a passenger.
//
//   node notifications.mjs                               # the delayed sample journey
//   node notifications.mjs events/cancelled-journey.json
//   node notifications.mjs events/regular-journey.json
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

/**
 * The sentence inside a reason for a delay or a cancellation. A reason is a string
 * containing JSON. One that is "closed" announces that the disruption has ended, so it
 * explains nothing and is left out.
 */
function reasonText(value) {
  try {
    const reason = JSON.parse(value);
    return reason.SiriProgress === "closed" ? undefined : reason.summary;
  } catch {
    return undefined;
  }
}

/** "2026-12-03T09:06:00+00:00" becomes "09:06", in the passenger's time zone. */
const clock = (isoTime, timeZone) => new Intl.DateTimeFormat("en-GB", { hour: "2-digit", minute: "2-digit", timeZone }).format(new Date(isoTime));

/**
 * A regular journey's events (journeyhealthcheck, journeyhealthcheck_update) are about
 * that day's journey as a whole. detail.monitoredJourneys lists the services monitored
 * for it: each inner list is one way of making the journey, as the status of each leg.
 */
function regularNotificationFor(event, timeZone) {
  const { trigger, monitoredJourneys = [], monitoredTriggerReasons = [] } = event.detail;
  const journey = `${trigger.regularityTime} journey from ${trigger.origin.name} to ${trigger.destination.name}`;

  // One phrase for one way of making the journey: the service the user boards, and its state.
  const describe = (legs) => {
    const services = legs.filter((leg) => leg.trigger?.travelMode !== "WALK");
    const first = services[0] ?? legs[0];
    const service = `the ${clock(first.originDepartureTime, timeZone)}`;
    const changes = services.length > 1 ? ` (${services.length - 1} change${services.length > 2 ? "s" : ""})` : "";
    const cancelled = services.find((leg) => leg.originCancelled || leg.destinationCancelled);
    const because = (leg, name) => {
      const reason = reasonText(leg.liveLegData?.additionalData?.trip?.[name]);
      return reason ? ` (${reason})` : "";
    };
    if (cancelled) return `${service} is cancelled${because(cancelled, "cancel_reason")}`;
    if (first.originDelayed) return `${service} is delayed, with no new time yet${because(first, "delay_reason")}`;
    if (first.originDepartureVariation > 0) {
      return `${service} is expected at ${clock(first.originEstimatedDepartureTime, timeZone)}, ${first.originDepartureVariation} minutes late${because(first, "delay_reason")}`;
    }
    // A reason can be published before any new time is given.
    if (because(first, "delay_reason")) return `${service} may be delayed${because(first, "delay_reason")}`;
    return `${service} is on time${changes}`;
  };
  const inOrder = [...monitoredJourneys].sort((a, b) => a[0].originDeparture - b[0].originDeparture);

  if (event["detail-type"] === "journeyhealthcheck") {
    if (inOrder.length === 0) return null; // no service was found for today
    return `Your ${journey}: ${inOrder.map(describe).join("; ")}.`;
  }

  // An update carries every monitored service. Report only those that changed. Two ways
  // of making the journey can begin with the same service: say it once.
  const changedIds = new Set(monitoredTriggerReasons.map((reason) => reason.journeyId));
  const changed = inOrder.filter((legs) => legs.some((leg) => changedIds.has(leg.journeyId)));
  const phrases = [...new Set(changed.map(describe))];
  return phrases.length ? `Update for your ${journey}: ${phrases.join("; ")}.` : null;
}

export function notificationFor(event, timeZone = "Europe/London") {
  const type = event["detail-type"];
  if (event.detail?.regularityDateTime) return regularNotificationFor(event, timeZone);

  const leg = event.detail;
  // Only events about one leg carry that leg's status. Events about a whole journey
  // (journeycreate, journeyupdate) are skipped here.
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
    if (changedLive.trip?.cancel_reason && !("originCancelled" in changed)) {
      const text = reasonText(changedLive.trip.cancel_reason);
      return text ? `${text}.` : null;
    }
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
    if (reasonText(changedLive.trip?.delay_reason)) return `${reasonText(changedLive.trip.delay_reason)}.`;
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
```

### Run the example

The example comes with three files of sample events, in [`examples/events/`](../examples/events). The first two hold the events of the journey used throughout this guide, the 09:06 from Coventry to Birmingham New Street, in the order in which they would arrive. The third holds the events of one day of a regular journey:

| File | Contents |
|------|----------|
| [`delayed-journey.json`](../examples/events/delayed-journey.json) | Platforms are announced, the train becomes 12 and then 13 minutes late, a reason is given, and the train arrives late |
| [`cancelled-journey.json`](../examples/events/cancelled-journey.json) | The train is cancelled 25 minutes before it is due to leave, and a reason follows |
| [`regular-journey.json`](../examples/events/regular-journey.json) | A regular journey from Coventry to Birmingham New Street at 08:05: the day's three services are listed, and then the first of them is cancelled |

To run the example with the delayed journey, use the following commands:

```bash
cd examples
node notifications.mjs
```

The program prints one line for each event:

```text
08:21  journeycreate                    (nothing sent)
08:31  legdepart_realtime               Your 09:06 from Coventry to Birmingham New Street will leave from platform 3.
08:36  journeydepart                    Your 09:06 from Coventry to Birmingham New Street is on time. It leaves from platform 3.
08:48  legdepart_realtime               Your 09:06 from Coventry to Birmingham New Street is now expected at 09:18, 12 minutes late.
08:48  legdepart_realtime               This service has been delayed by a fault with the signalling system.
09:14  legdepart                        Your 09:06 from Coventry to Birmingham New Street is running 13 minutes late and is now expected at 09:19. It leaves from platform 3.
09:22  legdeparted                      (nothing sent)
09:37  legarrive                        You are due into Birmingham New Street at 09:40, on platform 6.
09:41  journeyarrive                    (nothing sent)
```

To run the example with the cancelled journey, pass the file name as an argument:

```bash
node notifications.mjs events/cancelled-journey.json
```

The program prints:

```text
08:21  journeycreate                    (nothing sent)
08:36  journeydepart                    Your 09:06 from Coventry to Birmingham New Street is on time.
08:41  legdepart_realtime_cancellation  Your 09:06 from Coventry to Birmingham New Street has been cancelled.
08:41  legdepart_realtime               This service has been cancelled because of a fault on this train.
```

To run the example with the regular journey:

```bash
node notifications.mjs events/regular-journey.json
```

The program prints:

```text
06:06  journeyhealthcheck               Your 08:05 journey from Coventry to Birmingham New Street: the 08:06 is on time; the 08:12 is on time; the 08:26 is on time.
07:41  journeyhealthcheck_update        Update for your 08:05 journey from Coventry to Birmingham New Street: the 08:06 is cancelled.
```

The [ticket desk demo](../examples/ticket-desk/README.md) uses the same function. It shows the notification text beside each event of a journey, either live or replayed from the first two of these sample files, and opens the event itself with one click.

### Sample events

The sample files are in exactly the form in which the Events API delivers events: each entry is the result of parsing the `event` member of a `data` message. The delayed and the cancelled journey were created from real events, with the identifiers replaced. The regular journey's two events are the ones shown in [Events for regular journeys](../reference/events-api.md#events-for-regular-journeys), with each service's calls taken from the timetable.

The test environment does not monitor journeys, so it produces no events ([Environments](01-getting-access.md#environments)). Use these files to build and test the part of your system that reads events, then register a journey in the production environment to receive real events.

Journey Alerts adds new fields and new event types over time. Write the code that reads events so that it ignores anything it does not recognise.

## Best practices

- **Use the scheduled time to identify the train, and the expected time to say when to be there.** "Your 09:06 is now expected at 09:18" is clear; "Your 09:18" is not.
- **Do not treat `originDelayed` as meaning that the train is late.** It is `true` only for a delay of unknown length.
- **Parse reasons twice when you read them from the GraphQL API.** In the GraphQL API, `liveLegData.additionalData.trip` is itself a string containing JSON, and the reason inside it is another string containing JSON. In events, only the reason is a string.
- **Allow for a cancellation at one end of the leg.** `originCancelled` means that the service will not call where the passenger boards. `destinationCancelled` means that it will not call where they get off.
- **Treat a cancellation as the last update for a leg.** When a leg is cancelled, Journey Alerts switches off the journey's notifications from that leg onwards. No set-point events follow for that leg or for the legs after it, further changes are not reported, and `trigger.notification` reads `false`. A reason published at the same moment still arrives. If the service is later reinstated, no event reports it. Tell your user immediately, and do not wait for a later event to confirm the cancellation.
- **Do not forward events for a service withdrawn from the timetable.** This is the opposite case to a cancellation. If a service is retimed or withdrawn before the day of travel, no cancellation event is produced, and the journey's set-point events continue to arrive at the old times, with no delay and no platform. Do not forward them. Find these journeys with the journey planner API and remove them ([A journey registered well ahead](04-registering-a-journey.md#a-journey-registered-well-ahead)).
- **Send the content of each event once.** An event can arrive twice. Keep the `id` of each event that you have handled.

## Next steps

- [Run in production](running-in-production.md): plan API keys, reliable event delivery, higher volumes and coverage before you go live.
- [Events API](../reference/events-api.md): look up every type of event and the fields that each carries.
- [Ticket desk demo](../examples/ticket-desk/README.md): see the notification text beside each event of a live or recorded journey.
