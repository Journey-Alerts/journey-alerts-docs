# Building notifications from events

Events are written for your system, not for your passengers. This page shows how to turn them into notifications: which events are worth passing on, where the words come from, and a working example.

It applies when you tell your users about their journeys yourself. If you use Journey Alerts' messaging, Journey Alerts does this for you.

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

## Which events to pass on

A journey of one leg produces around ten events even when nothing goes wrong ([The events of a journey](05-following-a-journey.md#the-events-of-a-journey)). Passing every one on would be too much. This is a reasonable place to start:

| Event | When | Pass it on? |
|-------|------|-------------|
| `journeysummary` | Two hours before the journey starts | Optional. A first look at how the journey is shaping up |
| `journeydepart` | Thirty minutes before the journey starts | Yes. On time or late, and the platform if it is known |
| `legdepart` | Five minutes before each leg leaves | Yes. Time to go, and the platform |
| `legdepart_realtime` | Something changes before a leg leaves: a delay, a platform, a reason | Yes |
| `legdepart_realtime_cancellation` | The service is cancelled before it leaves | Always |
| `legupdate_realtime` | Something changes while the passenger is travelling, such as a later arrival | Yes |
| `legupdate_realtime_cancellation` | The service is cancelled part-way | Always |
| `realtime_update` | A cancellation, or the reason for one, on a leg that is not yet the next one to leave: its departure is more than two hours away, or it is a later leg of the journey | Always, when the leg's `originCancelled` or `destinationCancelled` is `true`: it is how a cancellation announced early reaches you. Otherwise optional |
| `legarrive` | Three minutes before a leg arrives | Useful when the passenger has a connection to make |
| `legarriving` | Fifteen minutes before a leg arrives | Optional |
| `legdeparted`, `legupdate`, `journeyarrive` | The leg has left; every thirty minutes on the way; the leg has arrived | Usually not. They confirm what the passenger can already see |
| `journeydeparted_5`, `journeyarrived_2`, `journeyarrived_10` | A few minutes after leaving and after arriving | Not as travel news. They are convenient moments for something of your own, such as asking for feedback after arrival |
| `journeycreate`, `journeyupdate` | The journey was registered, or its settings changed | No. These are for your records |

You do not need to hold back small changes yourself. Journey Alerts only produces an event for a change that matters: a delay that moves by a minute is recorded in the status without an event ([Things to allow for](05-following-a-journey.md#things-to-allow-for)).

### What Journey Alerts' own messaging does

For comparison, when Journey Alerts messages a user itself, these are the events it can send a message for. Which of them it does send depends on how the messaging channel is set up.

| A message can be sent for | No message is sent for |
|---------------------------|------------------------|
| `journeysummary`, `journeydepart`, `legdepart`, `legdepart_realtime`, `legdepart_realtime_cancellation`, `legdeparted`, `legupdate`, `legupdate_realtime`, `legupdate_realtime_cancellation`, `legarriving`, `legarrive`, `journeyarrive` | `journeycreate`, `journeyupdate`, `journeydeparted_5`, `journeyarrived_2`, `journeyarrived_10`, `realtime_update` |

## Where the words come from

Every event about a leg carries that leg's whole status in `detail`, so one event is enough to write a notification from. Nothing else has to be looked up.

| To say | Read from `detail` | Notes |
|--------|--------------------|-------|
| Which train | `originDepartureTime`, `origin.name`, `destination.name` | The scheduled departure identifies the train to the passenger: "your 09:06 from Coventry" |
| When it is now expected to leave and arrive | `originEstimatedDepartureTime`, `destinationEstimatedArrivalTime` | Dates and times with an offset. Show them in the passenger's own time zone |
| How late it is | `originDepartureVariation`, `destinationArrivalVariation` | Minutes. `0` when on time, negative when early |
| That it is delayed, but not by how long | `originDelayed`, `destinationDelayed` | `true` only when no new time has been given. When the length of the delay is known, these stay `false` and the variation holds it |
| That it is cancelled | `originCancelled`, `destinationCancelled` | |
| The platform | `liveLegData.additionalData.origin.platform` and `.destination.platform` | A value such as `COVNTRY:3`. The platform is the part after the last colon |
| Why it is late or cancelled | `liveLegData.additionalData.trip.delay_reason` and `.cancel_reason` | A string containing JSON. Parse it and show its `summary`, which is a sentence written for passengers |
| Which booking this is | `trigger.customData` | Your own values, such as a booking reference, exactly as you sent them |

All of the names that can appear under `liveLegData.additionalData` are listed in the [types reference](../reference/graphql-types.md#livelegadditionaldata).

## Set points and changes

Events are of two kinds, and they call for different notifications.

**A set point** (`journeydepart`, `legdepart`, `legarrive` and the others in [At set points in a journey](../reference/events-api.md#at-set-points-in-a-journey)) happens at a fixed moment whatever the state of the journey. Say where things stand: the time, any delay, the platform.

**A change** (`legdepart_realtime`, `legupdate_realtime`, their `_cancellation` forms, and `realtime_update`) happens because live information changed. Say what changed. The newest entry in the status's history, `detail._updatedDiff[0]`, tells you: its own `_updatedDiff` holds just the fields that changed, with their new values.

This is the newest history entry of an event produced when a train became twelve minutes late:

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

The fields in its `_updatedDiff` are the ones about times, so the news is a delay. Had it held `liveLegData.additionalData.origin.platform` instead, the news would have been a platform.

`_triggerReason` and `_triggerDecision` are short English sentences describing what was noticed. They are useful in your logs. They are not written for passengers.

## A working example

[`examples/notifications.mjs`](../examples/notifications.mjs) puts all of this together in one function, `notificationFor`. It takes an event and returns the text to send, or `null` when the event is not one to pass on. It needs Node.js 22 or later and nothing else.

```javascript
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
```

### Trying it

Two files of sample events come with it, in [`examples/events/`](../examples/events). Each holds the events of the journey used throughout this guide, the 09:06 from Coventry to Birmingham New Street, in the order they would arrive:

| File | What happens in it |
|------|--------------------|
| [`delayed-journey.json`](../examples/events/delayed-journey.json) | Platforms are announced, the train becomes twelve and then thirteen minutes late, a reason is given, and it arrives late |
| [`cancelled-journey.json`](../examples/events/cancelled-journey.json) | The train is cancelled twenty-five minutes before it is due to leave, and a reason follows |

```bash
cd examples
node notifications.mjs
```

```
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

```bash
node notifications.mjs events/cancelled-journey.json
```

```
08:21  journeycreate                    (nothing sent)
08:36  journeydepart                    Your 09:06 from Coventry to Birmingham New Street is on time.
08:41  legdepart_realtime_cancellation  Your 09:06 from Coventry to Birmingham New Street has been cancelled.
08:41  legdepart_realtime               This service has been cancelled because of a fault on this train.
```

The [ticket desk demo](../examples/ticket-desk/README.md) uses this same function: it shows the sentence beside each event of a journey, live or played from these sample files, with the event itself one click away.

### About the sample events

The sample files are in exactly the form the Events API delivers: each entry is what you get by parsing the `event` member of a `data` message. They were made from real events, with the identifiers replaced.

The test environment does not monitor journeys, so it produces no events ([Environments](01-getting-access.md#environments)). Use these files to build and test the part of your system that reads events, then register a journey in production to see real ones arrive.

New fields and new event types are added over time. Write your reader to ignore what it does not recognise.

## Things to get right

- **Use the scheduled time to name the train, and the expected time for when to be there.** "Your 09:06 is now expected at 09:18" is clear. "Your 09:18" is not.
- **Do not treat `originDelayed` as "is late".** It is `true` only for a delay of unknown length.
- **Parse reasons twice over if you read them from the GraphQL API.** There, `liveLegData.additionalData.trip` is itself a string containing JSON, and the reason inside it is another. In events, only the reason is a string.
- **A cancellation can concern one end of the leg.** `originCancelled` means the service will not call where the passenger boards. `destinationCancelled` means it will not call where they get off.
- **A cancellation is the last news of a leg.** When a leg is cancelled, Journey Alerts switches the journey's notifications off from that leg onwards. No events at set points follow for it or for the legs after it, further changes are not reported, and `trigger.notification` reads `false`. A reason published at the same moment still arrives. If the service is later reinstated, no event says so. Tell your user at once, and do not wait for a later event to confirm it.
- **A service withdrawn from the timetable is the opposite case.** If a service is retimed or withdrawn before the day of travel, no cancellation event comes, and the journey's set-point events keep arriving at the old times with no delay and no platform. Do not pass them on. Find these journeys with the planner and remove them ([A journey registered well ahead](04-registering-a-journey.md#a-journey-registered-well-ahead)).
- **Send each event's news once.** An event can arrive twice. Keep the `id` of each event you have handled.
