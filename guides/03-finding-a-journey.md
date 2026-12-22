# Step 3: Find a journey

Before you can register a journey, you need to know which services the user is taking. This page shows the two ways to find them with the journey planner API, how to confirm a service that your own system already holds, and how to read live information from the planner.

**On this page**

- [Choose how to find a journey](#choose-how-to-find-a-journey)
- [Make a planner request](#make-a-planner-request)
- [Find stops](#find-stops)
  - [Search by name](#search-by-name)
  - [Look up a stop you already have an id for](#look-up-a-stop-you-already-have-an-id-for)
  - [Convert codes you already hold](#convert-codes-you-already-hold)
- [Option A: plan a journey](#option-a-plan-a-journey)
  - [Send the request](#send-the-request)
  - [Read the response](#read-the-response)
  - [How results are ordered](#how-results-are-ordered)
  - [Values to keep for registration](#values-to-keep-for-registration)
  - [Plan from a place that is not a stop](#plan-from-a-place-that-is-not-a-stop)
- [Option B: read a departure board](#option-b-read-a-departure-board)
  - [Request 1: Read the departures](#request-1-read-the-departures)
  - [Request 2: Read the stops the service calls at](#request-2-read-the-stops-the-service-calls-at)
  - [Values to keep for registration](#values-to-keep-for-registration-1)
- [Option C: confirm a service you already know](#option-c-confirm-a-service-you-already-know)
  - [Confirm the service with the planner](#confirm-the-service-with-the-planner)
  - [Registering without the planner's ids](#registering-without-the-planners-ids)
- [Get live information](#get-live-information)
  - [Where live information appears](#where-live-information-appears)
  - [Live information for a leg](#live-information-for-a-leg)
  - [Kinds of alert](#kinds-of-alert)
  - [Reasons for delays and cancellations](#reasons-for-delays-and-cancellations)
  - [Live information for a whole service](#live-information-for-a-whole-service)
- [Next steps](#next-steps)

> [!NOTE]
> The examples on this page were recorded on 3 December 2026 and follow the 09:06 from Coventry to Birmingham New Street. Identifiers such as leg ids and `tripId` change with the timetable, so plan again for a departure that is still ahead before you send any of these requests. See [About the examples](README.md#about-the-examples).

## Choose how to find a journey

| Option | When to use it |
|--------|----------------|
| [Option A: plan a journey](#option-a-plan-a-journey) | The user tells you where they are travelling from and to, and when |
| [Option B: read a departure board](#option-b-read-a-departure-board) | The user is at, or going to, a particular stop and picks their service from the next departures |
| [Option C: confirm a service you already know](#option-c-confirm-a-service-you-already-know) | Your own system holds the journey, for example from a ticket booking |

All three options end the same way: with the details of each leg, ready to register in [step 4](04-registering-a-journey.md).

> [!IMPORTANT]
> **A journey is always a particular service.** Journey Alerts follows the train, bus or other service that the user is on, so you must know which one that is before you register. A ticket that is valid on any service within a period, such as a flexible or anytime ticket, cannot be registered as it stands, because there is no way to follow "whichever service they take". It is your application's responsibility to find out which service the user means to catch, for example by asking them to choose it from a departure board shortly before they travel ([option B](#option-b-read-a-departure-board)), and to register that service.

If you only want to plan journeys, and not to register them, see [Plan journeys](planning-journeys.md). It also describes more of what a plan can do: paging, filters, places on the way, and driving to a station.

The planner also has live information about services that are running: the times now expected, platforms, cancellations and the reasons for delays. See [Get live information](#get-live-information).

## Make a planner request

The journey planner API is a GraphQL endpoint, with the region in its address:

```text
POST https://planner.staging-client-api.journey-alerts.com/otp/{region}/gtfs/v1
```

Replace `{region}` with the region's code in lower case, for example `gb`. Send the same `Authorization` header as everywhere else, and a JSON body with `query` and `variables`:

```bash
curl https://planner.staging-client-api.journey-alerts.com/otp/gb/gtfs/v1 \
  --header "Authorization: Bearer YOUR_API_KEY" \
  --header "Content-Type: application/json" \
  --data '{"query": "query ($id: String!) { stop(id: $id) { gtfsId name } }", "variables": {"id": "rail:COVNTRY"}}'
```

The examples on this page show each query and its variables separately, so that they are easier to read. Send them as the `query` and `variables` members of the body, as above.

The planner is an [OpenTripPlanner](https://docs.opentripplanner.org/en/latest/apis/GTFS-GraphQL-API/) GTFS GraphQL API. This page covers what you need to register journeys. The [planner reference](../reference/planner-api.md) describes more of the API, and links to OpenTripPlanner's own documentation for everything else.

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

The response lists every stop whose name contains the text. For "Coventry" there are 70, most of them bus stops. Use `vehicleMode` to tell them apart. This is the railway station's entry:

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

**Stations with several platforms.** In some regions, each platform or stand of a station is a stop of its own, and these stops share a `parentStation`. Ask for `parentStation { gtfsId name }` with each stop to see which stops belong together. To plan a journey from anywhere in a station, give the station's `gtfsId` in place of a stop's. The legs of the plan name the exact stops used, and those are the stops to register.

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

If your own system identifies stops by another kind of code, the `locations` query converts those codes to stop ids.

`locations` is not a planner query. It is on the **GraphQL API**, which is a different endpoint from the journey planner and has no region in its address:

```text
POST https://staging-client-api.journey-alerts.com/graphql
```

This example converts two railway station codes used in Great Britain, whose code type is `CRS`:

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

`codeOnly` is the string `"true"`, in quotes. It is a string, not a boolean, and the example is correct as written.

As a `curl` command:

```bash
curl https://staging-client-api.journey-alerts.com/graphql \
  --header "Authorization: Bearer YOUR_API_KEY" \
  --header "Content-Type: application/json" \
  --data '{"query": "query ($input: LocationInput!) { locations(input: $input) { code codeType name gtfsId latitude longitude } }", "variables": {"input": {"codes": ["COV", "BHM"], "codeType": "CRS", "codeOnly": "true", "region": "GB"}}}'
```

The response gives each stop's id as `gtfsId`:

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

Codes that are not found are left out of the response. See [`locations`](../reference/graphql-api.md#locations) in the reference, and [Stop code types](../reference/graphql-types.md#stop-code-types) for the kinds of code.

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

### Send the request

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

The table describes each part of the request, and the optional `searchWindow`, which the example does not use.

| Part of the request | Meaning |
|---------------------|---------|
| `origin`, `destination` | Where the journey starts and ends. Here each is a stop, given by its `gtfsId` |
| `dateTime: { earliestDeparture }` | The earliest time the user wants to leave. Use `latestArrival` instead to plan for a time by which they must arrive, and send `searchWindow` with it |
| `first` | The most itineraries to return. When it is not given, the planner returns at most 12. Fewer are returned when fewer leave within the search window |
| `searchWindow` | Optional. A `Duration`: the period after `earliestDeparture`, or before `latestArrival`, in which to look, as an ISO 8601 duration such as `PT2H`. Without it, the planner chooses the window itself, often less than an hour. With `latestArrival` it must be longer than the journey, or nothing is found. See [Set the search window](planning-journeys.md#set-the-search-window) |
| `modes: { transitOnly: true }` | Leave out itineraries that are walking all the way |

### Read the response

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

### How results are ordered

The planner orders itineraries by expected departure, using live information where it has it. A delayed service whose scheduled departure is before `earliestDeparture` can therefore come first, because it is now expected to leave after that time, and the user can still catch it. For example, on 3 December 2026, a plan with `earliestDeparture` set to 16:16 returned the 16:15 from Coventry to Birmingham New Street, expected at 16:18, as its first itinerary.

Register such a service with its scheduled departure, `start.scheduledTime`, as for any other service.

To offer only services scheduled to leave at or after a particular time, keep the itineraries whose first transit leg has a `start.scheduledTime` at or after that time.

### Values to keep for registration

For each leg of the chosen itinerary where `transitLeg` is `true`, keep these values. You send them when you register the journey.

| From the leg | Example | What it is |
|--------------|---------|------------|
| `id` | `rO0ABXdxABhTQ0hFRFVMRURfVFJBTlNJVF9MRUdfVjMAI3JhaWw6VzMzOTQ1X1BfMjAyNi0wNS0xOF8yMDI2LTEyLTExAAoyMDI2LTEyLTAzAAAAAQAAAAMADHJhaWw6Q09WTlRSWQAMcmFpbDpCSEFNTldTAAA=` | The planner's id for this leg. It ties the journey to this exact service. You send it as `legId` |
| `mode` | `RAIL` | The kind of transport |
| `start.scheduledTime` | `2026-12-03T09:06:00Z` | The scheduled departure |
| `from.stop.gtfsId`, `from.stop.name` | `rail:COVNTRY`, `Coventry` | The stop where the leg starts |
| `to.stop.gtfsId`, `to.stop.name` | `rail:BHAMNWS`, `Birmingham New Street` | The stop where the leg ends |
| `trip.gtfsId` | `rail:W33945_P_2026-05-18_2026-12-11` | The service's id |
| `route.gtfsId` | `rail:452230` | The route's id |

Legs where `transitLeg` is `false` are walking, or another way of travelling under the user's own power. Show them to the user, but do not register them.

`estimated` is `null` when the service has no live information yet, as here, where the plan is for the next day. When the service has live information, `estimated` holds the expected time and the delay. See [Get live information](#get-live-information).

> [!IMPORTANT]
> **Register soon after planning.** The planner's `id` for a leg stops being valid when timetables are next updated, which can be on the same day. It must be valid at the moment you register, because that is when it is used to find the service. Following the journey and producing its events do not use it again, so a journey registered weeks ahead is not affected when the `id` later stops being valid. What a later change to the timetable does to a registered journey is a separate matter: see [A journey registered well ahead](04-registering-a-journey.md#a-journey-registered-well-ahead).

### Plan from a place that is not a stop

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

The itinerary then usually begins and ends with a walking leg. In this response, the user walks to Coventry station, takes the 09:15 train, and walks from Birmingham New Street:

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

Show the next departures from a stop, and let the user pick the service they are catching and the stop where they are getting off. This option takes two requests.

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

### Request 1: Read the departures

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

**Working out the times.** Times on a departure board are given in seconds after `serviceDay`, which is the start of the service's day in seconds since 1 January 1970 UTC. The service date, the day of `serviceDay`, must be worked out in the region's time zone, not in UTC. See [Converting a local time](02-key-concepts.md#converting-a-local-time).

| To get | Add | For the third departure above |
|--------|-----|-------------------------------|
| The scheduled departure | `serviceDay + scheduledDeparture` | `1796256000 + 32760 = 1796288760`, which is 09:06 on 3 December 2026 |
| The expected departure | `serviceDay + realtimeDeparture` | The same, as the service is on time |

`departureDelay` is in seconds. `realtime` is `true` when the service has live information, and `realtimeState` says what kind of live information it is. The list is in order of expected departure, so a late-running service can appear after one that is scheduled later. Cancelled services are left out unless you add the argument `omitCanceled: false`. See [Get live information](#get-live-information).

### Request 2: Read the stops the service calls at

For the departure the user picks, ask for the stops the service calls at. Pass the service's `trip.gtfsId`, and the day of `serviceDay` as `YYYYMMDD` in the region's local time. Work out this service date in the region's time zone, not in UTC: see [Converting a local time](02-key-concepts.md#converting-a-local-time).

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

The stops are in calling order. The stops after the user's stop are where they can get off: here, Birmingham International and Birmingham New Street. Times are again in seconds after `serviceDay`.

### Values to keep for registration

| Value | Example | Where it comes from |
|-------|---------|---------------------|
| The service's id | `rail:W33945_P_2026-05-18_2026-12-11` | `trip.gtfsId` |
| The route's id and mode | `rail:452230`, `RAIL` | `trip.route.gtfsId`, `trip.route.mode` |
| The boarding stop's id and name | `rail:COVNTRY`, `Coventry` | The stop the board is for |
| The stop the user gets off at | `rail:BHAMINT`, `Birmingham International` | The stop they chose from request 2. If you do not ask, use the last one |
| The scheduled departure from the boarding stop | `2026-12-03T09:06:00+00:00` | `serviceDay + scheduledDeparture`, written as a date and time with an offset |

The departure board does not give the planner's `id` for a leg, so there is no `legId` to send on this path. For most services, the service's id is enough.

> [!IMPORTANT]
> **Services that leave after midnight.** A timetable counts a service that runs past midnight as part of the day before. On a departure board, such a departure has a `scheduledDeparture` of `86400` or more: more than a whole day of seconds after `serviceDay`. A service like this must also be registered with the planner's `id` for the leg, which a departure board does not give. Get the `id` from a plan between the two stops ([option A](#option-a-plan-a-journey)), with `earliestDeparture` set to the departure time, and register the leg whose `start.scheduledTime` is that time. If it is registered with its service id alone, the service is followed with the wrong date.

## Option C: confirm a service you already know

Your own system may already hold the journey: a ticket sale, for example, gives you the two stops and the time of the train. You can register that journey as it is, but Journey Alerts recommends that you **confirm the service with the planner first, and register it with the planner's ids**. This takes one request, and it removes any doubt about which service is followed.

### Confirm the service with the planner

| You hold | Do this | You get |
|----------|---------|---------|
| Both stops and the departure time | Plan between the two stops, as in [option A](#option-a-plan-a-journey), with `earliestDeparture` set to the departure time you hold. Take the itinerary whose leg has a `start.scheduledTime` equal to that time | The leg's `id`, the service's id (`trip.gtfsId`) and the route's id (`route.gtfsId`). This is the most exact, and the only way that works for a service that leaves after midnight |
| The boarding stop and the departure time | Read the departure board for the stop, as in [option B](#option-b-read-a-departure-board), with `startTime` set a minute before the departure time. Take the departure whose scheduled time is the one you hold and which calls at the stop where the user gets off | The service's id and the route's id |

If your stops are held as another kind of code, convert them to stop ids first ([Convert codes you already hold](#convert-codes-you-already-hold)).

If the planner has no service at the time you hold, your record and the timetable disagree. It is better to find this out now than from a journey that turns out not to be followed.

### Registering without the planner's ids

A journey can be registered with nothing but its stops, the kind of transport and the scheduled departure time of each leg ([Register a journey you already know](04-registering-a-journey.md#register-a-journey-you-already-know)). Journey Alerts then looks for the service itself. This section explains how, because the search does not always succeed.

```mermaid
flowchart TB
    R[You register a leg:<br/>stops and scheduled time,<br/>no ids] --> L1{Does a service leave that stop<br/>for the other one<br/>at exactly that time?}
    L1 -- yes --> F[That service is followed]
    L1 -- no --> N[The leg is registered,<br/>but its tripId is null:<br/>nothing is followed]
    F --> W[About two hours before<br/>the journey's first departure,<br/>every leg is looked up again,<br/>by its stops and that time]
    N --> W
    W --> L2{Does a service leave<br/>at exactly that time now?}
    L2 -- yes --> F2[The leg follows the service<br/>that leaves at that time now]
    L2 -- no --> X[The leg is left as it was.<br/>If it had no service: still nothing<br/>to follow, and no events.<br/>If it had one: it keeps the old one,<br/>which may no longer run at that time]
```

The lookup about two hours before departure is on both paths: it is made whether or not a service was found when you registered, and whether or not you sent the planner's ids.

1. **When you register**, Journey Alerts looks in the timetable for a service that leaves the leg's first stop at exactly the scheduled time you gave, and calls afterwards at its last stop. If there is one, that service is followed.
2. **If there is none**, the leg is still registered and you are still given a leg id. There is no error. The leg's `tripId` in `journeyStatus` is `null`, and nothing is followed.
3. **About two hours before the journey's first departure**, Journey Alerts looks every leg up again in the same way: by its stops and the time it was registered with. A leg that had no service may get one then, for example if the timetable for that day had not been published when you registered. A leg that had one moves to the service that leaves at that time now, which matters if the timetable has been reissued and the service has a new id.

[A journey registered well ahead](04-registering-a-journey.md#a-journey-registered-well-ahead) sets out what this later lookup does when the timetable has changed, with an example.

Matching by time has these limits:

| Situation | What happens |
|-----------|--------------|
| The time you give is not the exact scheduled departure, even by a minute | No service is found |
| A stop code is not one Journey Alerts knows | No service is found |
| Two services leave that stop for the other one in the same minute | One of them is followed. You cannot tell which without checking |
| The service leaves after midnight and the timetable counts it as part of the day before | No service is found |

In each of these cases, confirming the service with the planner and sending its ids avoids the problem.

The planner's ids do not protect against a service that is retimed after you register. The leg is left as it was registered, whichever way that was, and is not moved to the retimed service. See [A journey registered well ahead](04-registering-a-journey.md#a-journey-registered-well-ahead).

> [!IMPORTANT]
> **Always check after registering.** Whichever way you register, read `journeyStatus` straight afterwards and check two things: that `tripId` is set, and that `originDepartureTime` is the departure you meant, on the right date. See [Check that the right service is followed](04-registering-a-journey.md#check-that-the-right-service-is-followed).

## Get live information

The journey planner has more than the timetable. For a service that is running, or soon will be, it has **live information**:

- the times the service is now expected to leave and arrive
- **alerts**, which carry everything else that is known about it: platforms, the number of carriages, cancellations, and the reasons for delays and cancellations

You can ask for live information wherever the planner returns a service: in a plan, on a departure board, and again later for a leg you planned earlier.

Once a journey is registered, you do not have to ask the planner for any of this. Journey Alerts puts the same live information into the journey's status and events ([step 5](05-following-a-journey.md)).

### Where live information appears

| In | Field | Meaning |
|----|-------|---------|
| A leg (from `planConnection` or `leg`) | `realTime` | `true` when the leg has live information |
| A leg (from `planConnection` or `leg`) | `realtimeState` | `SCHEDULED`: timetable only. `UPDATED`: live information has been applied. `CANCELED`: the service is cancelled |
| A leg (from `planConnection` or `leg`) | `start.estimated`, `end.estimated` | The expected time (`time`) and how late that is (`delay`, as an ISO 8601 duration such as `PT5M` for five minutes). `null` when there is no live information |
| A leg (from `planConnection` or `leg`) | `alerts` | The alerts that apply to the leg: those about its service, and those about the two stops it runs between |
| A departure or a call (from `stoptimesWithoutPatterns` or `stoptimesForDate`) | `realtime`, `realtimeState` | As for a leg |
| A departure or a call (from `stoptimesWithoutPatterns` or `stoptimesForDate`) | `realtimeDeparture`, `realtimeArrival` | The expected times, in seconds after `serviceDay` |
| A departure or a call (from `stoptimesWithoutPatterns` or `stoptimesForDate`) | `departureDelay`, `arrivalDelay` | How late, in seconds |
| A service (from `trip`) | `alerts(types: [TRIP, STOPS_ON_TRIP])` | The alerts about the service, and about every stop it calls at |

### Live information for a leg

To get the latest live information for a leg you planned earlier, pass its `id` to the `leg` query. This is the request for a leg from Coventry to Rugby, made a few minutes before the train was due:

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

The response shows the following:

- The train was scheduled to leave Coventry at 23:27 and is expected at 23:32, five minutes late (`start`). It is expected into Rugby three minutes late (`end`).
- It will use platform 5 at Rugby (the `platform` alert).
- The four `departure_delayed` and `arrival_delayed` alerts are all `false`: there is no delay of unknown length at either stop.

The same fields can be asked for on the legs of a `planConnection` query, so you can show live information in the plan itself.

### Kinds of alert

Each alert has a kind, in `alertHeaderText`, and a value, in `alertDescriptionText`. These are the kinds you are most likely to meet:

| `alertHeaderText` | `alertDescriptionText` | Meaning |
|-------------------|------------------------|---------|
| `platform` | `{stop}:{platform}`, for example `RUGBY:5` | The platform the service uses at that stop |
| `carriages` | `{stop}:{number}`, for example `COVNTRY:8` | How many carriages the service has at that stop |
| `departure_delayed` | `{stop}:true` or `{stop}:false` | `true` when the departure from that stop is delayed and it is not known by how long. A delay of known length appears in the expected times instead |
| `arrival_delayed` | `{stop}:true` or `{stop}:false` | The same, for the arrival at that stop |
| `cancellation` | `{stop}`, for example `RUGBY` | The service's call at that stop is cancelled. A service that is cancelled altogether has one for each of its stops |
| `cancellation_cleared` | `{stop}` | A call that had been cancelled is running after all |
| `delay_reason` | A string containing JSON. See below | Why the service is delayed |
| `cancel_reason` | A string containing JSON | Why the service, or part of it, is cancelled |
| `planned_delay_reason`, `planned_cancel_reason` | A string containing JSON | A disruption that was planned in advance, such as engineering work |

`{stop}` is the stop's id without the part up to its first colon: `RUGBY` for the stop `rail:RUGBY`.

[Live alerts](../reference/alerts.md) defines every kind in full. When you read alerts, note these points:

- **Each alert has a period.** `effectiveStartDate` and `effectiveEndDate` are when it applies from and to, in seconds since 1 January 1970 UTC. `effectiveEndDate` can be `null`.
- **A stop can have both a `cancellation` and a `cancellation_cleared`.** The one with the later `effectiveStartDate` is the current state.
- **Some reasons do not apply now.** In France, the planner also returns disruptions that have ended (`SiriProgress` is `closed`) and work planned for a later date (`validityStart`). Leave these out. See [Reasons](../reference/alerts.md#reasons).
- **New kinds are added over time**, and which kinds appear depends on the region and the operator. Ignore any you do not recognise.

### Reasons for delays and cancellations

For the reason kinds, `alertDescriptionText` is a string containing a JSON object. This leg, from London Euston to Milton Keynes Central, is twenty minutes late and has a reason. The request is the `leg` query shown in [Live information for a leg](#live-information-for-a-leg), with these variables:

```json
{
  "id": "rO0ABXdzABhTQ0hFRFVMRURfVFJBTlNJVF9MRUdfVjMAJnJhaWw6VzMzODcxLWExX1BfMjAyNi0wNS0xOF8yMDI2LTEyLTEwAAoyMDI2LTEyLTAyAAAAAAAAAAEAC3JhaWw6RVVTVE9OAAxyYWlsOk1LTlNDRU4AAA=="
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
        "scheduledTime": "2026-12-02T23:30:00Z",
        "estimated": {
          "time": "2026-12-02T23:50:00Z",
          "delay": "PT20M"
        }
      },
      "end": {
        "scheduledTime": "2026-12-03T00:27:00Z",
        "estimated": {
          "time": "2026-12-03T00:47:00Z",
          "delay": "PT20M"
        }
      },
      "from": {
        "stop": {
          "gtfsId": "rail:EUSTON",
          "name": "London Euston"
        }
      },
      "to": {
        "stop": {
          "gtfsId": "rail:MKNSCEN",
          "name": "Milton Keynes Central"
        }
      },
      "trip": {
        "gtfsId": "rail:W33871-a1_P_2026-05-18_2026-12-10",
        "tripHeadsign": "Wolverhampton"
      },
      "alerts": [
        {
          "alertHeaderText": "delay_reason",
          "alertDescriptionText": "{\"version\":\"1.0\",\"source\":\"DARWIN\",\"summary\":\"This service has been delayed by damage to the overhead electric wires earlier today\"}",
          "effectiveStartDate": 1796252868,
          "effectiveEndDate": null
        }
      ]
    }
  }
}
```

Parsing `alertDescriptionText` gives:

```json
{
  "version": "1.0",
  "source": "DARWIN",
  "summary": "This service has been delayed by damage to the overhead electric wires earlier today"
}
```

| Member | Meaning |
|--------|---------|
| `summary` | The reason, as a sentence that can be shown to a passenger |
| `description` | A longer explanation, when there is one |
| `source` | Where the information came from. For information only |
| `version` | The version of this format |

Other members can be present. Ignore any you do not recognise.

Reasons can be published in more than one language. **Always state the language you want** with the `language` argument, as in `alertDescriptionText(language: "en")`. If you leave it out, the language returned may not be the one you expect.

### Live information for a whole service

To get the alerts and the expected times for every stop of a service, for example for the service a user picked from a departure board, ask the `trip` query for its `alerts` and its `stoptimesForDate`. This request is for the same London Euston service:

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

Every call is twenty minutes (1200 seconds) late. `alerts(types: [TRIP, STOPS_ON_TRIP])` asks for the alerts about the service itself and about each stop it calls at. To find the alerts for one stop, look for those whose `alertDescriptionText` begins with that stop.

## Next steps

- [Step 4: Register a journey](04-registering-a-journey.md): register the legs you have found, using the values you kept on this page.
- [Journey planner API reference](../reference/planner-api.md): more about the journey planner API than this page covers, with links to OpenTripPlanner's own documentation.
