# Journey planner API

The journey planner API finds stops, plans journeys and reads departure boards, with live information. This page describes the request format, the queries for finding stops, planning journeys and reading live information, the time zone of each region, and the types those queries return. It applies whether you register the journeys you find or use the planner on its own.

**On this page**

- [Requests](#requests)
- [Queries](#queries)
  - [stops](#stops)
  - [stop](#stop)
  - [stopsByRadius](#stopsbyradius)
  - [planConnection](#planconnection)
  - [trip](#trip)
  - [leg](#leg)
- [Live information](#live-information)
- [Time zones](#time-zones)
- [Types](#types)
  - [Stop](#stop-1)
  - [Stoptime](#stoptime)
  - [PlanConnection](#planconnection-1)
  - [RoutingError](#routingerror)
  - [Itinerary](#itinerary)
  - [Leg](#leg-1)
  - [Trip](#trip-1)
  - [Alert](#alert)
- [See also](#see-also)

| Property | Test environment | Production environment |
|---|---|---|
| Endpoint | `https://planner.staging-client-api.journey-alerts.com/otp/{region}/gtfs/v1` | `https://planner.client-api.journey-alerts.com/otp/{region}/gtfs/v1` |

The journey planner API is an [OpenTripPlanner GTFS GraphQL API](https://docs.opentripplanner.org/en/latest/apis/GTFS-GraphQL-API/). Its schema is large, and OpenTripPlanner documents all of it:

- [GTFS GraphQL API overview](https://docs.opentripplanner.org/en/latest/apis/GTFS-GraphQL-API/)
- [Schema reference](https://docs.opentripplanner.org/api/dev-2.x/graphql-gtfs/)

This page covers the parts most integrations need: the request format, the queries for stops, plans and departure boards, and alerts. For how to build a planning experience with them, see [Plan journeys](../guides/planning-journeys.md). For anything else, use OpenTripPlanner's reference, or read the schema from the endpoint by introspection. The schema reference describes the newest version of OpenTripPlanner, so it may show some features that are not yet available here. Introspection shows exactly what is available.

## Requests

```text
POST https://planner.staging-client-api.journey-alerts.com/otp/{region}/gtfs/v1
Authorization: Bearer YOUR_API_KEY
Content-Type: application/json
```

| Part | Description |
|------|-------------|
| `{region}` | The region's code, for example `gb`, `fr` or `de`. Any case is accepted; the examples use lower case. Regions are added over time: ask your Journey Alerts account manager which are available to you. A request for an unknown region returns status `404` |
| Body | A JSON object with a `query` string, and optionally `variables` and `operationName`. One operation for each request: a JSON array of operations is refused. At most 64 KB |
| Headers | `Authorization` and `Content-Type: application/json`. Only the body is passed to the planner; other headers are ignored |

The same query works in every region. Only the region in the address and the stop ids change. For example, in France:

```bash
curl https://planner.staging-client-api.journey-alerts.com/otp/fr/gtfs/v1 \
  --header "Authorization: Bearer YOUR_API_KEY" \
  --header "Content-Type: application/json" \
  --data '{"query": "query ($name: String!) { stops(name: $name) { gtfsId name vehicleMode } }", "variables": {"name": "Versailles Chantiers"}}'
```

Each journey planner API request costs 5 from your API key's budget for the minute. See [Rate limits](errors-and-limits.md#rate-limits). Errors are in [Errors and limits](errors-and-limits.md#journey-planner-api-errors).

## Queries

| Query | Use it to |
|-------|-----------|
| [`stops`](#stops) | Search for stops by name |
| [`stop`](#stop) | Get one stop, and its departure board |
| [`stopsByRadius`](#stopsbyradius) | Find the stops near a point |
| [`planConnection`](#planconnection) | Plan journeys between two places |
| [`trip`](#trip) | Get the stops a service calls at |
| [`leg`](#leg) | Get the latest information for a leg you planned earlier |
| [`feeds`](#time-zones) | List the region's timetables and their operators, with each operator's id and time zone |
| `serviceTimeRange` | Get the period the timetable covers, as `start` and `end` in seconds since 1 January 1970 UTC |

### stops

```graphql
stops(name: String, ids: [String]): [Stop]
```

Returns the stops whose name contains some text, or the stops with particular ids.

| Argument | Type | Description |
|----------|------|-------------|
| `name` | `String` | Return stops whose name contains this text |
| `ids` | `[String]` | Return the stops with these ids |

**Returns**: a list of [`Stop`](#stop-1).

**Example**

```graphql
query ($name: String!) {
  stops(name: $name) {
    gtfsId
    name
    code
    vehicleMode
    lat
    lon
  }
}
```

```json
{ "name": "Coventry" }
```

The response has an entry for every stop whose name contains "Coventry": 70 in all, most of them bus stops. This is the entry for the railway station, from the `stops` list in the response:

```json
{
  "gtfsId": "rail:COVNTRY",
  "name": "Coventry",
  "code": "COV",
  "vehicleMode": "RAIL",
  "lat": 52.40081,
  "lon": -1.51346
}
```

### stop

```graphql
stop(id: String!): Stop
```

Returns one stop.

| Argument | Type | Description |
|----------|------|-------------|
| `id` | `String!` | The stop's id (`gtfsId`), for example `rail:COVNTRY` |

**Returns**: a [`Stop`](#stop-1), or `null` when there is no stop with that id.

**Example**: a stop's details.

```graphql
query ($id: String!) {
  stop(id: $id) {
    gtfsId
    name
    code
    vehicleMode
    lat
    lon
    parentStation { gtfsId name }
  }
}
```

```json
{ "id": "rail:COVNTRY" }
```

```json
{
  "data": {
    "stop": {
      "gtfsId": "rail:COVNTRY",
      "name": "Coventry",
      "code": "COV",
      "vehicleMode": "RAIL",
      "lat": 52.40081,
      "lon": -1.51346,
      "parentStation": null
    }
  }
}
```

**Example**: a stop's departure board. `stoptimesWithoutPatterns` is a field of `Stop`, with arguments of its own.

```graphql
query ($stop: String!, $from: Long!, $n: Int!) {
  stop(id: $stop) {
    gtfsId
    name
    code
    stoptimesWithoutPatterns(startTime: $from, numberOfDepartures: $n, omitNonPickups: true) {
      serviceDay
      scheduledDeparture
      realtimeDeparture
      departureDelay
      realtime
      realtimeState
      headsign
      trip {
        gtfsId
        tripHeadsign
        route { gtfsId mode shortName longName agency { name } }
      }
    }
  }
}
```

```json
{
  "stop": "rail:COVNTRY",
  "from": 1796288400,
  "n": 5
}
```

```json
{
  "data": {
    "stop": {
      "gtfsId": "rail:COVNTRY",
      "name": "Coventry",
      "code": "COV",
      "stoptimesWithoutPatterns": [
        {
          "serviceDay": 1796256000,
          "scheduledDeparture": 32400,
          "realtimeDeparture": 32400,
          "departureDelay": 0,
          "realtime": false,
          "realtimeState": "SCHEDULED",
          "headsign": "Leamington Spa",
          "trip": {
            "gtfsId": "rail:W11277_P_2026-05-18_2026-12-11",
            "tripHeadsign": "Leamington Spa",
            "route": {
              "gtfsId": "rail:148864",
              "mode": "RAIL",
              "shortName": "W11277",
              "longName": "Nuneaton - Leamington Spa",
              "agency": {
                "name": "West Midlands Trains"
              }
            }
          }
        },
        {
          "serviceDay": 1796256000,
          "scheduledDeparture": 32700,
          "realtimeDeparture": 32700,
          "departureDelay": 0,
          "realtime": false,
          "realtimeState": "SCHEDULED",
          "headsign": "London Euston",
          "trip": {
            "gtfsId": "rail:Y80823-a1_P_2026-05-18_2026-12-11",
            "tripHeadsign": "London Euston",
            "route": {
              "gtfsId": "rail:153938",
              "mode": "RAIL",
              "shortName": "Y80823",
              "longName": "Birmingham New Street - London Euston",
              "agency": {
                "name": "West Midlands Trains"
              }
            }
          }
        },
        {
          "serviceDay": 1796256000,
          "scheduledDeparture": 32760,
          "realtimeDeparture": 32760,
          "departureDelay": 0,
          "realtime": false,
          "realtimeState": "SCHEDULED",
          "headsign": "Birmingham New Street",
          "trip": {
            "gtfsId": "rail:W33945_P_2026-05-18_2026-12-11",
            "tripHeadsign": "Birmingham New Street",
            "route": {
              "gtfsId": "rail:452230",
              "mode": "RAIL",
              "shortName": "W33945",
              "longName": "London Euston - Birmingham New Street",
              "agency": {
                "name": "Avanti West Coast"
              }
            }
          }
        },
        {
          "serviceDay": 1796256000,
          "scheduledDeparture": 33000,
          "realtimeDeparture": 33000,
          "departureDelay": 0,
          "realtime": false,
          "realtimeState": "SCHEDULED",
          "headsign": "London Euston",
          "trip": {
            "gtfsId": "rail:W33891_P_2026-05-18_2026-12-11",
            "tripHeadsign": "London Euston",
            "route": {
              "gtfsId": "rail:452176",
              "mode": "RAIL",
              "shortName": "W33891",
              "longName": "Birmingham New Street - London Euston",
              "agency": {
                "name": "Avanti West Coast"
              }
            }
          }
        },
        {
          "serviceDay": 1796256000,
          "scheduledDeparture": 33300,
          "realtimeDeparture": 33300,
          "departureDelay": 0,
          "realtime": false,
          "realtimeState": "SCHEDULED",
          "headsign": "Birmingham New Street",
          "trip": {
            "gtfsId": "rail:Y80800-a1_P_2026-05-18_2026-12-11",
            "tripHeadsign": "Birmingham New Street",
            "route": {
              "gtfsId": "rail:153919",
              "mode": "RAIL",
              "shortName": "Y80800",
              "longName": "London Euston - Birmingham New Street",
              "agency": {
                "name": "West Midlands Trains"
              }
            }
          }
        }
      ]
    }
  }
}
```

### stopsByRadius

```graphql
stopsByRadius(lat: Float!, lon: Float!, radius: Int!, first: Int): stopAtDistanceConnection
```

Returns the stops near a point, nearest first.

| Argument | Type | Description |
|----------|------|-------------|
| `lat`, `lon` | `Float!` | The point |
| `radius` | `Int!` | How far from the point to look, in metres |
| `first` | `Int` | The most stops to return |

**Returns**: a list of `edges`. Each has a `node` with the `stop`, a [`Stop`](#stop-1), and its `distance` in metres.

**Example**

```graphql
query ($lat: Float!, $lon: Float!, $radius: Int!) {
  stopsByRadius(lat: $lat, lon: $lon, radius: $radius, first: 5) {
    edges {
      node {
        distance
        stop { gtfsId name vehicleMode }
      }
    }
  }
}
```

```json
{ "lat": 52.4008, "lon": -1.5135, "radius": 400 }
```

```json
{
  "data": {
    "stopsByRadius": {
      "edges": [
        { "node": { "distance": 149, "stop": { "gtfsId": "bus:43000008202", "name": "Rail Station Bridge", "vehicleMode": "BUS" } } },
        { "node": { "distance": 283, "stop": { "gtfsId": "bus:43001357704", "name": "Coventry Station", "vehicleMode": "BUS" } } },
        { "node": { "distance": 298, "stop": { "gtfsId": "bus:43001357703", "name": "Coventry Station", "vehicleMode": "BUS" } } },
        { "node": { "distance": 347, "stop": { "gtfsId": "bus:43001357701", "name": "Coventry Station", "vehicleMode": "BUS" } } },
        { "node": { "distance": 382, "stop": { "gtfsId": "rail:COVNTRY", "name": "Coventry", "vehicleMode": "RAIL" } } }
      ]
    }
  }
}
```

### planConnection

```graphql
planConnection(
  origin: PlanLabeledLocationInput!
  destination: PlanLabeledLocationInput!
  dateTime: PlanDateTimeInput
  searchWindow: Duration
  first: Int
  after: String
  last: Int
  before: String
  modes: PlanModesInput
  preferences: PlanPreferencesInput
  via: [PlanViaLocationInput!]
): PlanConnection
```

Plans journeys between two places. The arguments shown are the ones most often needed. OpenTripPlanner's reference lists the rest. [Plan journeys](../guides/planning-journeys.md) has an example of each.

| Argument | Type | Description |
|----------|------|-------------|
| `origin` | `PlanLabeledLocationInput!` | Where the journey starts. A stop: `{ location: { stopLocation: { stopLocationId: "rail:COVNTRY" } } }`. Or a point: `{ location: { coordinate: { latitude: 52.4008, longitude: -1.5135 } } }` |
| `destination` | `PlanLabeledLocationInput!` | Where the journey ends, in the same form |
| `dateTime` | `PlanDateTimeInput` | When to travel. Either `{ earliestDeparture: "2026-12-03T09:00:00+00:00" }` or `{ latestArrival: "2026-12-03T10:00:00+00:00" }`. When it is not given, the journey leaves now |
| `searchWindow` | `Duration` | The period after `earliestDeparture`, or before `latestArrival`, in which to look for itineraries, as an ISO 8601 duration such as `PT2H`. When it is not given, the planner chooses the window itself, often less than an hour. With `latestArrival`, send a window longer than the journey: otherwise the result can be empty, with no error |
| `first` | `Int` | The most itineraries to return. 12 when not given. Fewer are returned when fewer are found in the search window |
| `after` | `String` | Return the itineraries after this cursor, the `endCursor` of an earlier response. Use it with `first` |
| `last`, `before` | `Int`, `String` | Return the itineraries before this cursor, the `startCursor` of an earlier response, and how many |
| `modes` | `PlanModesInput` | Which ways of travelling to consider. `{ transitOnly: true }` leaves out itineraries that are made on foot all the way. `transit` holds the kinds of public transport to use (`transit`), and how to reach the first service (`access`) and leave the last (`egress`) |
| `preferences` | `PlanPreferencesInput` | Limits and preferences. `transit.filters` includes or excludes operators and routes, and `transit.transfer` limits the changes and the time allowed for each |
| `via` | `[PlanViaLocationInput!]` | Places to go through, in order. `visit` leaves the vehicle there for at least `minimumWaitTime`; `passThrough` can stay on board |

**Returns**: a [`PlanConnection`](#planconnection-1).

A large search can take longer than the API allows and fail with status `502`, above all one with a `visit` and every kind of transport. See [Keep requests fast](../guides/planning-journeys.md#keep-requests-fast).

**Example**

```graphql
query ($from: String!, $to: String!, $when: OffsetDateTime!) {
  planConnection(
    origin: { location: { stopLocation: { stopLocationId: $from } } }
    destination: { location: { stopLocation: { stopLocationId: $to } } }
    dateTime: { earliestDeparture: $when }
    first: 2
    modes: { transitOnly: true }
  ) {
    edges {
      node {
        start
        end
        duration
        numberOfTransfers
        legs {
          id
          mode
          transitLeg
          headsign
          start { scheduledTime estimated { time delay } }
          end { scheduledTime estimated { time delay } }
          from { name stop { gtfsId code name } }
          to { name stop { gtfsId code name } }
          trip { gtfsId tripHeadsign }
          route { gtfsId shortName longName mode agency { name } }
        }
      }
    }
  }
}
```

```json
{ "from": "rail:COVNTRY", "to": "rail:BHAMNWS", "when": "2026-12-03T09:00:00+00:00" }
```

```json
{
  "data": {
    "planConnection": {
      "edges": [
        {
          "node": {
            "start": "2026-12-03T09:06:00Z",
            "end": "2026-12-03T09:27:00Z",
            "duration": 1260,
            "numberOfTransfers": 0,
            "legs": [
              {
                "id": "rO0ABXdxABhTQ0hFRFVMRURfVFJBTlNJVF9MRUdfVjMAI3JhaWw6VzMzOTQ1X1BfMjAyNi0wNS0xOF8yMDI2LTEyLTExAAoyMDI2LTEyLTAzAAAAAQAAAAMADHJhaWw6Q09WTlRSWQAMcmFpbDpCSEFNTldTAAA=",
                "mode": "RAIL",
                "transitLeg": true,
                "headsign": "Birmingham New Street",
                "start": {
                  "scheduledTime": "2026-12-03T09:06:00Z",
                  "estimated": null
                },
                "end": {
                  "scheduledTime": "2026-12-03T09:27:00Z",
                  "estimated": null
                },
                "from": {
                  "name": "Coventry",
                  "stop": {
                    "gtfsId": "rail:COVNTRY",
                    "code": "COV",
                    "name": "Coventry"
                  }
                },
                "to": {
                  "name": "Birmingham New Street",
                  "stop": {
                    "gtfsId": "rail:BHAMNWS",
                    "code": "BHM",
                    "name": "Birmingham New Street"
                  }
                },
                "trip": {
                  "gtfsId": "rail:W33945_P_2026-05-18_2026-12-11",
                  "tripHeadsign": "Birmingham New Street"
                },
                "route": {
                  "gtfsId": "rail:452230",
                  "shortName": "W33945",
                  "longName": "London Euston - Birmingham New Street",
                  "mode": "RAIL",
                  "agency": {
                    "name": "Avanti West Coast"
                  }
                }
              }
            ]
          }
        },
        {
          "node": {
            "start": "2026-12-03T09:15:00Z",
            "end": "2026-12-03T09:45:00Z",
            "duration": 1800,
            "numberOfTransfers": 0,
            "legs": [
              {
                "id": "rO0ABXd0ABhTQ0hFRFVMRURfVFJBTlNJVF9MRUdfVjMAJnJhaWw6WTgwODAwLWEyX09fMjAyNi0xMi0wMV8yMDI2LTEyLTA0AAoyMDI2LTEyLTAzAAAACQAAAA8ADHJhaWw6Q09WTlRSWQAMcmFpbDpCSEFNTldTAAA=",
                "mode": "RAIL",
                "transitLeg": true,
                "headsign": "Birmingham New Street",
                "start": {
                  "scheduledTime": "2026-12-03T09:15:00Z",
                  "estimated": null
                },
                "end": {
                  "scheduledTime": "2026-12-03T09:45:00Z",
                  "estimated": null
                },
                "from": {
                  "name": "Coventry",
                  "stop": {
                    "gtfsId": "rail:COVNTRY",
                    "code": "COV",
                    "name": "Coventry"
                  }
                },
                "to": {
                  "name": "Birmingham New Street",
                  "stop": {
                    "gtfsId": "rail:BHAMNWS",
                    "code": "BHM",
                    "name": "Birmingham New Street"
                  }
                },
                "trip": {
                  "gtfsId": "rail:Y80800-a2_O_2026-12-01_2026-12-04",
                  "tripHeadsign": "Birmingham New Street"
                },
                "route": {
                  "gtfsId": "rail:153919",
                  "shortName": "Y80800",
                  "longName": "London Euston - Birmingham New Street",
                  "mode": "RAIL",
                  "agency": {
                    "name": "West Midlands Trains"
                  }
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

> [!NOTE]
> Itineraries are ordered by expected departure, using live information where the planner has it. A delayed service whose scheduled departure is before `earliestDeparture` can therefore come first, because it is now expected to leave after that time. To keep only services scheduled at or after a time, compare that time with the `start.scheduledTime` of each itinerary's first transit leg. See [How results are ordered](../guides/03-finding-a-journey.md#how-results-are-ordered).

### trip

```graphql
trip(id: String!): Trip
```

Returns one service.

| Argument | Type | Description |
|----------|------|-------------|
| `id` | `String!` | The service's id (`gtfsId`), for example `rail:W33945_P_2026-05-18_2026-12-11` |

**Returns**: a [`Trip`](#trip-1), or `null` when there is no service with that id.

**Example**: the stops a service calls at on a particular day.

```graphql
query ($trip: String!, $date: String!) {
  trip(id: $trip) {
    gtfsId
    tripHeadsign
    route { gtfsId mode shortName longName }
    stoptimesForDate(serviceDate: $date) {
      stopPosition
      scheduledArrival
      scheduledDeparture
      realtimeArrival
      realtimeDeparture
      arrivalDelay
      departureDelay
      realtime
      stop { gtfsId code name }
    }
  }
}
```

```json
{
  "trip": "rail:W33945_P_2026-05-18_2026-12-11",
  "date": "20261203"
}
```

```json
{
  "data": {
    "trip": {
      "gtfsId": "rail:W33945_P_2026-05-18_2026-12-11",
      "tripHeadsign": "Birmingham New Street",
      "route": {
        "gtfsId": "rail:452230",
        "mode": "RAIL",
        "shortName": "W33945",
        "longName": "London Euston - Birmingham New Street"
      },
      "stoptimesForDate": [
        {
          "stopPosition": 1,
          "scheduledArrival": 29400,
          "scheduledDeparture": 29400,
          "realtimeArrival": 29400,
          "realtimeDeparture": 29400,
          "arrivalDelay": 0,
          "departureDelay": 0,
          "realtime": false,
          "stop": {
            "gtfsId": "rail:EUSTON",
            "code": "EUS",
            "name": "London Euston"
          }
        },
        {
          "stopPosition": 2,
          "scheduledArrival": 32640,
          "scheduledDeparture": 32760,
          "realtimeArrival": 32640,
          "realtimeDeparture": 32760,
          "arrivalDelay": 0,
          "departureDelay": 0,
          "realtime": false,
          "stop": {
            "gtfsId": "rail:COVNTRY",
            "code": "COV",
            "name": "Coventry"
          }
        },
        {
          "stopPosition": 3,
          "scheduledArrival": 33240,
          "scheduledDeparture": 33360,
          "realtimeArrival": 33240,
          "realtimeDeparture": 33360,
          "arrivalDelay": 0,
          "departureDelay": 0,
          "realtime": false,
          "stop": {
            "gtfsId": "rail:BHAMINT",
            "code": "BHI",
            "name": "Birmingham International"
          }
        },
        {
          "stopPosition": 4,
          "scheduledArrival": 34020,
          "scheduledDeparture": 34020,
          "realtimeArrival": 34020,
          "realtimeDeparture": 34020,
          "arrivalDelay": 0,
          "departureDelay": 0,
          "realtime": false,
          "stop": {
            "gtfsId": "rail:BHAMNWS",
            "code": "BHM",
            "name": "Birmingham New Street"
          }
        }
      ]
    }
  }
}
```

### leg

```graphql
leg(id: String!): Leg
```

Returns a leg from the `id` it had in a plan, with its latest live information: the times now expected, and its [alerts](#alert).

| Argument | Type | Description |
|----------|------|-------------|
| `id` | `String!` | The leg's `id` from a `planConnection` response |

**Returns**: a [`Leg`](#leg-1), or `null` when the `id` is no longer valid. The planner's `id` for a leg stops being valid when timetables are next updated.

**Example**

```graphql
query ($id: String!) {
  leg(id: $id) {
    mode
    realTime
    realtimeState
    start { scheduledTime estimated { time delay } }
    end { scheduledTime estimated { time delay } }
    from { stop { gtfsId name } }
    to { stop { gtfsId name } }
    trip { gtfsId }
  }
}
```

```json
{
  "id": "rO0ABXdxABhTQ0hFRFVMRURfVFJBTlNJVF9MRUdfVjMAI3JhaWw6VzMzOTQ1X1BfMjAyNi0wNS0xOF8yMDI2LTEyLTExAAoyMDI2LTEyLTAzAAAAAQAAAAMADHJhaWw6Q09WTlRSWQAMcmFpbDpCSEFNTldTAAA="
}
```

```json
{
  "data": {
    "leg": {
      "mode": "RAIL",
      "realTime": false,
      "realtimeState": "SCHEDULED",
      "start": {
        "scheduledTime": "2026-12-03T09:06:00Z",
        "estimated": null
      },
      "end": {
        "scheduledTime": "2026-12-03T09:27:00Z",
        "estimated": null
      },
      "from": {
        "stop": {
          "gtfsId": "rail:COVNTRY",
          "name": "Coventry"
        }
      },
      "to": {
        "stop": {
          "gtfsId": "rail:BHAMNWS",
          "name": "Birmingham New Street"
        }
      },
      "trip": {
        "gtfsId": "rail:W33945_P_2026-05-18_2026-12-11"
      }
    }
  }
}
```

**Example**: a leg with live information. This train from Coventry to Rugby is running five minutes late, and the platform at Rugby is known.

```graphql
query ($id: String!) {
  leg(id: $id) {
    mode
    realTime
    realtimeState
    start { scheduledTime estimated { time delay } }
    end { scheduledTime estimated { time delay } }
    from { stop { gtfsId name } }
    to { stop { gtfsId name } }
    trip { gtfsId tripHeadsign }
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
  "id": "rO0ABXdyABhTQ0hFRFVMRURfVFJBTlNJVF9MRUdfVjMAJnJhaWw6VzAwMjIzLWExX1BfMjAyNi0wNS0xOF8yMDI2LTEyLTEwAAoyMDI2LTEyLTAyAAAACgAAAAsADHJhaWw6Q09WTlRSWQAKcmFpbDpSVUdCWQAA"
}
```

```json
{
  "data": {
    "leg": {
      "mode": "RAIL",
      "realTime": true,
      "realtimeState": "UPDATED",
      "start": {
        "scheduledTime": "2026-12-02T23:27:00Z",
        "estimated": {
          "time": "2026-12-02T23:32:00Z",
          "delay": "PT5M"
        }
      },
      "end": {
        "scheduledTime": "2026-12-02T23:37:00Z",
        "estimated": {
          "time": "2026-12-02T23:40:00Z",
          "delay": "PT3M"
        }
      },
      "from": {
        "stop": {
          "gtfsId": "rail:COVNTRY",
          "name": "Coventry"
        }
      },
      "to": {
        "stop": {
          "gtfsId": "rail:RUGBY",
          "name": "Rugby"
        }
      },
      "trip": {
        "gtfsId": "rail:W00223-a1_P_2026-05-18_2026-12-10",
        "tripHeadsign": "Northampton"
      },
      "alerts": [
        {
          "alertHeaderText": "departure_delayed",
          "alertDescriptionText": "RUGBY:false",
          "effectiveStartDate": 1796252698,
          "effectiveEndDate": 1796262060
        },
        {
          "alertHeaderText": "arrival_delayed",
          "alertDescriptionText": "COVNTRY:false",
          "effectiveStartDate": 1796252992,
          "effectiveEndDate": 1796261460
        },
        {
          "alertHeaderText": "arrival_delayed",
          "alertDescriptionText": "RUGBY:false",
          "effectiveStartDate": 1796252698,
          "effectiveEndDate": 1796262000
        },
        {
          "alertHeaderText": "departure_delayed",
          "alertDescriptionText": "COVNTRY:false",
          "effectiveStartDate": 1796252992,
          "effectiveEndDate": 1796261520
        },
        {
          "alertHeaderText": "platform",
          "alertDescriptionText": "RUGBY:5",
          "effectiveStartDate": 1796252698,
          "effectiveEndDate": 1796254860
        }
      ]
    }
  }
}
```

## Live information

The planner has live information for services that are running or soon will be. It appears in these fields:

| Type | Field | Meaning |
|------|-------|---------|
| [`Leg`](#leg-1) | `realTime`, `realtimeState` | Whether the leg has live information, and of what kind |
| [`Leg`](#leg-1) | `start.estimated`, `end.estimated` | The expected time and the delay. `null` without live information |
| [`Leg`](#leg-1) | `alerts` | The [alerts](#alert) about the leg's service and the two stops it runs between |
| [`Stoptime`](#stoptime) | `realtime`, `realtimeState` | As for a leg |
| [`Stoptime`](#stoptime) | `realtimeDeparture`, `realtimeArrival`, `departureDelay`, `arrivalDelay` | The expected times and the delays, in seconds |
| [`Trip`](#trip-1) | `alerts(types: [TRIP, STOPS_ON_TRIP])` | The [alerts](#alert) about the service and every stop it calls at |

For a walk-through with more examples, see [Get live information](../guides/03-finding-a-journey.md#get-live-information).

**Example**: the alerts and expected times of a whole service. This service is twenty minutes late at every stop, and its alerts include the reason for the delay.

```graphql
query ($trip: String!, $date: String!) {
  trip(id: $trip) {
    gtfsId
    tripHeadsign
    alerts(types: [TRIP, STOPS_ON_TRIP]) {
      alertHeaderText
      alertDescriptionText(language: "en")
      effectiveStartDate
      effectiveEndDate
    }
    stoptimesForDate(serviceDate: $date) {
      stopPosition
      scheduledDeparture
      realtimeDeparture
      departureDelay
      realtime
      realtimeState
      stop { gtfsId name }
    }
  }
}
```

```json
{
  "trip": "rail:W33871-a1_P_2026-05-18_2026-12-10",
  "date": "20261202"
}
```

```json
{
  "data": {
    "trip": {
      "gtfsId": "rail:W33871-a1_P_2026-05-18_2026-12-10",
      "tripHeadsign": "Wolverhampton",
      "alerts": [
        {
          "alertHeaderText": "delay_reason",
          "alertDescriptionText": "{\"version\":\"1.0\",\"source\":\"DARWIN\",\"summary\":\"This service has been delayed by damage to the overhead electric wires earlier today\"}",
          "effectiveStartDate": 1796252868,
          "effectiveEndDate": null
        }
      ],
      "stoptimesForDate": [
        {
          "stopPosition": 1,
          "scheduledDeparture": 84600,
          "realtimeDeparture": 85800,
          "departureDelay": 1200,
          "realtime": true,
          "realtimeState": "UPDATED",
          "stop": {
            "gtfsId": "rail:EUSTON",
            "name": "London Euston"
          }
        },
        {
          "stopPosition": 2,
          "scheduledDeparture": 88140,
          "realtimeDeparture": 89340,
          "departureDelay": 1200,
          "realtime": true,
          "realtimeState": "UPDATED",
          "stop": {
            "gtfsId": "rail:MKNSCEN",
            "name": "Milton Keynes Central"
          }
        },
        {
          "stopPosition": 3,
          "scheduledDeparture": 89940,
          "realtimeDeparture": 91140,
          "departureDelay": 1200,
          "realtime": true,
          "realtimeState": "UPDATED",
          "stop": {
            "gtfsId": "rail:RUGBY",
            "name": "Rugby"
          }
        },
        {
          "stopPosition": 4,
          "scheduledDeparture": 90660,
          "realtimeDeparture": 91860,
          "departureDelay": 1200,
          "realtime": true,
          "realtimeState": "UPDATED",
          "stop": {
            "gtfsId": "rail:COVNTRY",
            "name": "Coventry"
          }
        },
        {
          "stopPosition": 5,
          "scheduledDeparture": 91260,
          "realtimeDeparture": 92460,
          "departureDelay": 1200,
          "realtime": true,
          "realtimeState": "UPDATED",
          "stop": {
            "gtfsId": "rail:BHAMINT",
            "name": "Birmingham International"
          }
        },
        {
          "stopPosition": 6,
          "scheduledDeparture": 92100,
          "realtimeDeparture": 93300,
          "departureDelay": 1200,
          "realtime": true,
          "realtimeState": "UPDATED",
          "stop": {
            "gtfsId": "rail:BHAMNWS",
            "name": "Birmingham New Street"
          }
        },
        {
          "stopPosition": 7,
          "scheduledDeparture": 93720,
          "realtimeDeparture": 94920,
          "departureDelay": 1200,
          "realtime": true,
          "realtimeState": "UPDATED",
          "stop": {
            "gtfsId": "rail:WVRMPTN",
            "name": "Wolverhampton"
          }
        }
      ]
    }
  }
}
```

## Time zones

Each region's timetable is in one time zone, and the clock times in the timetable are in that time zone. See [Converting a local time](../guides/02-key-concepts.md#converting-a-local-time).

The journey planner API reports the time zone: every operator in the timetable has a `timezone`. To read it, list the region's timetables (`feeds`) and their operators (`agencies`):

```graphql
query {
  feeds {
    feedId
    agencies {
      name
      timezone
    }
  }
}
```

The response from the `GB` region, trimmed to one operator per feed:

```json
{
  "data": {
    "feeds": [
      { "feedId": "bus", "agencies": [{ "name": "Oakleys Coaches", "timezone": "Europe/London" }] },
      { "feedId": "rail", "agencies": [{ "name": "Network Rail Wales", "timezone": "Europe/London" }] }
    ]
  }
}
```

| Region | Time zone |
|--------|-----------|
| `GB` | `Europe/London` |
| `FR` | `Europe/Paris` |

The time zone of a region does not change, so you can hold it as configuration rather than ask for it on every request.

## Types

This section describes the fields you are most likely to need. OpenTripPlanner's [schema reference](https://docs.opentripplanner.org/api/dev-2.x/graphql-gtfs/) has every field of every type.

### Stop

| Field | Type | Description |
|-------|------|-------------|
| `gtfsId` | `String!` | The stop's id, as `{feed}:{id}`. Use it wherever a stop is asked for, and as the stop's code (code type `GTFS`) when registering a journey |
| `name` | `String!` | The stop's name |
| `code` | `String` | The code shown to the public at the stop, where there is one. For railway stations in Great Britain this is the three-letter station code |
| `vehicleMode` | `Mode` | The kind of transport that calls at the stop, for example `RAIL` or `BUS` |
| `lat`, `lon` | `Float` | The stop's position |
| `parentStation` | `Stop` | The station the stop is part of, when it is one of several platforms or stands |
| `platformCode` | `String` | The platform or stand, for a stop that is part of a station |
| `stoptimesWithoutPatterns` | [`[Stoptime]`](#stoptime) | The stop's departure board. Arguments below |

Arguments of `stoptimesWithoutPatterns`:

| Argument | Type | Default | Description |
|----------|------|---------|-------------|
| `startTime` | `Long` | Now | Return departures after this moment, in seconds since 1 January 1970 UTC |
| `timeRange` | `Int` | `86400` | How far ahead to look, in seconds |
| `numberOfDepartures` | `Int` | `5` | The most departures to return |
| `omitNonPickups` | `Boolean` | `false` | `true` to leave out services that call at the stop but cannot be boarded there |
| `omitCanceled` | `Boolean` | `true` | `false` to include cancelled services |

### Stoptime

One call by one service at one stop.

| Field | Type | Description |
|-------|------|-------------|
| `serviceDay` | `Long` | The start of the service's day, in seconds since 1 January 1970 UTC. The other times are counted from it |
| `scheduledDeparture`, `scheduledArrival` | `Int` | The scheduled times, in seconds after `serviceDay` |
| `realtimeDeparture`, `realtimeArrival` | `Int` | The expected times, in seconds after `serviceDay`. The same as the scheduled times when there is no live information |
| `departureDelay`, `arrivalDelay` | `Int` | How late, in seconds. Negative when early |
| `realtime` | `Boolean` | `true` when the service has live information |
| `realtimeState` | `RealtimeState` | `SCHEDULED` (timetable only), `UPDATED` (live information applied) or `CANCELED`, among others |
| `headsign` | `String` | Where the service is going, as shown on the vehicle |
| `stopPosition` | `Int` | The call's place in the service's sequence of stops. It increases along the route |
| `stop` | [`Stop`](#stop-1) | The stop |
| `trip` | [`Trip`](#trip-1) | The service |

To convert a stop time into a moment in time, add it to `serviceDay`: a `serviceDay` of `1796256000` and a `scheduledDeparture` of `32760` make `1796288760`, which is 09:06 on 3 December 2026 (UTC).

A service that runs past midnight has times greater than `86400`.

### PlanConnection

The result of a plan.

| Field | Type | Description |
|-------|------|-------------|
| `edges` | `[PlanEdge]` | The itineraries. Each edge has a `node`, an [`Itinerary`](#itinerary) |
| `routingErrors` | [`[RoutingError!]!`](#routingerror) | Why nothing was found, where the planner can say. Empty otherwise |
| `pageInfo` | `PlanPageInfo!` | `startCursor` and `endCursor`, to give as `before` and `after`; `hasPreviousPage` and `hasNextPage`; and `searchWindowUsed`, the period searched |

### RoutingError

| Field | Type | Description |
|-------|------|-------------|
| `code` | `RoutingErrorCode!` | The reason, for example `OUTSIDE_SERVICE_PERIOD`. [Handle an empty result](../guides/planning-journeys.md#handle-an-empty-result) lists them |
| `description` | `String!` | The reason as a sentence, for a developer to read |
| `inputField` | `InputField` | Which part of the request it concerns: `FROM`, `TO` or `DATE_TIME`. Can be `null` |

### Itinerary

One way of making a journey.

| Field | Type | Description |
|-------|------|-------------|
| `start`, `end` | `OffsetDateTime` | When the journey starts and ends |
| `duration` | `Long` | How long it takes, in seconds |
| `numberOfTransfers` | `Int!` | How many changes it has |
| `walkDistance` | `Float` | How far the traveller walks in all, in metres |
| `legs` | [`[Leg]!`](#leg-1) | Its legs, in travelling order |

### Leg

One part of an itinerary: a ride on one service, or a walk.

| Field | Type | Description |
|-------|------|-------------|
| `id` | `String` | The planner's id for the leg, for a ride. Give it as `legId` when registering the journey. `null` for a walk. It is not the leg id that registering a journey returns |
| `mode` | `Mode` | The kind of transport, for example `RAIL`, `BUS`, `TRAM`, `SUBWAY`, or `WALK` |
| `transitLeg` | `Boolean` | `true` for a ride on public transport, `false` for a walk |
| `start`, `end` | `LegTime!` | When the leg starts and ends. `scheduledTime` is the timetabled time. `estimated` is `null` without live information, and otherwise holds `time` (the expected time) and `delay` (how late, as an ISO 8601 duration such as `PT12M`) |
| `from`, `to` | `Place!` | Where the leg starts and ends. `name`, and for a ride, `stop` |
| `trip` | [`Trip`](#trip-1) | The service, for a ride |
| `route` | `Route` | The service's route, for a ride: `gtfsId`, `shortName`, `longName`, `mode`, `agency { name }` |
| `headsign` | `String` | Where the service is going |
| `realTime` | `Boolean` | `true` when the leg has live information |
| `realtimeState` | `RealtimeState` | `SCHEDULED` (timetable only), `UPDATED` (live information applied) or `CANCELED`, among others |
| `alerts` | [`[Alert]`](#alert) | The alerts about the leg's service and the two stops it runs between |
| `duration` | `Float` | How long the leg takes, in seconds |
| `distance` | `Float` | How far it is, in metres |

### Trip

One service: one vehicle's run along a route on a day.

| Field | Type | Description |
|-------|------|-------------|
| `gtfsId` | `String!` | The service's id, as `{feed}:{id}`. Give it as `tripId` and `legReference` when registering a journey |
| `tripHeadsign` | `String` | Where the service is going |
| `route` | `Route!` | The route the service runs on. Its `gtfsId` is the `routeId` to give when registering a journey |
| `stoptimesForDate(serviceDate: String)` | [`[Stoptime]`](#stoptime) | The stops the service calls at on a day, in order. `serviceDate` is the service's day as `YYYYMMDD` |
| `alerts(types: [TripAlertType])` | [`[Alert]`](#alert) | The alerts about the service. `types: [TRIP, STOPS_ON_TRIP]` gives those about the service itself and about each stop it calls at |

### Alert

A piece of live information about a service, or about a service at one of its stops.

| Field | Type | Description |
|-------|------|-------------|
| `alertHeaderText` | `String` | The kind of alert, for example `platform`. See the table of kinds of alert below |
| `alertDescriptionText(language: String)` | `String!` | The alert's value. Its form depends on the kind. Always give `language`, for example `"en"`: without it, the language of a reason may not be the one you expect |
| `effectiveStartDate`, `effectiveEndDate` | `Long` | When the alert applies from and to, in seconds since 1 January 1970 UTC. The end can be `null` |
| `alertSeverityLevel` | `AlertSeverityLevelType` | `INFO`, `WARNING`, `SEVERE` or `UNKNOWN_SEVERITY` |
| `alertCause`, `alertEffect` | `AlertCauseType`, `AlertEffectType` | The cause and the effect, where they are known |

The following table lists kinds of alert. The list is not complete: which kinds appear depends on the region and the operator, and new kinds are added.

| `alertHeaderText` | `alertDescriptionText` | Meaning |
|-------------------|------------------------|---------|
| `platform` | `{stop}:{platform}`, for example `RUGBY:5` | The platform the service uses at that stop |
| `carriages` | `{stop}:{number}` | How many carriages the service has at that stop |
| `departure_delayed`, `arrival_delayed` | `{stop}:true` or `{stop}:false` | `true` when the departure from, or arrival at, that stop is delayed by an unknown amount |
| `cancellation` | `{stop}` | The service's call at that stop is cancelled |
| `cancellation_cleared` | `{stop}` | A call that had been cancelled is running after all. Of a `cancellation` and a `cancellation_cleared` for the same stop, the one with the later `effectiveStartDate` is the current state |
| `delay_reason`, `cancel_reason` | A string containing JSON, with the reason in `summary` | Why the service is delayed, or cancelled |
| `planned_delay_reason`, `planned_cancel_reason` | A string containing JSON, with the reason in `summary` | A disruption planned in advance |

`{stop}` is the stop's id without the part up to its first colon: `RUGBY` for `rail:RUGBY`.

The same kinds, under the same names, appear in the live status of a registered journey. See [`LiveLegAdditionalData`](graphql-types.md#livelegadditionaldata).

## See also

- [API reference](README.md): the conventions that apply to every API, including identifiers, and dates and times
- [Errors and limits](errors-and-limits.md#journey-planner-api-errors): the errors the journey planner API returns, and the rate limits
- [Plan journeys](../guides/planning-journeys.md): how to use the journey planner API on its own, with an example of each option
- [Find a journey](../guides/03-finding-a-journey.md): how to use the journey planner API to find a journey to register, and how to read its live information
- [Key concepts](../guides/02-key-concepts.md): regions, stops and stop ids, and dates and times
- [GraphQL API](graphql-api.md): the operations for registering a journey that you have found
- [OpenTripPlanner schema reference](https://docs.opentripplanner.org/api/dev-2.x/graphql-gtfs/): every type and field of OpenTripPlanner's GTFS GraphQL API
