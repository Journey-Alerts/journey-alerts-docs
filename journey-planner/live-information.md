# Get live information

This page shows how to read live information from the journey planner: expected times, cancellations, platforms and the reasons for delays. It covers a journey you have already planned and a whole service, and applies equally to live information inside a plan or on a departure board.

**On this page**

- [Before you begin](#before-you-begin)
- [Where live information appears](#where-live-information-appears)
- [Check a planned journey](#check-a-planned-journey)
- [Show the platform](#show-the-platform)
- [Recognise a cancellation](#recognise-a-cancellation)
- [Read the alerts](#read-the-alerts)
  - [Kinds of alert](#kinds-of-alert)
  - [Reasons for delays and cancellations](#reasons-for-delays-and-cancellations)
- [Check a whole service](#check-a-whole-service)
- [Keep a page up to date](#keep-a-page-up-to-date)
- [Troubleshooting](#troubleshooting)
- [Next steps](#next-steps)

> [!NOTE]
> The examples on this page were recorded on 22 December 2026, between 15:00 and 15:30. A leg's `id` stops being valid when the timetable is next updated, so use one from a plan of your own.

## Before you begin

You need an API key, the function or `curl` command in [Send a request](README.md#send-a-request), and either a leg's `id` from a plan ([Plan journeys](plan-journeys.md)) or a service's id from a departure board ([Read departures](departures.md)).

A service has live information when it is running or soon will be. Before that, you receive the timetable. How much live information there is depends on the region and the operator.

## Where live information appears

| In | Field | Meaning |
|----|-------|---------|
| A leg, in a plan or from `leg` | `start.estimated`, `end.estimated` | The expected time (`time`), and how late that is (`delay`, as an ISO 8601 duration such as `PT5M` for five minutes). `null` when there is no live information |
| A leg, in a plan or from `leg` | `realTime`, `realtimeState` | Whether there is live information. `SCHEDULED` means the timetable only, and `UPDATED` that live information has been applied |
| A leg, in a plan or from `leg` | `alerts` | Everything else that is known: cancellations, reasons, and the platforms and carriages at the stops after the first. For the platform where the user boards, see [Show the platform](#show-the-platform) |
| A departure, or a stop that a service calls at | `realtimeDeparture`, `realtimeArrival` | The expected times, in seconds after `serviceDay` |
| A departure, or a stop that a service calls at | `departureDelay`, `arrivalDelay` | How late, in seconds |
| A service, from `trip` or a departure | `alerts(types: [TRIP, STOPS_ON_TRIP])` | The alerts about the service, and about every stop it calls at |

> [!IMPORTANT]
> **A cancellation is an alert.** A cancelled service stays in the results, and a `cancellation` alert says that it is not running. The schema also has a `realtimeState` of `CANCELED`, which is not used. Always ask for `alerts`, and [show cancelled services as cancelled](#recognise-a-cancellation).

## Check a planned journey

Pass a leg's `id` to the `leg` query to get its latest live information. For a journey with changes, send one request for each leg.

```graphql
query ($id: String!) {
  leg(id: $id) {
    mode
    headsign
    realTime
    realtimeState
    start { scheduledTime estimated { time delay } }
    end { scheduledTime estimated { time delay } }
    from { stop { gtfsId name } }
    to { stop { gtfsId name } }
    trip { gtfsId }
    alerts {
      alertHeaderText
      alertDescriptionText(language: "en")
      effectiveStartDate
      effectiveEndDate
    }
  }
}
```

```json
{
  "id": "rO0ABXduABhTQ0hFRFVMRURfVFJBTlNJVF9MRUdfVjMAJnJhaWw6VzAxNDk3LWExX1BfMjAyNi0xMi0xNF8yMDI2LTEyLTI0AAoyMDI2LTEyLTIyAAAAEgAAABQACXJhaWw6WU9SSwAJcmFpbDpEUkhNAAA="
}
```

```json
{
  "data": {
    "leg": {
      "mode": "RAIL",
      "headsign": "Aberdeen",
      "realTime": true,
      "realtimeState": "UPDATED",
      "start": {
        "scheduledTime": "2026-12-22T15:36:00Z",
        "estimated": { "time": "2026-12-22T15:42:00Z", "delay": "PT6M" }
      },
      "end": {
        "scheduledTime": "2026-12-22T16:24:00Z",
        "estimated": { "time": "2026-12-22T16:24:00Z", "delay": "PT0S" }
      },
      "from": {
        "stop": { "gtfsId": "rail:YORK", "name": "York" }
      },
      "to": {
        "stop": { "gtfsId": "rail:DRHM", "name": "Durham" }
      },
      "trip": {
        "gtfsId": "rail:W01497-a1_P_2026-12-14_2026-12-24"
      },
      "alerts": [
        {
          "alertHeaderText": "platform",
          "alertDescriptionText": "DRHM:2",
          "effectiveStartDate": 1797952564,
          "effectiveEndDate": 1797956700
        },
        {
          "alertHeaderText": "delay_reason",
          "alertDescriptionText": "{\"version\":\"1.0\",\"source\":\"DARWIN\",\"summary\":\"This service has been delayed by overcrowding\"}",
          "effectiveStartDate": 1797952641,
          "effectiveEndDate": null
        },
        {
          "alertHeaderText": "platform",
          "alertDescriptionText": "DLTN:1",
          "effectiveStartDate": 1797952641,
          "effectiveEndDate": 1797955800
        }
      ]
    }
  }
}
```

The response shows the following:

- The 15:36 from York is expected at 15:42, six minutes late (`start`). It is expected to have made up the time by Durham (`end`).
- It is late because of overcrowding (the `delay_reason` alert).
- It will use platform 2 at Durham (the `platform` alert for `DRHM`). The other `platform` alert is for Darlington, where the train calls on the way. The platform at York is not in the alerts of the leg: see [Show the platform](#show-the-platform).

When `leg` is `null`, the `id` is no longer valid, because the timetable has been updated. Plan the journey again, and take the itinerary with the same scheduled times.

You can ask for the same fields on the legs of a plan, so a list of journeys can show live information from the start.

For a journey with changes, compare the expected arrival of each leg with the expected departure of the next. The planner does not report that a connection you planned earlier can no longer be made.

## Show the platform

**The platform is always an alert**, in every region where platforms are known. Do not read it from a stop's `platformCode`, which is part of the timetable and is empty in many regions.

The alerts of a **leg** give the platform where the user gets off, and usually leave out the one where they board. That alert ends when the service departs, which is the moment the leg begins. The alerts of the leg's **service** have both, so ask for the `trip` of the leg with its alerts. The number of carriages works in the same way.

```graphql
query ($id: String!) {
  leg(id: $id) {
    start { scheduledTime }
    from { stop { gtfsId name } }
    alerts { alertHeaderText alertDescriptionText(language: "en") }
    trip {
      gtfsId
      alerts(types: [STOPS_ON_TRIP]) {
        alertHeaderText
        alertDescriptionText(language: "en")
        effectiveEndDate
      }
    }
  }
}
```

```json
{
  "id": "rO0ABXduABhTQ0hFRFVMRURfVFJBTlNJVF9MRUdfVjMAJnJhaWw6TDE4NTA3LWExX1BfMjAyNi0xMi0xNF8yMDI2LTEyLTIzAAoyMDI2LTEyLTIzAAAAAwAAAAYACXJhaWw6WU9SSwAJcmFpbDpEUkhNAAA="
}
```

This is the 17:30 from York to Durham, recorded at 16:50 on 23 December 2026. The alerts of the `trip` are shown for York only:

```json
{
  "data": {
    "leg": {
      "start": { "scheduledTime": "2026-12-23T17:30:00Z" },
      "from": {
        "stop": { "gtfsId": "rail:YORK", "name": "York" }
      },
      "alerts": [
        { "alertHeaderText": "carriages", "alertDescriptionText": "NLRTN:5" },
        { "alertHeaderText": "platform", "alertDescriptionText": "NLRTN:2" },
        { "alertHeaderText": "carriages", "alertDescriptionText": "DLTN:5" },
        { "alertHeaderText": "platform", "alertDescriptionText": "DLTN:4" }
      ],
      "trip": {
        "gtfsId": "rail:L18507-a1_P_2026-12-14_2026-12-23",
        "alerts": [
          { "alertHeaderText": "carriages", "alertDescriptionText": "YORK:5", "effectiveEndDate": 1798047000 },
          { "alertHeaderText": "platform", "alertDescriptionText": "YORK:5B", "effectiveEndDate": 1798047000 }
        ]
      }
    }
  }
}
```

The train leaves York from platform 5B, with five carriages. Neither is in the leg's own alerts. This function reads them:

```javascript
// The platform or the number of carriages where the user boards, or null:
// atBoarding(leg, "platform") returns "5B".
function atBoarding(leg, kind) {
  const start = leg.from.stop.gtfsId.slice(leg.from.stop.gtfsId.indexOf(":") + 1) + ":";
  const anHourBefore = Date.parse(leg.start.scheduledTime) / 1000 - 3600;
  const alert = leg.trip.alerts.find((a) =>
    a.alertHeaderText === kind && a.alertDescriptionText.startsWith(start) &&
    (a.effectiveEndDate === null || a.effectiveEndDate > anHourBefore));
  return alert ? alert.alertDescriptionText.slice(start.length) : null;
}
```

A service can run on several days under one id, and its alerts can be about an earlier day than the leg. The check of `effectiveEndDate` leaves those out.

## Recognise a cancellation

The planner keeps cancelled services in its results on purpose, as a station's departure board does. A traveller who expects the 15:27 needs to see that it is cancelled, and would be confused if it were missing. Show the service at its scheduled time, marked as cancelled.

A cancelled service has a `cancellation` alert for each stop that it no longer serves. The value is the stop's id without the part up to its first colon. This is the 15:27 from Leeds to New Pudsey, asked for with the same query. It is shown without its alerts of other kinds and at other stops:

```json
{
  "data": {
    "leg": {
      "mode": "RAIL",
      "headsign": "Halifax",
      "realTime": true,
      "realtimeState": "UPDATED",
      "start": {
        "scheduledTime": "2026-12-22T15:27:00Z",
        "estimated": { "time": "2026-12-22T15:27:00Z", "delay": "PT0S" }
      },
      "end": {
        "scheduledTime": "2026-12-22T15:38:00Z",
        "estimated": { "time": "2026-12-22T15:38:00Z", "delay": "PT0S" }
      },
      "from": {
        "stop": { "gtfsId": "rail:LEEDS", "name": "Leeds" }
      },
      "to": {
        "stop": { "gtfsId": "rail:NPUD", "name": "New Pudsey" }
      },
      "trip": {
        "gtfsId": "rail:W09236-a_P_2026-12-14_2027-02-21"
      },
      "alerts": [
        {
          "alertHeaderText": "cancel_reason",
          "alertDescriptionText": "{\"version\":\"1.0\",\"source\":\"DARWIN\",\"summary\":\"This service has been cancelled because of a road vehicle colliding with level crossing barriers\"}",
          "effectiveStartDate": 1797945887,
          "effectiveEndDate": null
        },
        {
          "alertHeaderText": "cancellation",
          "alertDescriptionText": "LEEDS",
          "effectiveStartDate": 1797945887,
          "effectiveEndDate": null
        },
        {
          "alertHeaderText": "cancellation",
          "alertDescriptionText": "NPUD",
          "effectiveStartDate": 1797945887,
          "effectiveEndDate": null
        }
      ]
    }
  }
}
```

The train is cancelled at both Leeds and New Pudsey. Its times are still the scheduled ones, and `realtimeState` is `UPDATED`, so the alerts are what tell you. The leg cannot be made if either of its stops is cancelled:

```javascript
const withoutFeed = (stopId) => stopId.slice(stopId.indexOf(":") + 1);

function isCancelled(leg) {
  const ends = [leg.from.stop.gtfsId, leg.to.stop.gtfsId].map(withoutFeed);
  return leg.alerts.some((a) => a.alertHeaderText === "cancellation" && ends.includes(a.alertDescriptionText));
}
```

- **Plans include cancelled services.** `planConnection` does not route around them. Check every leg on public transport, and show an itinerary with a cancelled leg as not running, so that the user can choose another. If too few of the itineraries can be made, ask for the next page.
- **Check the two stops of the leg, and no others.** A service can miss a stop on the way and still serve the user's journey. A `cancel_reason` by itself does not mean that this leg is cancelled.
- **`cancellation_v2` names the nearest stops that are still served.** See [`cancellation`, `cancellation_v2` and `cancellation_cleared`](../reference/alerts.md#cancellation-cancellation_v2-and-cancellation_cleared).

## Read the alerts

Each alert has a kind, in `alertHeaderText`, and a value, in `alertDescriptionText`.

### Kinds of alert

These are the kinds you are most likely to meet. `{stop}` is the stop's id without the part up to its first colon: `YORK` for `rail:YORK`.

| `alertHeaderText` | `alertDescriptionText` | Meaning |
|-------------------|------------------------|---------|
| `platform` | `{stop}:{platform}`, for example `YORK:5` | The platform the service uses at that stop |
| `carriages` | `{stop}:{number}`, for example `YORK:9` | How many carriages the service has at that stop |
| `cancellation` | `{stop}`, for example `LEEDS` | The service does not call at that stop |
| `cancellation_cleared` | `{stop}` | A call that had been cancelled is running after all |
| `departure_delayed`, `arrival_delayed` | `{stop}:true` or `{stop}:false` | `true` when the service is delayed at that stop and it is not known by how long. Do not present its expected time as reliable. `false` does not mean that the service is on time |
| `delay_reason`, `cancel_reason` | A string containing JSON | Why the service is delayed, or why it, or part of it, is cancelled |
| `planned_delay_reason`, `planned_cancel_reason` | A string containing JSON | A disruption that was planned in advance, such as engineering work |

[Live alerts](../reference/alerts.md) defines every kind in full, and which are present in each region. When you read alerts, note these points:

- **Alerts that no longer apply are left out.** On a leg or a service, you receive the latest alert of each kind for each stop, and only while it applies. See [What the planner leaves out](../reference/alerts.md#what-the-planner-leaves-out).
- **A stop's id can contain colons**, as many do in France. To separate the stop from the value, split at the last colon.
- **Ignore any kind you do not recognise.** New kinds are added over time.

### Reasons for delays and cancellations

The value of a reason is a string containing a JSON object. Parsing the `delay_reason` above gives:

```json
{
  "version": "1.0",
  "source": "DARWIN",
  "summary": "This service has been delayed by overcrowding"
}
```

`summary` is a sentence that can be shown to a passenger. In some regions there is also a `description`, with a longer explanation, and other members that say when the disruption applies and which part of the route is affected. See [Members of a reason](../reference/alerts.md#members-of-a-reason).

A reason explains a disruption. It does not say how late the service is: take that from the expected times.

**Always state the language you want** with the `language` argument, as in `alertDescriptionText(language: "en")`. If you leave it out, the language may not be the one you expect. See [Language](../reference/alerts.md#language).

## Check a whole service

To follow a service rather than a leg, for example one that a user picked from a departure board, use the `trip` query. It gives the expected times at every stop and the alerts for the whole service. The request and its response are in [Show the stops a service calls at](departures.md#show-the-stops-a-service-calls-at).

To find the alerts for one stop, look for those whose value is that stop, or begins with that stop and a colon.

## Keep a page up to date

The planner answers when you ask. It does not send updates.

| Situation | What to do |
|-----------|------------|
| A user has a journey or a board open | Ask again every 30 to 60 seconds while the page is visible, and stop when it is not |
| Many users look at the same board or service | Ask once from your server, and share the response between them |
| A user should hear of changes when no page is open | [Register the journey](README.md#follow-a-journey-you-have-planned). Journey Alerts then sends your system an event for each change, and you do not have to ask |

Each request costs 5 from your key's budget, which allows 24 a minute unless a different figure has been agreed. See [Rate limits](../reference/errors-and-limits.md#rate-limits).

## Troubleshooting

| Symptom | Cause | Resolution |
|---------|-------|------------|
| A cancelled service appears to be on time | The cancellation is in the alerts, not in `realtimeState` | [Recognise a cancellation](#recognise-a-cancellation) |
| `leg` is `null` | The timetable has been updated since the plan | Plan the journey again |
| `estimated` is `null` | The service has no live information, or none yet | Show the scheduled time |
| There is no platform where the user boards | You are reading the alerts of the leg | Read the alerts of the leg's `trip`: see [Show the platform](#show-the-platform) |
| There is no platform in the alerts of the `trip` either | None has been announced | Leave the space empty, and ask again nearer the time |
| A reason is in Welsh, or another language you did not expect | `language` was not given, or the region does not have that language | Give a language that the region has ([Language](../reference/alerts.md#language)) |

## Next steps

- [Live alerts](../reference/alerts.md): every kind of alert, and code that reads them.
- [Planner reference](reference.md#live-information): the fields that hold live information.
- [Step 4: Register a journey](../guides/04-registering-a-journey.md): have Journey Alerts watch the journey, and send your system an event when it changes.
