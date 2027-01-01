# Find stops

This page shows how to find the id of a stop, which most planner requests need. You can search by name, look for stops near a place, or convert the station codes your system already holds. It also shows how to get the weather at a stop.

**On this page**

- [Before you begin](#before-you-begin)
- [Search by name](#search-by-name)
- [Look up stops by id](#look-up-stops-by-id)
- [Find stops near a place](#find-stops-near-a-place)
- [Use a station with several platforms](#use-a-station-with-several-platforms)
- [Convert codes you already hold](#convert-codes-you-already-hold)
- [Get the weather at a stop](#get-the-weather-at-a-stop)
- [List the operators](#list-the-operators)
- [Troubleshooting](#troubleshooting)
- [Next steps](#next-steps)

> [!NOTE]
> The examples on this page were recorded on 22 December 2026. Stop ids seldom change, so you can send them as they are.

## Before you begin

You need an API key, and the function or `curl` command in [Send a request](README.md#send-a-request).

A stop's id is its `gtfsId`, such as `rail:YORK`: the source of the timetable, a colon, and the stop's id in that source. Treat it as opaque, and use it exactly as you receive it.

## Search by name

```graphql
query ($name: String!) {
  stops(name: $name) {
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
{ "name": "York" }
```

The response lists every stop whose name contains the text. For "York" there are 285, most of them bus stops. This is the railway station's entry:

```json
{
  "gtfsId": "rail:YORK",
  "name": "York",
  "code": "YRK",
  "vehicleMode": "RAIL",
  "lat": 53.95796,
  "lon": -1.09318,
  "parentStation": null
}
```

To turn the response into a useful list of suggestions:

- **Filter by `vehicleMode`.** For a rail tool, keep `RAIL` only. Otherwise, use it to say what kind of stop each one is.
- **Put the closest matches first.** The planner does not rank its results. Show a stop whose name equals the text first, then those whose names begin with it.
- **Show each station once.** Where several entries have the same `parentStation`, show the station. See [Use a station with several platforms](#use-a-station-with-several-platforms).
- **Wait for the user to pause.** Every request uses some of your key's budget, so send one when typing stops, not for each letter. If your users choose from a known set of stations, hold their ids yourself and do not search at all.

## Look up stops by id

Use `ids` to look up several stops in one request:

```graphql
query ($ids: [String]) {
  stops(ids: $ids) {
    gtfsId
    name
    code
    lat
    lon
  }
}
```

```json
{ "ids": ["rail:YORK", "rail:EDINBUR"] }
```

```json
{
  "data": {
    "stops": [
      { "gtfsId": "rail:YORK", "name": "York", "code": "YRK", "lat": 53.95796, "lon": -1.09318 },
      { "gtfsId": "rail:EDINBUR", "name": "Edinburgh", "code": "EDB", "lat": 55.95186, "lon": -3.18816 }
    ]
  }
}
```

For a single stop, the `stop` query takes one `id`. It returns `null` when there is no stop with that id.

## Find stops near a place

`stopsByRadius` returns the stops within a distance of a point, in metres, nearest first:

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

To plan from a place, you do not have to find a stop first: a plan accepts coordinates. See [Plan from door to door](plan-journeys.md#plan-from-door-to-door).

## Use a station with several platforms

In some regions, each platform or stand of a station is a stop of its own, and these stops share a `parentStation`. For example, in France a search for "Versailles Chantiers" returns several railway and bus stops, all with the parent station `idfm:IDFM:63880`. In Great Britain, a railway station is a single stop, and `parentStation` is `null`.

| To | Use |
|----|-----|
| Plan to or from anywhere in the station | The station's `gtfsId`, in place of a stop's. The legs of the plan name the exact stops used |
| Show departures from the whole station | The `station` query in place of `stop`. See [Show departures from a whole station](departures.md#show-departures-from-a-whole-station) |
| Register a journey | The exact stops that the legs name |

`stop` returns `null` for a station's id, and `station` returns `null` for the id of a stop that is not a station.

## Convert codes you already hold

If your system identifies stops by another kind of code, the `locations` query converts those codes to stop ids. It is on the **GraphQL API**, not the journey planner, and accepts the same API key:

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
{ "input": { "codes": ["YRK", "EDB"], "codeType": "CRS", "codeOnly": "true", "region": "GB" } }
```

```json
{
  "data": {
    "locations": [
      { "code": "YRK", "codeType": "CRS", "name": "York", "gtfsId": "rail:YORK", "latitude": 53.95796, "longitude": -1.09318 },
      { "code": "EDB", "codeType": "CRS", "name": "Edinburgh", "gtfsId": "rail:EDINBUR", "latitude": 55.95186, "longitude": -3.18816 }
    ]
  }
}
```

`codeOnly` is the string `"true"`, in quotes. Codes that are not found are left out of the response. See [`locations`](../reference/graphql-api.md#locations), and [Stop code types](../reference/graphql-types.md#stop-code-types) for the kinds of code.

## Get the weather at a stop

The `locations` query also returns the weather at a stop: an observation, or a forecast for a time that you give. Like [converting codes](#convert-codes-you-already-hold), it is on the **GraphQL API**, not the journey planner. Give the stop ids from a plan with the code type `GTFS`, and give the time as `at`, in the `weather` field.

One `locations` gives the weather at one time. This request holds two, each under a name of its own: one for the stop where a journey starts, at the time it departs, and one for the stop where it ends, at the time it arrives. The journey is the 09:06 from Coventry, which arrives at Birmingham New Street at 09:27. The request was recorded in the test environment on 1 January 2027.

```graphql
query ($from: LocationInput!, $to: LocationInput!, $departure: String, $arrival: String) {
  from: locations(input: $from) {
    gtfsId
    name
    weather(at: $departure) {
      weather_type { id main description icon }
      main { temp }
    }
  }
  to: locations(input: $to) {
    gtfsId
    name
    weather(at: $arrival) {
      weather_type { id main description icon }
      main { temp }
    }
  }
}
```

```json
{
  "from": { "codes": ["rail:COVNTRY"], "codeType": "GTFS", "codeOnly": "true", "region": "GB" },
  "to": { "codes": ["rail:BHAMNWS"], "codeType": "GTFS", "codeOnly": "true", "region": "GB" },
  "departure": "2027-01-02T09:06:00+00:00",
  "arrival": "2027-01-02T09:27:00+00:00"
}
```

```json
{
  "data": {
    "from": [
      {
        "gtfsId": "rail:COVNTRY",
        "name": "Coventry",
        "weather": {
          "weather_type": [
            {
              "id": 500,
              "main": "Rain",
              "description": "light rain",
              "icon": "10d"
            }
          ],
          "main": {
            "temp": 6.36
          }
        }
      }
    ],
    "to": [
      {
        "gtfsId": "rail:BHAMNWS",
        "name": "Birmingham New Street",
        "weather": {
          "weather_type": [
            {
              "id": 500,
              "main": "Rain",
              "description": "light rain",
              "icon": "10d"
            }
          ],
          "main": {
            "temp": 5.95
          }
        }
      }
    ]
  }
}
```

| To show | Read |
|---------|------|
| The conditions in words | `weather_type[0].description` |
| A picture of the conditions | `weather_type[0].icon`, which names a picture. Choose one of your own for each name. See [`WeatherCondition`](../reference/graphql-types.md#weathercondition) |
| The temperature, in degrees Celsius | `main.temp` |

`weather` is `null` when no weather is held for the stop, or for the time. The stop is still returned, so allow for a `null`. [Weather](../reference/graphql-api.md#weather) in the reference says when that happens, what a request may ask for, and how the test environment differs. [`Weather`](../reference/graphql-types.md#weather) describes every field.

Each `locations` in a request uses 1 of your key's budget, so this request uses 2.

## List the operators

An operator's id is needed to [include or exclude operators](plan-journeys.md#include-or-exclude-operators) in a plan. To list every operator in a region:

```graphql
query {
  feeds {
    feedId
    agencies { gtfsId name }
  }
}
```

An operator's id has the same form as a stop's, for example `rail:VT` for Avanti West Coast. The list seldom changes, so hold it rather than ask for it each time.

## Troubleshooting

| Symptom | Cause | Resolution |
|---------|-------|------------|
| A search returns too many stops | The text is in the names of many bus stops | Filter by `vehicleMode` |
| `stop` returns `null` | The id is wrong, is of a station with several platforms, or belongs to another region | Search by name again, or use `station` |
| A converted code is missing from the response | The code is not known, or `codeType` is not its type | Check the type against [Stop code types](../reference/graphql-types.md#stop-code-types) |
| A stop's `weather` is `null` | No weather is held for the stop, or for the time | See [Weather](../reference/graphql-api.md#weather) for the cases. In the test environment it can be `null` for every stop |

## Next steps

- [Plan journeys](plan-journeys.md): plan between the stops you have found.
- [Read departures](departures.md): show the next departures from a stop.
- [Planner reference](reference.md#stops): the arguments of each query, and every field of a stop described here.
