# Live alerts

This page defines every kind of live alert: what it means, the form of its value, and how to decide whether it applies to a journey. The same alerts appear in the journey planner's responses and in the live status of a registered journey.

**On this page**

- [Where alerts appear](#where-alerts-appear)
  - [What the planner leaves out](#what-the-planner-leaves-out)
- [Kinds of alert](#kinds-of-alert)
- [Values about a stop](#values-about-a-stop)
  - [`platform` and `platsup`](#platform-and-platsup)
  - [`carriages`](#carriages)
  - [`departure_delayed` and `arrival_delayed`](#departure_delayed-and-arrival_delayed)
  - [`cancellation`, `cancellation_v2` and `cancellation_cleared`](#cancellation-cancellation_v2-and-cancellation_cleared)
- [Reasons](#reasons)
  - [Members of a reason](#members-of-a-reason)
  - [Reasons that have ended](#reasons-that-have-ended)
  - [Planned disruption](#planned-disruption)
  - [The part of the route affected](#the-part-of-the-route-affected)
  - [Reasons from social media](#reasons-from-social-media)
- [Severity, cause and effect](#severity-cause-and-effect)
- [Language](#language)
- [Alerts in a journey's status](#alerts-in-a-journeys-status)
- [Reading alerts in code](#reading-alerts-in-code)
- [See also](#see-also)

## Where alerts appear

An alert has a kind, such as `platform`, and a value, such as `COVNTRY:3`. The kinds and values are the same everywhere. Only where you find them differs:

| Where | The kind | The value |
|-------|----------|-----------|
| Journey planner API: [`Alert`](../journey-planner/reference.md#alert), on a leg or a service | `alertHeaderText` | `alertDescriptionText` |
| GraphQL API: `liveLegData.additionalData` in [`JourneyStatus`](graphql-types.md#journeystatus) | The name of a member of `origin`, `destination` or `trip` | The value of that member. Each of the three parts is a string containing JSON |
| Events API: `liveLegData.additionalData` in an event | The name of a member of `origin`, `destination` or `trip` | The value of that member. Each of the three parts is a JSON object |

A delay of known length is not an alert. It is in the expected times: `estimated` in the planner, and `originDepartureVariation` and `destinationArrivalVariation` in a status.

### What the planner leaves out

The journey planner API returns only the alerts that apply when you ask. What is left out depends on what the alerts are a field of:

| Alerts of | What you receive |
|-----------|------------------|
| A leg, and the `trip` of a leg | The latest alert of each kind that has not ended. Reasons that do not concern the leg are left out: those that end before it departs, begin after it arrives, or affect another part of the route. The alerts of the leg itself usually leave out `platform` and `carriages` at the stop where it starts, and those of its `trip` include them: see [Show the platform](../journey-planner/live-information.md#show-the-platform) |
| A service, from the `trip` query or a departure board | The latest alert of each kind that has not ended. A reason can be about work that has not begun, because there is no leg to compare it with: see [Planned disruption](#planned-disruption) |
| A stop, a route or an operator | Every alert that has not ended. They concern many services, so there can be several of one kind |

For the kinds about a stop, "the latest of each kind" means the latest for each stop. Of a cancellation and a `cancellation_cleared` for the same stop, you receive only the current one.

Ask again for up-to-date alerts. An alert that you keep can end, at its `effectiveEndDate`, or be replaced.

## Kinds of alert

| Kind | Form of the value | Meaning |
|------|-------------------|---------|
| `platform` | `{stop}:{platform}` | The platform that the service uses at the stop |
| `platsup` | `{stop}:{platform}` | The operator has withheld the platform. Do not show it to passengers |
| `carriages` | `{stop}:{number}` | How many carriages the service has at the stop |
| `departure_delayed` | `{stop}:true` or `{stop}:false` | Whether the departure from the stop is delayed by an unknown amount |
| `arrival_delayed` | `{stop}:true` or `{stop}:false` | Whether the arrival at the stop is delayed by an unknown amount |
| `cancellation` | `{stop}` | The service does not call at the stop |
| `cancellation_v2` | JSON | The same cancellation, with the nearest stops either side at which the service still calls |
| `cancellation_cleared` | `{stop}` | A call that was cancelled is running after all |
| `delay_reason` | JSON, a [reason](#reasons) | Why the service is delayed or disrupted |
| `cancel_reason` | JSON, a [reason](#reasons) | Why the service, or part of it, is cancelled |
| `planned_delay_reason` | JSON, a [reason](#reasons) | A disruption planned in advance, such as engineering work |
| `planned_cancel_reason` | JSON, a [reason](#reasons) | A cancellation planned in advance |
| `tweet_delay_reason` | JSON, a [reason from social media](#reasons-from-social-media) | A disruption that the operator has announced on X |
| `tweet_cancel_reason` | JSON, a [reason from social media](#reasons-from-social-media) | A cancellation or interruption that the operator has announced on X |

Which kinds appear depends on the region and the operator. The following table shows what was present in each region on 22 December 2026:

| Region | Kinds present |
|--------|---------------|
| `GB` | `platform`, `carriages`, `departure_delayed`, `arrival_delayed`, `cancellation`, `cancellation_v2`, `cancellation_cleared`, `delay_reason`, `cancel_reason`. Almost all concern trains |
| `FR` | `platform`, `cancellation`, `cancellation_v2`, `cancellation_cleared`, `delay_reason`, `cancel_reason`, `planned_delay_reason`, `planned_cancel_reason` |
| `DE` | None |

A kind that is not in this list can appear in a region at another time, and new kinds are added. Ignore any that you do not recognise. The absence of an alert means only that nothing has been published: a service with no `platform` alert for a stop has no platform announced there yet.

## Values about a stop

`{stop}` is the stop's id without the part up to its first colon:

| Stop id (`gtfsId`) | `{stop}` | Example of a value |
|--------------------|----------|--------------------|
| `rail:COVNTRY` | `COVNTRY` | `COVNTRY:3` |
| `idfm:IDFM:monomodalStopPlace:47876` | `IDFM:monomodalStopPlace:47876` | `IDFM:monomodalStopPlace:47876:M` |

> [!IMPORTANT]
> A stop's id can itself contain colons. To separate the stop from the value, split at the **last** colon.

### `platform` and `platsup`

Platforms are always given as alerts, in every region where they are known. Do not use a stop's `platformCode` in their place. For the platform where a leg starts, read the alerts of the leg's `trip`, not those of the leg: see [Show the platform](../journey-planner/live-information.md#show-the-platform).

The platform is text, not a number: `4A` and `M` are platforms. It can change, and each change replaces the value before it.

`platsup` means that the operator knows the platform and has chosen not to announce it. Treat it as if no platform were known. It is rare: usually, when a platform is withheld, there is no alert at all.

### `carriages`

The number can differ from stop to stop, because some trains divide or join on the way. Use the value for the stop where the user boards.

### `departure_delayed` and `arrival_delayed`

`true` means that the service is delayed and nobody has said by how long. Any expected time for that stop is then uncertain, so do not present it as reliable.

`false` means that there is no longer a delay of unknown length. It does not mean that the service is on time: the length of the delay can now be known, and is in the expected times.

### `cancellation`, `cancellation_v2` and `cancellation_cleared`

A cancellation concerns one stop. A service that is cancelled altogether has a `cancellation` for every stop, and a service that is cut short has one only for the stops it no longer serves. Look at the stops where the user boards and gets off.

The journey planner API keeps a cancelled service in its results, so that you can show it as cancelled. These alerts are what say so: the service keeps its scheduled times, and its `realtimeState` does not change. See [Recognise a cancellation](../journey-planner/live-information.md#recognise-a-cancellation).

Every `cancellation` is accompanied by a `cancellation_v2` for the same stop. Its value is a string containing a JSON object:

```json
{ "stopId": "BEDFDM", "prevStop": "LUTOAPY", "nextStop": "WLNGBRO" }
```

| Member | Presence | Description |
|--------|----------|-------------|
| `stopId` | Always | The stop that is cancelled, in the form of `{stop}` |
| `prevStop` | Optional | The nearest stop before it at which the service still calls. A user who was to get off at `stopId` can get off here instead |
| `nextStop` | Optional | The nearest stop after it at which the service still calls. A user who was to board at `stopId` can board here instead |

When both `prevStop` and `nextStop` are absent, the whole service is cancelled.

On a leg or a service, the planner returns either the cancellation or the `cancellation_cleared` for a stop, whichever is current. In the alerts of a stop, a route or an operator, both can be present for one service: the one with the later `effectiveStartDate` is the current state. In a journey's status, `originCancelled` and `destinationCancelled` already take this into account: use them instead.

## Reasons

The value of a reason is a string containing a JSON object. This is a reason from Great Britain:

```json
{
  "version": "1.0",
  "source": "DARWIN",
  "summary": "This service has been delayed by a points failure"
}
```

This is a reason from France, which says more:

```json
{
  "version": "1.0",
  "source": "SIRI",
  "summary": "RER B : Aulnay-sous-Bois <-> Châtelet Les Halles, disrupted service",
  "description": "Traffic is disrupted between Aulnay-sous-Bois and Châtelet Les Halles in both directions.\n\nFor more information on this disruption, check the X feed of RER B.\n\nReason: train breakdown at Drancy.",
  "SiriActionDataType": "DIGITAL",
  "SiriSituationNumber": "77777777-8888-4999-8aaa-111111111111",
  "SiriProgress": "published",
  "GtfsCause": 1,
  "GtfsSeverity": 4,
  "versionedAtTime": "2026-12-22T14:07:37.305Z",
  "validityStart": "2026-12-22T11:30:11.000Z",
  "validityEnd": "2026-12-22T17:30:00.000Z",
  "affectedSections": [
    { "firstStop": "IDFM:monomodalStopPlace:43071", "lastStop": "IDFM:monomodalStopPlace:45102" },
    { "firstStop": "IDFM:monomodalStopPlace:45102", "lastStop": "IDFM:monomodalStopPlace:43071" }
  ]
}
```

> [!IMPORTANT]
> A reason explains a disruption. It does not say that this user's journey is late or cancelled. A service with a `cancel_reason` is often cancelled for only some of its stops. Take the delay from the expected times and the cancellation from the user's own stops, and use the reason only to explain them.

### Members of a reason

| Member | Presence | Description |
|--------|----------|-------------|
| `summary` | Always | The reason, as text that can be shown to a passenger |
| `description` | Optional | A longer explanation. It can run to several paragraphs |
| `serviceResumptionTime` | Optional, on `cancel_reason` | When the service is expected to resume, in UTC. It is read from the operator's text, so treat it as an estimate |
| `source` | Always | Where the information came from. In this table, `SIRI` marks the members present when `source` is `SIRI`, as it is for France, and `X` those present when it is `X`, for social media |
| `version` | Always | The version of this format |
| `GtfsSeverity` | `SIRI` and `X` | How serious the disruption is. See [Severity, cause and effect](#severity-cause-and-effect) |
| `GtfsCause` | `SIRI` and `X` | The type of cause. See [Severity, cause and effect](#severity-cause-and-effect) |
| `SiriProgress` | `SIRI` | `published` or `closing` while the disruption continues, and `closed` when it has ended. See [Reasons that have ended](#reasons-that-have-ended) |
| `SiriSituationNumber` | `SIRI` | The disruption's id. It stays the same when the text is updated and when the disruption ends |
| `versionedAtTime` | `SIRI` | When this version of the text was published, in UTC |
| `validityStart`, `validityEnd` | `SIRI` | When the disruption itself begins and ends, in UTC. See [Planned disruption](#planned-disruption) |
| `affectedSections`, `affectedStops` | `SIRI`, optional | The part of the route that is affected. See [The part of the route affected](#the-part-of-the-route-affected) |
| `SiriActionDataType` | `SIRI`, optional | Where the operator published the text: `DIGITAL` for websites and apps, `GARE` for screens at stations, `BORD` for screens on board |

Other members can be present. Ignore any that you do not recognise.

### Reasons that have ended

In France, the end of a disruption is itself published as a reason. The journey planner API leaves these out, but they can appear in a journey's status and events. Such a reason has the same kind as before, `SiriProgress` is `closed`, and `summary` begins with *Fin de perturbation* (end of disruption), in French only:

```json
{
  "version": "1.0",
  "source": "SIRI",
  "summary": "Fin de perturbation: Ligne R : Montereau - Paris Gare de Lyon forte affluence",
  "SiriProgress": "closed",
  "GtfsSeverity": 2
}
```

> [!WARNING]
> Check `SiriProgress` before you show a reason. A `delay_reason` whose `SiriProgress` is `closed` means that the disruption is over. Shown as it stands, it tells the passenger the opposite.

`GtfsSeverity` does not replace this check. It is always `2` when a disruption has ended, but disruptions that continue can also be `2`.

### Planned disruption

A planned disruption is published before it begins, often by several weeks, and applies from the moment it is published. The planner leaves it out of a leg that arrives before the work begins. Elsewhere, such as on a service, a stop or a route, an alert in December can be about engineering work in January.

| Field | What it says |
|-------|--------------|
| `effectiveStartDate` of the alert | When the text was published. It is not when the work begins |
| `validityStart` of the reason | When the disruption begins. Do not show the reason for a leg that ends before this |
| `validityEnd` of the reason | When the disruption ends, or, for work repeated on several nights, when the first of them ends |
| `effectiveEndDate` of the alert | When the whole notice ends |

For work repeated on certain nights or at weekends, only the text of `description` gives the dates. Show the passenger that text, and do not conclude from the alert alone that their service is affected.

### The part of the route affected

| Member | Contents | Applies to a user who |
|--------|----------|------------------------|
| `affectedSections` | A list of sections. Each has a `firstStop` and a `lastStop`, in the direction of travel affected. A disruption in both directions has two entries, one for each | Travels through any of the section, in that direction |
| `affectedStops` | A list of single stops, in no particular order | Boards or gets off at one of them |

The stops are in the form of `{stop}`. When neither member is present, the reason applies to the whole route.

A user who gets off at `firstStop`, or boards at `lastStop`, does not travel through the section, so it does not affect them.

### Reasons from social media

`tweet_delay_reason` and `tweet_cancel_reason` are taken from an operator's posts on X, and are published for some lines in France. They are in French, and apply from the time of the post for one hour. They have `version`, `source`, `summary`, `description`, `GtfsCause` and `GtfsSeverity`, as other reasons do, and these members:

| Member | Type | Description |
|--------|------|-------------|
| `tweetId`, `tweetUrl` | String | The id of the first post, and a link to it. They do not change when replies are added |
| `account` | String | The operator's account |
| `createdAt` | String | When the first post was made, in UTC |
| `hashtags` | List of strings | The hashtags in the first post |
| `mediaUrls` | List of strings, optional | Images and videos in the first post |
| `threadUpdates` | List of objects | The operator's later replies, oldest first, each with `tweetId`, `tweetUrl`, `text` and `createdAt`. Empty when there are none |

`summary` is the first 100 characters of the first post, and `description` is all of it. Neither changes when the operator replies. To learn whether the disruption has ended, read the last entry in `threadUpdates`.

## Severity, cause and effect

`GtfsSeverity` and `GtfsCause`, inside a reason, are numbers from the GTFS Realtime standard. The planner's `alertSeverityLevel` and `alertCause` hold the names.

| `GtfsSeverity` | `alertSeverityLevel` | Meaning |
|----------------|----------------------|---------|
| `1` | `UNKNOWN_SEVERITY` | Not stated |
| `2` | `INFO` | For information |
| `3` | `WARNING` | A disruption with some effect, such as minor delays |
| `4` | `SEVERE` | A serious disruption, such as major delays or a cancellation |

| `GtfsCause` | `alertCause` |
|-------------|--------------|
| `1` | `UNKNOWN_CAUSE` |
| `2` | `OTHER_CAUSE` |
| `3` | `TECHNICAL_PROBLEM` |
| `4` | `STRIKE` |
| `5` | `DEMONSTRATION` |
| `6` | `ACCIDENT` |
| `7` | `HOLIDAY` |
| `8` | `WEATHER` |
| `9` | `MAINTENANCE` |
| `10` | `CONSTRUCTION` |
| `11` | `POLICE_ACTIVITY` |
| `12` | `MEDICAL_EMERGENCY` |

Do not rely on these fields to decide what an alert means:

- **Severity is not set on every alert.** In Great Britain, reasons and cancellations have `UNKNOWN_SEVERITY`, however serious they are. A `cancellation_cleared` is `SEVERE`, although it is good news.
- **The cause is usually `UNKNOWN_CAUSE`.** The text of the reason says more.
- **`alertEffect` is normally `UNKNOWN_EFFECT`.** The kind of the alert says what its effect is.

## Language

Only reasons are written in a language. The languages available depend on the region, and not every reason is available in all of them:

| Region | Languages of a reason |
|--------|-----------------------|
| `GB` | English (`en`), and in most cases Welsh (`cy`) |
| `FR` | French (`fr`), and in many cases English (`en`) and Spanish (`es`). The end of a disruption is in French only |

In the journey planner API, choose the language with the `language` argument of `alertDescriptionText`. Always give it, and give one that the region has. If you leave it out, or ask for a language that is not available, you receive one of the others: in Great Britain, that is Welsh.

In a journey's status and events, each reason is in one language: the user's own when it is available, and otherwise English, or the language it was published in.

## Alerts in a journey's status

Journey Alerts keeps the alerts that concern a registered journey in `liveLegData.additionalData`, in three parts:

| Part | What it holds |
|------|---------------|
| `origin` | Alerts about the stop where the leg starts |
| `destination` | Alerts about the stop where the leg ends |
| `trip` | Reasons, and alerts about other stops |

The following rules apply:

- **Each part holds one value of each kind**, the latest.
- **A status holds either a `delay_reason` or a `cancel_reason`, not both.** When one replaces the other, the earlier one is kept under the name `delay_reason_closed` or `cancel_reason_closed`. It no longer applies, so do not show it.
- **A reason that has ended can still be in `delay_reason`**, with `SiriProgress` set to `closed`. This is different from `delay_reason_closed`. See [Reasons that have ended](#reasons-that-have-ended).
- **Read `stopId` in a `cancellation_v2`.** It can be in `trip` even when it concerns the first or last stop of the leg.
- **Reasons are filtered for you.** A reason whose `affectedSections` do not touch the leg is left out.

Four fields of the status are set from these alerts. Use them in preference to the alerts themselves:

| Field of the status | Set from |
|---------------------|----------|
| `originCancelled`, `destinationCancelled` | `cancellation` and `cancellation_cleared` at that stop |
| `originDelayed` | `departure_delayed` at the first stop |
| `destinationDelayed` | `arrival_delayed` at the last stop |

## Reading alerts in code

This function takes the kind and the value of any alert, from the planner, a status or an event. It returns what the alert says, or `null` when there is nothing to show:

```javascript
const ABOUT_A_STOP = new Set(["platform", "carriages", "departure_delayed", "arrival_delayed"]);
const REASONS = new Set(["delay_reason", "cancel_reason", "planned_delay_reason", "planned_cancel_reason"]);

function readAlert(kind, value, legEnd) {
  if (ABOUT_A_STOP.has(kind)) {
    const colon = value.lastIndexOf(":"); // a stop's id can contain colons
    return { kind, stop: value.slice(0, colon), value: value.slice(colon + 1) };
  }
  if (kind === "cancellation" || kind === "cancellation_cleared") return { kind, stop: value };
  if (REASONS.has(kind)) {
    const reason = JSON.parse(value);
    if (reason.SiriProgress === "closed") return null; // the disruption is over
    if (reason.validityStart && new Date(reason.validityStart) > new Date(legEnd)) return null; // it has not begun
    return { kind, text: reason.summary, more: reason.description, severity: reason.GtfsSeverity };
  }
  return null; // a kind this example does not use
}
```

For example, `readAlert("platform", "IDFM:monomodalStopPlace:47876:M", legEnd)` returns the stop `IDFM:monomodalStopPlace:47876` and the value `M`.

For the alerts of a leg from the planner, these checks have already been made, and do no harm. For the alerts of a service, a stop or a route, also compare `affectedSections` and `affectedStops` with the user's own stops. In a journey's status, this has been done for `affectedSections`.

## See also

- [Planner reference](../journey-planner/reference.md#alert): the `Alert` type, and the queries that return alerts.
- [GraphQL types](graphql-types.md#livelegadditionaldata): the fields of a journey's status that hold alerts.
- [Events API](events-api.md): the events that an alert can produce.
- [Get live information](../journey-planner/live-information.md): how to ask the planner for live information.
- [Build notifications from events](../guides/building-notifications.md): how to turn alerts into text for a passenger.
