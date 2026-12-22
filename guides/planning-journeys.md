# Plan journeys

This page shows how to use the journey planner API on its own, to build a planning experience of your own: a search page, an internal tool, or a report. It covers planning by departure or arrival time, moving through results, and controlling which journeys are returned. You do not have to register a journey to use anything on this page.

**On this page**

- [How the planner fits into Journey Alerts](#how-the-planner-fits-into-journey-alerts)
- [Before you begin](#before-you-begin)
- [Choose the queries you need](#choose-the-queries-you-need)
- [Send a plan request](#send-a-plan-request)
  - [The query](#the-query)
  - [Plan by arrival time](#plan-by-arrival-time)
  - [Read the itineraries](#read-the-itineraries)
- [Set the search window](#set-the-search-window)
- [Show earlier and later journeys](#show-earlier-and-later-journeys)
- [Control which journeys are returned](#control-which-journeys-are-returned)
  - [Choose the kinds of transport](#choose-the-kinds-of-transport)
  - [Include or exclude operators](#include-or-exclude-operators)
  - [Limit changes and allow time for them](#limit-changes-and-allow-time-for-them)
  - [Stop on the way](#stop-on-the-way)
- [Plan from door to door](#plan-from-door-to-door)
  - [Drive to a station](#drive-to-a-station)
- [Show a journey in detail](#show-a-journey-in-detail)
- [Handle an empty result](#handle-an-empty-result)
- [Keep requests fast](#keep-requests-fast)
- [Information the planner does not supply](#information-the-planner-does-not-supply)
- [Add live updates to a planned journey](#add-live-updates-to-a-planned-journey)
- [Troubleshooting](#troubleshooting)
- [Next steps](#next-steps)

> [!NOTE]
> The examples on this page were recorded on 22 December 2026, for journeys from Coventry to Shrewsbury on 6 January 2027. Timetables change, so your results will differ. Change the date to one that is still ahead before you send any of these requests.

## How the planner fits into Journey Alerts

Journey Alerts is a service that follows people's journeys and keeps them informed. The journey planner is the part of it that produces the details of a trip, the stops, services and times, so that the trip can be registered and followed. That is what it is designed for.

It is also a complete planner, and you can use it by itself. Two approaches are supported:

| Approach | What you build | What Journey Alerts does after the plan |
|----------|----------------|-----------------------------------------|
| Plan and follow | Your user chooses a journey, and your system registers it | Monitors the journey, sends your system its events and, if you want, messages the user |
| Plan only | Your own search, tool or report, from the planner's responses | Nothing. A planned journey is not stored or monitored. To know whether it has changed, your system asks the planner again |

You can start with planning only and register journeys later, with the same responses. See [Add live updates to a planned journey](#add-live-updates-to-a-planned-journey).

## Before you begin

You need:

- an API key ([Step 1: Get access](01-getting-access.md)). If you only want to plan journeys, ask for a planner-only key: it needs no messaging platform or channel
- the region you are planning in, such as `gb` ([Region](02-key-concepts.md#region))
- the id of each stop you plan between ([Find stops](03-finding-a-journey.md#find-stops)), or the coordinates of each place

Read [Dates and times](02-key-concepts.md#dates-and-times) before you send a time to the planner. The other key concepts are about registered journeys, and you do not need them here.

## Choose the queries you need

| Your user wants to | Use | Described in |
|--------------------|-----|--------------|
| Find a stop by name | `stops` | [Search by name](03-finding-a-journey.md#search-by-name) |
| Find the stops near a place | `stopsByRadius` | [`stopsByRadius`](../reference/planner-api.md#stopsbyradius) |
| Plan a journey between two places | `planConnection` | This page |
| See the next departures from a stop | `stop`, with `stoptimesWithoutPatterns` | [Read a departure board](03-finding-a-journey.md#option-b-read-a-departure-board) |
| See every stop a service calls at | `trip` | [`trip`](../reference/planner-api.md#trip) |
| Check whether a planned service is on time | `leg` | [Live information for a leg](03-finding-a-journey.md#live-information-for-a-leg) |

## Send a plan request

Send every request on this page to the journey planner API, with your key, as described in [Make a planner request](03-finding-a-journey.md#make-a-planner-request).

### The query

One query serves every example on this page. Only its variables change, so each `json` block of variables that follows can be sent with this query as it stands.

```graphql
query (
  $origin: PlanLabeledLocationInput!
  $destination: PlanLabeledLocationInput!
  $dateTime: PlanDateTimeInput
  $searchWindow: Duration
  $first: Int
  $after: String
  $last: Int
  $before: String
  $modes: PlanModesInput
  $preferences: PlanPreferencesInput
  $via: [PlanViaLocationInput!]
) {
  planConnection(
    origin: $origin
    destination: $destination
    dateTime: $dateTime
    searchWindow: $searchWindow
    first: $first
    after: $after
    last: $last
    before: $before
    modes: $modes
    preferences: $preferences
    via: $via
  ) {
    pageInfo { startCursor endCursor hasNextPage hasPreviousPage searchWindowUsed }
    routingErrors { code description inputField }
    edges {
      node {
        start
        end
        duration
        numberOfTransfers
        walkDistance
        legs {
          mode
          transitLeg
          headsign
          start { scheduledTime estimated { time delay } }
          end { scheduledTime estimated { time delay } }
          from { name stop { gtfsId } }
          to { name stop { gtfsId } }
          route { shortName agency { gtfsId name } }
        }
      }
    }
  }
}
```

If you might register a journey later, also ask for each leg's `id`, `trip { gtfsId }` and `route { gtfsId }`.

### Plan by arrival time

This request asks for journeys that reach Shrewsbury by 12:00:

```json
{
  "origin": { "location": { "stopLocation": { "stopLocationId": "rail:COVNTRY" } } },
  "destination": { "location": { "stopLocation": { "stopLocationId": "rail:SHRWBY" } } },
  "dateTime": { "latestArrival": "2027-01-06T12:00:00+00:00" },
  "searchWindow": "PT3H",
  "first": 3,
  "modes": { "transitOnly": true }
}
```

To plan by departure time, send `earliestDeparture` in place of `latestArrival`.

> [!IMPORTANT]
> **Always send `searchWindow` with `latestArrival`.** The window must be longer than the journey itself. Without it, this request searched only 40 minutes, less than the journey takes, and returned no itineraries and no error. See [Set the search window](#set-the-search-window).

### Read the itineraries

The response has three itineraries. This is the response with the first of them only:

```json
{
  "data": {
    "planConnection": {
      "pageInfo": {
        "startCursor": "MnxQUkVWSU9VU19QQUdFfDIwMjctMDEtMDZUMDc6MDg6MDBafDIwMjctMDEtMDZUMTI6MDA6MDBafDJoMjBtfFNUUkVFVF9BTkRfREVQQVJUVVJFX1RJTUV8ZmFsc2V8MjAyNy0wMS0wNlQwOTo0NTowMFp8MjAyNy0wMS0wNlQxMToyMDowMFp8MXw3MjAwfHw=",
        "endCursor": "MnxORVhUX1BBR0V8MjAyNy0wMS0wNlQxMDoxNjowMFp8fDJoMjBtfFNUUkVFVF9BTkRfREVQQVJUVVJFX1RJTUV8ZmFsc2V8MjAyNy0wMS0wNlQwOTo0NTowMFp8MjAyNy0wMS0wNlQxMToyMDowMFp8MXw3MjAwfHw=",
        "hasNextPage": true,
        "hasPreviousPage": true,
        "searchWindowUsed": "PT3H"
      },
      "routingErrors": [],
      "edges": [
        {
          "node": {
            "start": "2027-01-06T10:15:00Z",
            "end": "2027-01-06T11:54:00Z",
            "duration": 5940,
            "numberOfTransfers": 1,
            "walkDistance": 0,
            "legs": [
              {
                "mode": "RAIL",
                "transitLeg": true,
                "headsign": "Birmingham New Street",
                "start": { "scheduledTime": "2027-01-06T10:15:00Z", "estimated": null },
                "end": { "scheduledTime": "2027-01-06T10:44:00Z", "estimated": null },
                "from": { "name": "Coventry", "stop": { "gtfsId": "rail:COVNTRY" } },
                "to": { "name": "Birmingham New Street", "stop": { "gtfsId": "rail:BHAMNWS" } },
                "route": {
                  "shortName": "G43962",
                  "agency": { "gtfsId": "rail:LM", "name": "West Midlands Trains" }
                }
              },
              {
                "mode": "RAIL",
                "transitLeg": true,
                "headsign": "Shrewsbury",
                "start": { "scheduledTime": "2027-01-06T10:52:00Z", "estimated": null },
                "end": { "scheduledTime": "2027-01-06T11:54:00Z", "estimated": null },
                "from": { "name": "Birmingham New Street", "stop": { "gtfsId": "rail:BHAMNWS" } },
                "to": { "name": "Shrewsbury", "stop": { "gtfsId": "rail:SHRWBY" } },
                "route": {
                  "shortName": "G43699",
                  "agency": { "gtfsId": "rail:LM", "name": "West Midlands Trains" }
                }
              }
            ]
          }
        }
      ]
    }
  }
}
```

The three itineraries, in the order returned:

| Leaves Coventry | Reaches Shrewsbury | Changes |
|-----------------|--------------------|---------|
| 10:15 | 11:54 | 1, at Birmingham New Street |
| 10:06 | 11:47 | 2, at Birmingham New Street and Wolverhampton |
| 09:45 | 11:20 | 1, at Birmingham New Street |

- **Order.** With `latestArrival`, the latest departure comes first. With `earliestDeparture`, the earliest comes first.
- **Duration.** `duration` is in seconds, and `walkDistance` in metres.
- **Live information.** `estimated` holds the expected time when the service has live information, and is `null` when it does not, as for a journey two weeks ahead. See [Get live information](03-finding-a-journey.md#get-live-information).

## Set the search window

The planner does not search the whole day. It looks for journeys within a period, the search window, that begins at `earliestDeparture` or ends at `latestArrival`. `searchWindowUsed` in the response is the period it searched.

When you do not send `searchWindow`, the planner chooses one, often less than an hour. This has two effects:

- **`first` is a maximum, not a promise.** A request for five journeys from Coventry to Shrewsbury after 09:00 returned two, because only two leave within the 40 minutes searched. With `"searchWindow": "PT3H"` it returned five.
- **A plan by arrival time can be empty.** The journey must fit inside the window.

| Situation | Suggested `searchWindow` |
|-----------|--------------------------|
| Planning by departure time, where services are frequent | `PT2H` |
| Planning by arrival time | The longest time the journey could take, and two hours more |
| Rural services, ferries, or anywhere with few services a day | `PT6H` or more. If the result is still empty, ask for the next page |

A longer window takes longer to search. See [Keep requests fast](#keep-requests-fast).

## Show earlier and later journeys

Use the cursors in `pageInfo` for *Earlier* and *Later* buttons. Send the same variables again, with these changes:

| To show | Send | Leave out |
|---------|------|-----------|
| Later journeys | `after`, with the `endCursor` of the page you have, and `first` | `before`, `last` |
| Earlier journeys | `before`, with the `startCursor` of the page you have, and `last` | `after`, `first` |

This request asks for the journeys before those in the last example:

```json
{
  "origin": { "location": { "stopLocation": { "stopLocationId": "rail:COVNTRY" } } },
  "destination": { "location": { "stopLocation": { "stopLocationId": "rail:SHRWBY" } } },
  "dateTime": { "latestArrival": "2027-01-06T12:00:00+00:00" },
  "searchWindow": "PT3H",
  "last": 3,
  "before": "MnxQUkVWSU9VU19QQUdFfDIwMjctMDEtMDZUMDc6MDg6MDBafDIwMjctMDEtMDZUMTI6MDA6MDBafDJoMjBtfFNUUkVFVF9BTkRfREVQQVJUVVJFX1RJTUV8ZmFsc2V8MjAyNy0wMS0wNlQwOTo0NTowMFp8MjAyNy0wMS0wNlQxMToyMDowMFp8MXw3MjAwfHw=",
  "modes": { "transitOnly": true }
}
```

It returned the departures at 09:27, 09:06 and 08:45.

- A page can hold fewer journeys than you asked for, or none, and still have more beyond it. Use `hasNextPage` and `hasPreviousPage` to decide whether to offer the button.
- When you plan by arrival time, later pages contain journeys that arrive after the time you asked for.
- Treat a cursor as opaque. Use it only with the request that produced it, and do not store it.

## Control which journeys are returned

### Choose the kinds of transport

List the kinds of transport to use in `modes.transit.transit`. This request uses trains only:

```json
{
  "origin": { "location": { "stopLocation": { "stopLocationId": "rail:COVNTRY" } } },
  "destination": { "location": { "stopLocation": { "stopLocationId": "rail:SHRWBY" } } },
  "dateTime": { "earliestDeparture": "2027-01-06T09:00:00+00:00" },
  "searchWindow": "PT3H",
  "first": 3,
  "modes": { "transitOnly": true, "transit": { "transit": [{ "mode": "RAIL" }] } }
}
```

The values are `RAIL`, `BUS`, `COACH`, `TRAM`, `SUBWAY`, `FERRY`, `FUNICULAR`, `GONDOLA`, `CABLE_CAR`, `MONORAIL`, `TROLLEYBUS`, `AIRPLANE`, `CARPOOL` and `TAXI`. Which of them have services depends on the region. When you do not list any, all are used.

Naming the kinds of transport you need is also the most effective way to make a request faster.

### Include or exclude operators

Give the ids of operators in `preferences.transit.filters`. This request returns only services run by Avanti West Coast:

```json
{
  "origin": { "location": { "stopLocation": { "stopLocationId": "rail:COVNTRY" } } },
  "destination": { "location": { "stopLocation": { "stopLocationId": "rail:BHAMNWS" } } },
  "dateTime": { "earliestDeparture": "2027-01-06T09:00:00+00:00" },
  "searchWindow": "PT2H",
  "first": 3,
  "modes": { "transitOnly": true },
  "preferences": { "transit": { "filters": [{ "include": [{ "agencies": ["rail:VT"] }] }] } }
}
```

It returned the departures at 09:06, 09:27 and 09:36, all by Avanti West Coast. To leave an operator out, write `exclude` in place of `include`. To filter by route, give `routes`, a list of route ids, in place of `agencies`.

An operator's id is the `agency { gtfsId }` of a leg's route. To list every operator in a region:

```graphql
query {
  feeds {
    feedId
    agencies { gtfsId name }
  }
}
```

### Limit changes and allow time for them

`maximumTransfers` is the most changes a journey may have. `slack` is the least time to allow for each change, as an ISO 8601 duration. This request allows one change, of at least ten minutes:

```json
{
  "origin": { "location": { "stopLocation": { "stopLocationId": "rail:COVNTRY" } } },
  "destination": { "location": { "stopLocation": { "stopLocationId": "rail:SHRWBY" } } },
  "dateTime": { "earliestDeparture": "2027-01-06T09:00:00+00:00" },
  "searchWindow": "PT3H",
  "first": 3,
  "modes": { "transitOnly": true },
  "preferences": { "transit": { "transfer": { "maximumTransfers": 1, "slack": "PT10M" } } }
}
```

It returned the departures at 09:06, 09:36 and 09:45. The 09:06 now arrives at 10:56 instead of 10:47, because it makes one longer change instead of two short ones.

### Stop on the way

Give the places to go through in `via`, in the order they are visited. This request spends at least an hour in Wolverhampton:

```json
{
  "origin": { "location": { "stopLocation": { "stopLocationId": "rail:COVNTRY" } } },
  "destination": { "location": { "stopLocation": { "stopLocationId": "rail:SHRWBY" } } },
  "dateTime": { "earliestDeparture": "2027-01-06T09:00:00+00:00" },
  "first": 3,
  "modes": { "transitOnly": true, "transit": { "transit": [{ "mode": "RAIL" }] } },
  "via": [{ "visit": { "stopLocationIds": ["rail:WVRMPTN"], "minimumWaitTime": "PT1H" } }]
}
```

The first itinerary reaches Wolverhampton at 09:47, leaves at 10:58 and arrives at 11:47.

| Kind of `via` | Meaning |
|---------------|---------|
| `visit` | The traveller leaves the vehicle there, for at least `minimumWaitTime`. The place is one of `stopLocationIds`, or a `coordinate` |
| `passThrough` | The journey goes through one of `stopLocationIds`. The traveller can stay on board |

> [!IMPORTANT]
> **List the kinds of transport whenever you use `visit`.** A search with a place to visit is much larger than one without. The request above took about one second. The same request with every kind of transport took about 30 seconds, which is longer than the API allows, so expect it to fail with status `502`.

## Plan from door to door

Give a `coordinate` in place of a stop at either end, or both. The planner adds the walk to and from public transport, and considers every stop within reach:

```json
{
  "origin": { "location": { "coordinate": { "latitude": 52.395, "longitude": -1.54 } }, "label": "Home" },
  "destination": { "location": { "coordinate": { "latitude": 52.707, "longitude": -2.754 } }, "label": "Office" },
  "dateTime": { "earliestDeparture": "2027-01-06T09:00:00+00:00" },
  "first": 3
}
```

`label` is optional, and names the place in the response. The planner takes coordinates, not addresses or postcodes: convert those with a geocoding service of your own.

### Drive to a station

`access` is how the traveller reaches the first service, and `egress` how they leave the last. This request drives to a car park and continues by train:

```json
{
  "origin": { "location": { "coordinate": { "latitude": 52.395, "longitude": -1.54 } } },
  "destination": { "location": { "coordinate": { "latitude": 52.707, "longitude": -2.754 } } },
  "dateTime": { "earliestDeparture": "2027-01-06T09:00:00+00:00" },
  "first": 3,
  "modes": {
    "transitOnly": true,
    "transit": { "access": ["CAR_PARKING"], "egress": ["WALK"], "transit": [{ "mode": "RAIL" }] }
  }
}
```

The first itinerary drives to Coleshill Parkway from 09:01 to 09:20, takes the 09:25 train, changes at Birmingham New Street, and reaches the destination on foot at 11:09.

The planner knows where car parks are, not whether they have spaces or what they cost. It does not use live road traffic. For a traveller who is driven to the station, use `["WALK", "CAR_DROP_OFF"]` as `access`: `CAR_DROP_OFF` is accepted only together with `WALK`.

## Show a journey in detail

These fields of a leg are useful for a map or a detailed view. Add them to the query when you need them, and leave them out when you do not, because they make the response much larger.

| Field of `Leg` | What it gives |
|----------------|---------------|
| `legGeometry { points }` | The line of the leg on a map, as an encoded polyline |
| `steps { streetName distance relativeDirection }` | Directions for a walk or a drive |
| `stopCalls { stopLocation { ... on Stop { name } } schedule { time { ... on ArrivalDepartureTime { arrival departure } } } }` | Every stop on the ride, with its times |
| `nextLegs(numberOfLegs: 3) { id start { scheduledTime } end { scheduledTime } }` | The next services between the same two stops, for a traveller who misses this one |

To show live information, add `alerts { alertHeaderText alertDescriptionText(language: "en") }` to a leg. [Live alerts](../reference/alerts.md) says what each alert means. Those that no longer apply are left out for you.

## Handle an empty result

When `edges` is empty, look at `routingErrors`. This is the response to a request for a date beyond the timetable:

```json
{
  "data": {
    "planConnection": {
      "pageInfo": {
        "startCursor": null,
        "endCursor": null,
        "hasNextPage": false,
        "hasPreviousPage": false,
        "searchWindowUsed": null
      },
      "routingErrors": [
        {
          "code": "OUTSIDE_SERVICE_PERIOD",
          "description": "No transit times available. The date may be past or too far in the future or there may not be transit service for your trip at the time you chose.",
          "inputField": "DATE_TIME"
        }
      ],
      "edges": []
    }
  }
}
```

| What you receive | Meaning | What to do |
|------------------|---------|------------|
| No itineraries, and no error | Nothing was found in the search window | Send a longer `searchWindow`, or ask for the next page |
| `NO_TRANSIT_CONNECTION_IN_SEARCH_WINDOW` | The places are connected, but not in the search window | Send a longer `searchWindow`, or ask for the next page |
| `NO_TRANSIT_CONNECTION` | No journey connects the two places with the limits you set | Allow more changes, more kinds of transport or more operators |
| `NO_STOPS_IN_RANGE` | No stop is within reach of the place in `inputField` | Choose a place nearer to a stop, or another `access` |
| `LOCATION_NOT_FOUND` | The place in `inputField` is not one the planner can use | Check the stop id or the coordinates |
| `OUTSIDE_BOUNDS` | The place in `inputField` is outside the region's map | Check the region and the coordinates. A region does not always cover a whole country: `de` covers only the Berlin area at present |
| `OUTSIDE_SERVICE_PERIOD` | The timetable does not cover the date | Choose an earlier date |
| `WALKING_BETTER_THAN_TRANSIT` | Walking is quicker than any service | Tell the user to walk, or send `transitOnly: true` |

How far ahead the timetable goes depends on the region, from a few weeks to several months. To read it, in seconds since 1 January 1970 UTC:

```graphql
query {
  serviceTimeRange { start end }
}
```

A plan far ahead can be incomplete, because operators publish and amend their timetables nearer the time.

## Keep requests fast

The API allows about 30 seconds for a request. A plan between two stops usually takes one to five seconds. These choices have the largest effect:

- **Name the kinds of transport you need** in `modes.transit.transit`.
- **Send the shortest `searchWindow` that serves the purpose**, and use paging for the rest.
- **Plan between stops, not coordinates**, when the traveller has already chosen a station.
- **Do not repeat a request that failed with status `502`** without changing it. Make the search smaller first.

Each planner request costs 5 from your key's budget, which allows 24 a minute unless a different figure has been agreed. If you are planning many journeys at once, for a report for example, spread the requests over time or ask for a larger budget. See [Rate limits](../reference/errors-and-limits.md#rate-limits).

Send requests from your server, never from a browser or a mobile app: a request carries your API key. See [Keep your key secure](01-getting-access.md#keep-your-key-secure).

## Information the planner does not supply

The planner's schema has fields for the following, but the information is missing, or is not available in every region. Check what your region returns before you build a feature on it.

| Information | What you receive |
|-------------|------------------|
| Fares and tickets | `fareProducts` is empty |
| Carbon emissions | `emissionsPerPerson` is `null` |
| Step-free access | It depends on the region. In France, many stops state whether they are accessible (`wheelchairBoarding`). In Great Britain, stops report `NO_INFORMATION`, so asking for a wheelchair-accessible journey does not confirm that the journey is step-free |

> [!WARNING]
> Do not tell a traveller that a journey is accessible on the strength of a plan. Direct them to the operator to confirm it.

## Add live updates to a planned journey

A plan describes a journey at the moment you ask. If your users travel on the journeys they plan, they also need to know when something changes: a delay, a cancellation or a different platform.

| Approach | What your system does |
|----------|-----------------------|
| Ask the planner again | Sends a [`leg`](../reference/planner-api.md#leg) request for each leg, as often as you need the latest information. Suits a page that a user has open |
| Register the journey | Sends one request. Journey Alerts then monitors the journey and sends your system an event when something changes. Suits everything else, because nothing has to be polled |

To register a journey that you have planned, continue with [Step 4: Register a journey](04-registering-a-journey.md). A planner-only key cannot register journeys: ask Journey Alerts support (api-support@journey-alerts.com) for a key with a platform and channel. An events-only key never contacts your users.

## Troubleshooting

| Symptom | Cause | Resolution |
|---------|-------|------------|
| A plan by arrival time returns nothing, with no error | The search window is shorter than the journey | Send `searchWindow` ([Set the search window](#set-the-search-window)) |
| Fewer journeys are returned than `first` asks for | Only those leave within the search window | Send a longer `searchWindow`, or ask for the next page |
| Status `502` after about 30 seconds | The search is too large | Name the kinds of transport, and shorten `searchWindow` ([Keep requests fast](#keep-requests-fast)) |
| Times are an hour out | The time was sent with the wrong offset | Write the time with the region's offset on that date ([Converting a local time](02-key-concepts.md#converting-a-local-time)) |
| An itinerary leaves before `earliestDeparture` | The service is late, and is now expected after that time | See [How results are ordered](03-finding-a-journey.md#how-results-are-ordered) |
| `FORBIDDEN` when registering a journey | The key is planner-only | Ask for a key with a platform and channel |

## Next steps

- [Journey planner API](../reference/planner-api.md): the queries, arguments and types used on this page.
- [Find a journey](03-finding-a-journey.md): stop search, departure boards and live information, with complete responses.
- [Step 4: Register a journey](04-registering-a-journey.md): have Journey Alerts follow a journey that you have planned.
- [Errors and limits](../reference/errors-and-limits.md#journey-planner-api-errors): the errors the journey planner API returns, and the rate limits.
