# Step 3: Finding a journey

Before you can register a journey you need to know which services the user is taking. This page shows the two ways to find out with the journey planner API, and what to do if you know already.

| | When to use it |
|---|---|
| [Option A: plan a journey](#option-a-plan-a-journey) | The user tells you where they are going from and to, and when |
| [Option B: read a departure board](#option-b-read-a-departure-board) | The user is at, or going to, a particular stop and picks their service from the next departures |
| [Option C: you already know the service](#option-c-you-already-know-the-service) | Your own system holds the journey, for example from a ticket booking |

All three end the same way: with the details of each leg, ready to register in [step 4](04-registering-a-journey.md).

## Making a planner request

The journey planner API is a GraphQL endpoint, with the region in its address:

```
POST https://planner.staging-client-api.journey-alerts.com/otp/{region}/gtfs/v1
```

Replace `{region}` with the region's code in lower case, for example `gb`. Send the same `Authorization` header as everywhere else, and a JSON body with `query` and `variables`:

```bash
curl https://planner.staging-client-api.journey-alerts.com/otp/gb/gtfs/v1 \
  --header "Authorization: Bearer YOUR_API_KEY" \
  --header "Content-Type: application/json" \
  --data '{"query": "query ($id: String!) { stop(id: $id) { gtfsId name } }", "variables": {"id": "rail:COVNTRY"}}'
```

The examples on this page show the query and its variables separately, to keep them readable. Send them as the `query` and `variables` members of the body, as above.

The planner is an [OpenTripPlanner](https://docs.opentripplanner.org/en/latest/apis/GTFS-GraphQL-API/) GTFS GraphQL API. This page covers what you need for registering journeys. The [planner reference](../reference/planner-api.md) has more, and links to OpenTripPlanner's own documentation for everything else.

## Find stops

You need the id (`gtfsId`) of each stop you ask the planner about.

### Search by name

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

The response lists every stop whose name contains the text. For "Coventry" there are 70, most of them bus stops. Use `vehicleMode` to tell them apart. The railway station's entry is:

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

### Look up a stop you already have an id for

```graphql
query ($id: String!) {
  stop(id: $id) {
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
      "lon": -1.51346
    }
  }
}
```

### Convert codes you already hold

If your own system identifies stops by another kind of code, the `locations` query on the **GraphQL API** (not the planner) converts them to planner ids. This example converts two railway station codes used in Great Britain:

```graphql
query ($input: LocationInput!) {
  locations(input: $input) {
    code
    codeType
    name
    gtfsId
    latitude
    longitude
  }
}
```

```json
{ "input": { "codes": ["COV", "BHM"], "codeType": "CRS", "codeOnly": "true", "region": "GB" } }
```

```json
{
  "data": {
    "locations": [
      {
        "code": "COV",
        "codeType": "CRS",
        "name": "Coventry",
        "gtfsId": "rail:COVNTRY",
        "latitude": 52.40081,
        "longitude": -1.51346
      },
      {
        "code": "BHM",
        "codeType": "CRS",
        "name": "Birmingham New Street",
        "gtfsId": "rail:BHAMNWS",
        "latitude": 52.47782,
        "longitude": -1.90021
      }
    ]
  }
}
```

Codes that are not found are left out of the answer. See [`locations`](../reference/graphql-api.md#locations) for the code types.

## Option A: plan a journey

Ask the planner for journeys between two stops with `planConnection`.

```mermaid
sequenceDiagram
    participant U as Your user
    participant Y as Your system
    participant P as Journey planner API

    U->>Y: From Coventry to Birmingham New Street, tomorrow at 9
    Y->>P: planConnection (origin, destination, earliest departure)
    P-->>Y: Itineraries, each a list of legs
    Y->>U: Show the itineraries
    U->>Y: Choose one
    Note over Y: Keep the chosen itinerary's legs for step 4
```

### The request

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

| Part of the request | Meaning |
|---------------------|---------|
| `origin`, `destination` | Where the journey starts and ends. Here each is a stop, given by its `gtfsId` |
| `dateTime: { earliestDeparture }` | The earliest the user wants to leave. Use `latestArrival` instead to plan for a time they must arrive by |
| `first` | The most itineraries to return |
| `modes: { transitOnly: true }` | Leave out answers that are walking all the way |

### The response

Each entry in `edges` is one itinerary: one way of making the journey. Its `legs` are in travelling order.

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

### What to keep

For each leg of the itinerary the user chooses where `transitLeg` is `true`, keep these values. You will send them when you register the journey.

| From the leg | Example | What it is |
|--------------|---------|------------|
| `id` | `rO0ABXdxABhTQ0hFRFVMRURfVFJBTlNJVF9MRUdfVjMAI3JhaWw6VzMzOTQ1X1BfMjAyNi0wNS0xOF8yMDI2LTEyLTExAAoyMDI2LTEyLTAzAAAAAQAAAAMADHJhaWw6Q09WTlRSWQAMcmFpbDpCSEFNTldTAAA=` | The planner's id for this leg. It ties the journey to this exact service |
| `mode` | `RAIL` | The kind of transport |
| `start.scheduledTime` | `2026-12-03T09:06:00Z` | The scheduled departure |
| `from.stop.gtfsId`, `from.stop.name` | `rail:COVNTRY`, `Coventry` | The stop where the leg starts |
| `to.stop.gtfsId`, `to.stop.name` | `rail:BHAMNWS`, `Birmingham New Street` | The stop where the leg ends |
| `trip.gtfsId` | `rail:W33945_P_2026-05-18_2026-12-11` | The service's id |
| `route.gtfsId` | `rail:452230` | The route's id |

Legs where `transitLeg` is `false` are walking (or another way of getting about under your own power). Show them to the user, but do not register them.

`estimated` is `null` when the service has no live information yet. When it has, it holds the expected time and the delay.

> **Register soon after planning.** A leg's `id` stops being valid when timetables are next updated, which can be the same day.

### Planning from a place that is not a stop

`origin` and `destination` can each be a point on the map instead of a stop. Give a `coordinate` in place of a `stopLocation`:

```graphql
query ($when: OffsetDateTime!) {
  planConnection(
    origin: { location: { coordinate: { latitude: 52.4008, longitude: -1.5135 } } }
    destination: { location: { coordinate: { latitude: 52.4778, longitude: -1.8985 } } }
    dateTime: { earliestDeparture: $when }
    first: 1
  ) {
    edges {
      node {
        start
        end
        legs {
          mode
          transitLeg
          from { name }
          to { name }
          start { scheduledTime }
          end { scheduledTime }
        }
      }
    }
  }
}
```

```json
{ "when": "2026-12-03T09:00:00+00:00" }
```

The itinerary then usually begins and ends with a walking leg. Here the user walks to Coventry station, takes the 09:15 train, and walks from Birmingham New Street:

```json
{
  "data": {
    "planConnection": {
      "edges": [
        {
          "node": {
            "start": "2026-12-03T09:05:57Z",
            "end": "2026-12-03T09:49:45Z",
            "legs": [
              {
                "mode": "WALK",
                "transitLeg": false,
                "from": {
                  "name": "Origin"
                },
                "to": {
                  "name": "Coventry"
                },
                "start": {
                  "scheduledTime": "2026-12-03T09:05:57Z"
                },
                "end": {
                  "scheduledTime": "2026-12-03T09:15:00Z"
                }
              },
              {
                "mode": "RAIL",
                "transitLeg": true,
                "from": {
                  "name": "Coventry"
                },
                "to": {
                  "name": "Birmingham New Street"
                },
                "start": {
                  "scheduledTime": "2026-12-03T09:15:00Z"
                },
                "end": {
                  "scheduledTime": "2026-12-03T09:45:00Z"
                }
              },
              {
                "mode": "WALK",
                "transitLeg": false,
                "from": {
                  "name": "Birmingham New Street"
                },
                "to": {
                  "name": "Destination"
                },
                "start": {
                  "scheduledTime": "2026-12-03T09:45:00Z"
                },
                "end": {
                  "scheduledTime": "2026-12-03T09:49:45Z"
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

Register only the leg where `transitLeg` is `true`.

## Option B: read a departure board

Show the next departures from a stop, and let the user pick the service they are catching and where they are getting off. It takes two requests.

```mermaid
sequenceDiagram
    participant U as Your user
    participant Y as Your system
    participant P as Journey planner API

    Y->>P: 1. Departures from the stop
    P-->>Y: The next services
    Y->>U: Show the departure board
    U->>Y: Choose a service
    Y->>P: 2. The stops that service calls at
    P-->>Y: Stops and times
    Y->>U: Show the stops after theirs
    U->>Y: Choose where to get off
    Note over Y: Keep the service, the two stops and the departure time for step 4
```

### Request 1: the departures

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

| Argument | Meaning |
|----------|---------|
| `startTime` | Show departures from this moment, in seconds since 1 January 1970 UTC. 1796288400 is 09:00 on 3 December 2026. Leave it out for departures from now |
| `numberOfDepartures` | The most departures to return |
| `omitNonPickups` | Leave out services that call at the stop but cannot be boarded there |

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

**Working out the times.** Times on a departure board are given in seconds after `serviceDay`, which is the start of the service's day in seconds since 1 January 1970 UTC.

| To get | Add | For the third departure above |
|--------|-----|-------------------------------|
| The scheduled departure | `serviceDay + scheduledDeparture` | `1796256000 + 32760 = 1796288760`, which is 09:06 on 3 December 2026 |
| The expected departure | `serviceDay + realtimeDeparture` | The same, as the service is on time |

`departureDelay` is in seconds. `realtime` is `true` when the service has live information. The list is in order of expected departure, so a late-running service can appear after one that is scheduled later.

### Request 2: where the service calls

For the departure the user picks, ask for the stops it calls at. Pass the service's `trip.gtfsId`, and the day of `serviceDay` as `YYYYMMDD` in the region's local time.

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

The stops are in calling order. Those after the user's stop are where they can get off: here, Birmingham International and Birmingham New Street. Times are again in seconds after `serviceDay`.

### What to keep

| Value | Example | Where it comes from |
|-------|---------|---------------------|
| The service's id | `rail:W33945_P_2026-05-18_2026-12-11` | `trip.gtfsId` |
| The route's id and mode | `rail:452230`, `RAIL` | `trip.route.gtfsId`, `trip.route.mode` |
| The boarding stop's id and name | `rail:COVNTRY`, `Coventry` | The stop the board is for |
| The stop the user gets off at | `rail:BHAMINT`, `Birmingham International` | The stop they chose from request 2. If you do not ask, use the last one |
| The scheduled departure from the boarding stop | `2026-12-03T09:06:00+00:00` | `serviceDay + scheduledDeparture`, written as a date and time with an offset |

There is no leg `id` on this path. The service's id is enough.

## Option C: you already know the service

If your own system already holds the journey, you do not have to ask the planner at all. To register it you need, for each leg:

- the stop where it starts and the stop where it ends, as ids or codes ([Find stops](#find-stops) shows how to look them up)
- the service's **scheduled** departure from the first of those stops, as a date and time with an offset
- the kind of transport, for example `RAIL` or `BUS`

Journey Alerts then finds the service that leaves that stop for the other one at exactly that time.

> **The time must match the timetable exactly.** If no service leaves at the time you give, the journey is still registered but there is nothing for Journey Alerts to follow. After registering, read `journeyStatus` and check that `tripId` is set ([step 5](05-following-a-journey.md#reading-live-status)). To be certain which service is followed, look it up in the planner first, as in option A or B, and include its ids when you register.

Next: [Registering a journey](04-registering-a-journey.md)
