# Read departures

This page shows how to build a departure board: the next services from a stop, when they are expected, their platforms, and whether they are cancelled. It also covers arrivals, and the list of stops that a service calls at.

**On this page**

- [Before you begin](#before-you-begin)
- [Show the next departures](#show-the-next-departures)
  - [Work out the times](#work-out-the-times)
  - [Show platforms and carriages](#show-platforms-and-carriages)
  - [Mark cancelled services](#mark-cancelled-services)
- [Choose the period and the number](#choose-the-period-and-the-number)
- [Show departures from a whole station](#show-departures-from-a-whole-station)
- [Show departures from several stops](#show-departures-from-several-stops)
- [Show departures to one destination](#show-departures-to-one-destination)
- [Show arrivals](#show-arrivals)
- [Show the stops a service calls at](#show-the-stops-a-service-calls-at)
- [Troubleshooting](#troubleshooting)
- [Next steps](#next-steps)

> [!NOTE]
> The examples on this page were recorded on 22 December 2026, soon after 15:00, mostly at York. The stop ids can be sent as they are. A service's id changes with the timetable, so use one from a departure board of your own.

## Before you begin

You need an API key, the function or `curl` command in [Send a request](README.md#send-a-request), and the id of a stop ([Find stops](find-stops.md)).

## Show the next departures

A departure board is a field of a stop, `stoptimesWithoutPatterns`:

```graphql
query ($stop: String!, $n: Int!) {
  stop(id: $stop) {
    gtfsId
    name
    stoptimesWithoutPatterns(numberOfDepartures: $n, omitNonPickups: true) {
      serviceDay
      scheduledDeparture
      realtimeDeparture
      departureDelay
      realtime
      realtimeState
      headsign
      trip {
        gtfsId
        route { mode shortName agency { name } }
        alerts(types: [STOPS_ON_TRIP]) {
          alertHeaderText
          alertDescriptionText(language: "en")
        }
      }
    }
  }
}
```

```json
{ "stop": "rail:YORK", "n": 10 }
```

These are the first two departures in the response, with only the alerts about York:

```json
{
  "data": {
    "stop": {
      "gtfsId": "rail:YORK",
      "name": "York",
      "stoptimesWithoutPatterns": [
        {
          "serviceDay": 1797897600,
          "scheduledDeparture": 54360,
          "realtimeDeparture": 55020,
          "departureDelay": 660,
          "realtime": true,
          "realtimeState": "UPDATED",
          "headsign": "Edinburgh",
          "trip": {
            "gtfsId": "rail:L18522-a1_P_2026-12-14_2026-12-24",
            "route": { "mode": "RAIL", "shortName": "L18522", "agency": { "name": "London North Eastern Railway" } },
            "alerts": [
              { "alertHeaderText": "platform", "alertDescriptionText": "YORK:5" },
              { "alertHeaderText": "carriages", "alertDescriptionText": "YORK:9" }
            ]
          }
        },
        {
          "serviceDay": 1797897600,
          "scheduledDeparture": 55020,
          "realtimeDeparture": 55020,
          "departureDelay": 0,
          "realtime": true,
          "realtimeState": "UPDATED",
          "headsign": "London Kings Cross",
          "trip": {
            "gtfsId": "rail:L18623-a1_P_2026-12-14_2026-12-24",
            "route": { "mode": "RAIL", "shortName": "L18623", "agency": { "name": "London North Eastern Railway" } },
            "alerts": [
              { "alertHeaderText": "carriages", "alertDescriptionText": "YORK:9" },
              { "alertHeaderText": "platform", "alertDescriptionText": "YORK:3" }
            ]
          }
        }
      ]
    }
  }
}
```

As a departure board, that reads:

| Scheduled | Destination | Operator | Expected | Platform | Carriages |
|-----------|-------------|----------|----------|----------|-----------|
| 15:06 | Edinburgh | London North Eastern Railway | 15:17 | 5 | 9 |
| 15:17 | London Kings Cross | London North Eastern Railway | On time | 3 | 9 |

- **Order.** Departures are in order of expected departure, so a late service can appear after one scheduled later.
- **`headsign`** is where the service is going, as shown on the vehicle. In some regions it is a code rather than a place, such as the names of trains in the Paris area.
- **`route.shortName`** is the line, for services that passengers know by a number or a letter, such as buses. For trains in Great Britain it is an internal code: do not show it.
- **`realtimeState`** is `UPDATED` when the service has live information, and `SCHEDULED` when the times are from the timetable alone. It does not say that a service is cancelled: see [Mark cancelled services](#mark-cancelled-services).

### Work out the times

Each time is a number of seconds after `serviceDay`, which is the start of the service's day in seconds since 1 January 1970 UTC:

| To get | Add | For the first departure |
|--------|-----|-------------------------|
| The scheduled departure | `serviceDay + scheduledDeparture` | `1797897600 + 54360`, which is 15:06 |
| The expected departure | `serviceDay + realtimeDeparture` | `1797897600 + 55020`, which is 15:17 |
| The delay | `departureDelay`, in seconds | `660`, which is 11 minutes |

Convert the result to the region's time zone to show it: see [Dates and times](README.md#dates-and-times). A service that runs past midnight belongs to the day it started, so its times can be more than `86400`. The sum is still correct.

### Show platforms and carriages

Platforms and carriages are alerts, because they are live information. `alerts(types: [STOPS_ON_TRIP])` returns the alerts for every stop the service calls at, so keep those for the stop your board is for. The value of each begins with the stop's id, without the part up to its first colon: `YORK:5` is platform 5 at `rail:YORK`.

```javascript
// The value of one kind of alert at one stop, or null: atStop(alerts, "platform", "rail:YORK") returns "5".
function atStop(alerts, kind, stopId) {
  const start = stopId.slice(stopId.indexOf(":") + 1) + ":";
  const alert = alerts.find((a) => a.alertHeaderText === kind && a.alertDescriptionText.startsWith(start));
  return alert ? alert.alertDescriptionText.slice(start.length) : null;
}
```

A platform is text, not a number: `5B` is a platform. When there is no `platform` alert, no platform has been announced, so leave the space empty.

### Mark cancelled services

> [!IMPORTANT]
> **A cancelled service stays on the board, and your board should show it as cancelled.** It keeps its scheduled time, and has a `cancellation` alert for the stop. Its `realtimeState` does not change, so check the alerts of every departure.

This is deliberate, and is what passengers are used to at a station: a service they expect is shown as cancelled, not removed. Show its scheduled time, with *Cancelled* in place of the expected time and the platform.

```javascript
const isCancelledAt = (alerts, stopId) =>
  alerts.some((a) => a.alertHeaderText === "cancellation" && a.alertDescriptionText === stopId.slice(stopId.indexOf(":") + 1));
```

A service can be cancelled at some stops and run to others, so check the stop where the traveller boards, and the stop where they get off if you know it. To say why, use the service's `cancel_reason`, which is an alert of the service itself: ask for `alerts(types: [TRIP, STOPS_ON_TRIP])`. See [Recognise a cancellation](live-information.md#recognise-a-cancellation).

## Choose the period and the number

These arguments of `stoptimesWithoutPatterns` decide what is on the board:

| Argument | Meaning | When not given |
|----------|---------|----------------|
| `startTime` | Show departures from this moment, in seconds since 1 January 1970 UTC | Now |
| `timeRange` | How far ahead to look, in seconds | One day |
| `numberOfDepartures` | The most departures to return | 5 |
| `omitNonPickups` | `true` leaves out services that cannot be boarded at the stop, such as those that end there | `false` |

For the departures from York between 09:00 and 10:00 on 6 January 2027, add `startTime: 1799226000, timeRange: 3600, numberOfDepartures: 100` to the query. For a date ahead, leave out `alerts`: there is seldom live information that far away, and the response is much quicker.

To show the departures after those on the board, send `startTime` again with the time of the last departure, and leave out any that you already have.

## Show departures from a whole station

Where each platform of a station is a stop of its own, ask for the station. The `station` query takes the station's id and has the same fields as `stop`. Ask for each departure's own `stop` as well:

```graphql
query ($station: String!, $n: Int!) {
  station(id: $station) {
    gtfsId
    name
    stoptimesWithoutPatterns(numberOfDepartures: $n, omitNonPickups: true) {
      serviceDay
      scheduledDeparture
      realtimeDeparture
      realtimeState
      headsign
      stop { gtfsId name }
      trip {
        route { mode shortName }
        alerts(types: [STOPS_ON_TRIP]) {
          alertHeaderText
          alertDescriptionText(language: "en")
        }
      }
    }
  }
}
```

```json
{ "station": "idfm:IDFM:63880", "n": 20 }
```

This is the response from Versailles Chantiers with one departure, a train on line C, and only its alerts about that stop:

```json
{
  "data": {
    "station": {
      "gtfsId": "idfm:IDFM:63880",
      "name": "Versailles Chantiers",
      "stoptimesWithoutPatterns": [
        {
          "serviceDay": 1797894000,
          "scheduledDeparture": 58830,
          "realtimeDeparture": 58860,
          "realtimeState": "UPDATED",
          "headsign": "DELI",
          "stop": { "gtfsId": "idfm:IDFM:monomodalStopPlace:43219", "name": "Versailles Chantiers" },
          "trip": {
            "route": { "mode": "RAIL", "shortName": "C" },
            "alerts": [{ "alertHeaderText": "platform", "alertDescriptionText": "IDFM:monomodalStopPlace:43219:B" }]
          }
        }
      ]
    }
  }
}
```

The platform, `B`, is found with the departure's own stop: `atStop(alerts, "platform", "idfm:IDFM:monomodalStopPlace:43219")`. The station's departures include buses, so filter by `route.mode` to show trains only. See [Use a station with several platforms](find-stops.md#use-a-station-with-several-platforms).

## Show departures from several stops

One request can return the departures from several stops. Use `stops` with their ids, or `stopsByRadius` for every stop near a place:

```graphql
query ($lat: Float!, $lon: Float!, $radius: Int!) {
  stopsByRadius(lat: $lat, lon: $lon, radius: $radius, first: 5) {
    edges {
      node {
        distance
        stop {
          gtfsId
          name
          vehicleMode
          stoptimesWithoutPatterns(numberOfDepartures: 3, omitNonPickups: true) {
            serviceDay
            scheduledDeparture
            realtimeDeparture
            headsign
          }
        }
      }
    }
  }
}
```

```json
{ "lat": 52.4008, "lon": -1.5135, "radius": 400 }
```

Each stop in the response has its own list, in the same form as above.

## Show departures to one destination

A departure board lists every service, wherever it goes. To show only services that call at a particular stop, plan between the two stops with no changes allowed:

```graphql
query ($from: String!, $to: String!, $when: OffsetDateTime!) {
  planConnection(
    origin: { location: { stopLocation: { stopLocationId: $from } } }
    destination: { location: { stopLocation: { stopLocationId: $to } } }
    dateTime: { earliestDeparture: $when }
    searchWindow: "PT3H"
    first: 5
    modes: { transitOnly: true, transit: { transit: [{ mode: RAIL }] } }
    preferences: { transit: { transfer: { maximumTransfers: 0 } } }
  ) {
    edges {
      node {
        start
        end
        numberOfTransfers
        legs {
          id
          headsign
          realtimeState
          start { scheduledTime estimated { time delay } }
          end { scheduledTime estimated { time delay } }
          trip { gtfsId }
        }
      }
    }
  }
}
```

```json
{ "from": "rail:YORK", "to": "rail:EDINBUR", "when": "2026-12-22T15:14:00+00:00" }
```

The response has five trains to Edinburgh. This is the first, the 15:06, which is running late and can still be caught:

```json
{
  "data": {
    "planConnection": {
      "edges": [
        {
          "node": {
            "start": "2026-12-22T15:17:00Z",
            "end": "2026-12-22T17:32:00Z",
            "numberOfTransfers": 0,
            "legs": [
              {
                "id": "rO0ABXdxABhTQ0hFRFVMRURfVFJBTlNJVF9MRUdfVjMAJnJhaWw6TDE4NTIyLWExX1BfMjAyNi0xMi0xNF8yMDI2LTEyLTI0AAoyMDI2LTEyLTIyAAAABAAAAAgACXJhaWw6WU9SSwAMcmFpbDpFRElOQlVSAAA=",
                "headsign": "Edinburgh",
                "realtimeState": "UPDATED",
                "start": {
                  "scheduledTime": "2026-12-22T15:06:00Z",
                  "estimated": { "time": "2026-12-22T15:17:00Z", "delay": "PT11M" }
                },
                "end": { "scheduledTime": "2026-12-22T17:32:00Z", "estimated": { "time": "2026-12-22T17:32:00Z", "delay": "PT0S" } },
                "trip": { "gtfsId": "rail:L18522-a1_P_2026-12-14_2026-12-24" }
              }
            ]
          }
        }
      ]
    }
  }
}
```

This form also gives the arrival time and the leg's `id`, which you can use to [check the journey later](live-information.md#check-a-planned-journey) or to register it. Cancelled services are included here too, so add `alerts` to the leg and mark them.

## Show arrivals

The same list holds arrivals. Leave out `omitNonPickups`, and ask for the arrival times and for whether passengers can get off:

```graphql
query ($stop: String!, $n: Int!) {
  stop(id: $stop) {
    stoptimesWithoutPatterns(numberOfDepartures: $n) {
      serviceDay
      scheduledArrival
      realtimeArrival
      dropoffType
      trip { gtfsId route { longName } }
    }
  }
}
```

```json
{ "stop": "rail:KNGX", "n": 20 }
```

Keep the entries whose `dropoffType` is not `NONE`: the others begin at the stop. For a service that ends at the stop, `headsign` is the stop itself, so show where it has come from instead: the first stop in [the stops it calls at](#show-the-stops-a-service-calls-at). For trains in Great Britain, `route.longName` also begins with it, as in `Plymouth - Aberdeen`.

## Show the stops a service calls at

For the service a user picks from the board, ask the `trip` query for its stops. Give the service's `trip.gtfsId`, and the service's day as `YYYYMMDD`:

```graphql
query ($trip: String!, $date: String!) {
  trip(id: $trip) {
    gtfsId
    tripHeadsign
    route { mode shortName longName agency { name } }
    alerts(types: [TRIP, STOPS_ON_TRIP]) {
      alertHeaderText
      alertDescriptionText(language: "en")
      effectiveStartDate
      effectiveEndDate
    }
    stoptimesForDate(serviceDate: $date) {
      stopPosition
      scheduledArrival
      scheduledDeparture
      realtimeArrival
      realtimeDeparture
      realtimeState
      stop { gtfsId name }
    }
  }
}
```

```json
{
  "trip": "rail:W01497-a1_P_2026-12-14_2026-12-24",
  "date": "20261222"
}
```

This service runs from Plymouth to Aberdeen and calls at 37 stops. The response is shown with three of them, and with only the alert that gives the reason for its delay:

```json
{
  "data": {
    "trip": {
      "gtfsId": "rail:W01497-a1_P_2026-12-14_2026-12-24",
      "tripHeadsign": "Aberdeen",
      "route": {
        "mode": "RAIL",
        "shortName": "W01497",
        "longName": "Plymouth - Aberdeen",
        "agency": { "name": "CrossCountry" }
      },
      "alerts": [
        {
          "alertHeaderText": "delay_reason",
          "alertDescriptionText": "{\"version\":\"1.0\",\"source\":\"DARWIN\",\"summary\":\"This service has been delayed by overcrowding\"}",
          "effectiveStartDate": 1797952641,
          "effectiveEndDate": null
        }
      ],
      "stoptimesForDate": [
        {
          "stopPosition": 18,
          "scheduledArrival": 54120,
          "scheduledDeparture": 54600,
          "realtimeArrival": 55080,
          "realtimeDeparture": 55140,
          "realtimeState": "UPDATED",
          "stop": { "gtfsId": "rail:LEEDS", "name": "Leeds" }
        },
        {
          "stopPosition": 19,
          "scheduledArrival": 55920,
          "scheduledDeparture": 56160,
          "realtimeArrival": 56460,
          "realtimeDeparture": 56520,
          "realtimeState": "UPDATED",
          "stop": { "gtfsId": "rail:YORK", "name": "York" }
        },
        {
          "stopPosition": 20,
          "scheduledArrival": 57840,
          "scheduledDeparture": 58080,
          "realtimeArrival": 58140,
          "realtimeDeparture": 58200,
          "realtimeState": "UPDATED",
          "stop": { "gtfsId": "rail:DLTN", "name": "Darlington" }
        }
      ]
    }
  }
}
```

- **Order.** Stops are in calling order. Those after the user's stop are where they can get off.
- **Times.** They are in seconds after the start of the service's day, as on a departure board. Add them to the `serviceDay` you already have. This service is 6 minutes late from York (`56520 - 56160 = 360` seconds) and 2 minutes late from Darlington.
- **Cancelled stops.** A stop with a `cancellation` alert is not served.

Work out the service's day from `serviceDay` in the region's time zone, not in UTC. In Paris, midnight is 23:00 UTC on the day before:

```javascript
const serviceDate = new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Paris" })
  .format(new Date(serviceDay * 1000))
  .replaceAll("-", "");
```

## Troubleshooting

| Symptom | Cause | Resolution |
|---------|-------|------------|
| A cancelled service is shown as running | The cancellation is in the alerts, not in `realtimeState` | [Mark cancelled services](#mark-cancelled-services) |
| `stop` is `null` | The id is of a station with several platforms, or belongs to another region | Use the `station` query, or [search by name](find-stops.md#search-by-name) |
| The board includes services that end at the stop | `omitNonPickups` was not sent | Send `omitNonPickups: true` |
| The board is slow | It asks for the alerts of many departures | Ask for fewer departures, or leave out `alerts` ([Keep requests fast](README.md#keep-requests-fast)) |
| `stoptimesForDate` is empty | The date is not one on which the service runs, or was worked out in UTC | Work out the date in the region's time zone |

## Next steps

- [Get live information](live-information.md): delays, cancellations and their reasons, in more detail.
- [Plan journeys](plan-journeys.md): plan a journey with changes.
- [Planner reference](reference.md#stop): the arguments of a departure board, and every field of a departure described here.
- [Step 3, option B: read a departure board](../guides/03-finding-a-journey.md#option-b-read-a-departure-board): register the service that a user picks from a board.
