# Journey planner

This section is a complete guide to the journey planner API: finding stops, planning journeys, reading departures and getting live information. It can be read on its own, and everything in it works without registering a journey. This page explains what the planner is for, how to send it a request, and which page describes each task.

**On this page**

- [How the planner fits into Journey Alerts](#how-the-planner-fits-into-journey-alerts)
- [Pages in this section](#pages-in-this-section)
- [Before you begin](#before-you-begin)
- [Send a request](#send-a-request)
- [Choose a query](#choose-a-query)
- [Regions](#regions)
- [Dates and times](#dates-and-times)
- [Keep requests fast](#keep-requests-fast)
- [Information the planner does not supply](#information-the-planner-does-not-supply)
- [Use OpenTripPlanner's documentation](#use-opentripplanners-documentation)
- [Follow a journey you have planned](#follow-a-journey-you-have-planned)
- [Troubleshooting](#troubleshooting)
- [Next steps](#next-steps)

## How the planner fits into Journey Alerts

Journey Alerts is a service that follows people's journeys and keeps them informed. The journey planner is the part of it that produces the details of a trip, the stops, services and times, so that the trip can be registered and followed. That is what it is designed for, and an integration normally has three stages:

```mermaid
flowchart LR
    P["Plan<br/>Journey planner API"] --> R["Register<br/>GraphQL API"] --> E["Get events<br/>Events API"]
```

It is also a complete planner, and you can use it by itself. Two approaches are supported:

| Approach | What you build | What Journey Alerts does after the plan |
|----------|----------------|-----------------------------------------|
| Plan, register and get events | Your user chooses a journey, and your system registers it. Follow the [integration guide](../guides/README.md), and use this section for more detail about planning | Monitors the journey, sends your system its events and, if you want, messages the user |
| Plan only | Your own search page, departure board, internal tool or report, from the planner's responses. This section is all you need | Nothing. A planned journey is not stored or monitored. To know whether it has changed, your system asks the planner again |

You can start with planning only and register journeys later, with the same responses. See [Follow a journey you have planned](#follow-a-journey-you-have-planned).

## Pages in this section

| Page | What it covers |
|------|----------------|
| [Find stops](find-stops.md) | Searching by name, stops near a place, stations with several platforms, converting station codes, the weather at a stop, and listing operators |
| [Plan journeys](plan-journeys.md) | Planning by departure or arrival time, earlier and later journeys, kinds of transport, operators, changes, places on the way, and door-to-door journeys |
| [Read departures](departures.md) | The next departures from a stop, with platforms and expected times, arrivals, and the stops a service calls at |
| [Get live information](live-information.md) | Delays, cancellations, platforms and reasons, for a planned journey or a whole service |
| [Planner reference](reference.md) | The arguments and results of each query, and the fields of each type |

## Before you begin

You need:

- an API key ([Step 1: Get access](../guides/01-getting-access.md)). If you only want to plan journeys, ask for a planner-only key: it needs no messaging platform or channel
- a server to send requests from. A request carries your API key, so never send one from a browser or a mobile app. See [Keep your key secure](../guides/01-getting-access.md#keep-your-key-secure)

## Send a request

The journey planner API is a GraphQL endpoint, with the region in its address:

| Environment | Address |
|-------------|---------|
| Test environment | `https://planner.staging-client-api.journey-alerts.com/otp/{region}/gtfs/v1` |
| Production environment | `https://planner.client-api.journey-alerts.com/otp/{region}/gtfs/v1` |

Send an HTTPS `POST` with your API key in the `Authorization` header, and a JSON body with `query` and `variables`:

```bash
curl https://planner.staging-client-api.journey-alerts.com/otp/gb/gtfs/v1 \
  --header "Authorization: Bearer YOUR_API_KEY" \
  --header "Content-Type: application/json" \
  --data '{"query": "query ($id: String!) { stop(id: $id) { gtfsId name } }", "variables": {"id": "rail:YORK"}}'
```

```json
{ "data": { "stop": { "gtfsId": "rail:YORK", "name": "York" } } }
```

The pages in this section show each query and its variables separately, so that they are easier to read. Send them as the `query` and `variables` members of the body, as above. In JavaScript, one function serves every query:

```javascript
async function askPlanner(region, query, variables) {
  const response = await fetch(`https://planner.staging-client-api.journey-alerts.com/otp/${region}/gtfs/v1`, {
    method: "POST",
    headers: { Authorization: `Bearer ${process.env.API_KEY}`, "Content-Type": "application/json" },
    body: JSON.stringify({ query, variables }),
  });
  const body = await response.json();
  if (body.errors) throw new Error(body.errors[0].message);
  return body.data;
}
```

Because the API is GraphQL, you receive only the fields you ask for. Add or remove fields in any query on these pages to suit what you show. The errors you can receive are in [Journey planner API errors](../reference/errors-and-limits.md#journey-planner-api-errors).

## Choose a query

| Your user wants to | Use | Described in |
|--------------------|-----|--------------|
| Find a stop by name | `stops` | [Search by name](find-stops.md#search-by-name) |
| Find the stops near a place | `stopsByRadius` | [Find stops near a place](find-stops.md#find-stops-near-a-place) |
| Travel from one place to another | `planConnection` | [Plan journeys](plan-journeys.md) |
| See the next departures from a stop | `stop`, with `stoptimesWithoutPatterns` | [Show the next departures](departures.md#show-the-next-departures) |
| See the next departures to a particular place | `planConnection`, with no changes allowed | [Show departures to one destination](departures.md#show-departures-to-one-destination) |
| See every stop a service calls at | `trip` | [Show the stops a service calls at](departures.md#show-the-stops-a-service-calls-at) |
| Know whether a planned service is on time | `leg` | [Check a planned journey](live-information.md#check-a-planned-journey) |

## Regions

`{region}` is the region's code, such as `gb`. The same query works in every region: only the region and the stop ids change.

| Region | Covers | Time zone | Timetable available until, on 22 December 2026 |
|--------|--------|-----------|-----------------------------------------------|
| `gb` | Great Britain | `Europe/London` | June 2027 |
| `fr` | Paris and its region, Île-de-France | `Europe/Paris` | January 2027 |
| `de` | The Berlin area | `Europe/Berlin` | June 2027 |

Which kinds of transport and how much live information a region has differ. Regions are added over time: ask your Journey Alerts account manager which are available to you. To read the period a region's timetable covers, in seconds since 1 January 1970 UTC:

```graphql
query {
  serviceTimeRange { start end }
}
```

A plan far ahead can be incomplete, because operators publish and amend their timetables nearer the time.

## Dates and times

The planner uses two forms of time:

| Where | Form | Example |
|-------|------|---------|
| A plan, and the legs in it | A date and time with an offset from UTC (ISO 8601) | `2027-01-06T09:00:00+00:00` |
| A departure board, and the stops a service calls at | Seconds after the start of the service's day. The start of the day, `serviceDay`, is in seconds since 1 January 1970 UTC | `54360`, which is 15:06 |

**When you send a time**, write the time on the clock in the region with that region's offset on that date: `+00:00` in Great Britain in winter and `+01:00` in summer, one hour more in France and Germany. Do not add `Z` to a clock time, because `Z` means UTC.

**When you show a time**, convert it to the region's time zone. Times in responses are often in UTC. In JavaScript:

```javascript
const clock = (moment, timeZone) =>
  new Intl.DateTimeFormat("en-GB", { timeZone, hour: "2-digit", minute: "2-digit" }).format(new Date(moment));

clock("2026-12-22T15:06:00Z", "Europe/London"); // a time from a plan: 15:06
clock((1797897600 + 54360) * 1000, "Europe/London"); // serviceDay and scheduledDeparture: 15:06
```

[Converting a local time](../guides/02-key-concepts.md#converting-a-local-time) has more examples, including services that run past midnight.

## Keep requests fast

The API allows about 30 seconds for a request. A plan between two stops usually takes one to five seconds, and a departure board without alerts much less than one. These choices have the largest effect:

- **Name the kinds of transport you need** in a plan, in `modes.transit.transit`.
- **Send the shortest `searchWindow` that serves the purpose**, and use paging for the rest.
- **Plan between stops, not coordinates**, when the traveller has already chosen a station.
- **Ask for alerts only for the departures you show.** On a board, alerts add about a tenth of a second for each departure.
- **Do not repeat a request that failed with status `502`** without changing it. Make the search smaller first.

Each planner request costs 5 from your key's budget, which allows 24 a minute unless a different figure has been agreed. If many people look at the same departure board, ask once and share the response between them. If you are planning many journeys at once, for a report for example, spread the requests over time or ask for a larger budget. See [Rate limits](../reference/errors-and-limits.md#rate-limits).

## Information the planner does not supply

The planner's schema has fields for the following, but the information is missing, or is not available in every region. Check what your region returns before you build a feature on it.

| Information | What you receive |
|-------------|------------------|
| Fares and tickets | `fareProducts` is empty |
| Carbon emissions | `emissionsPerPerson` is `null` |
| A list of cancelled services | `canceledTrips` is empty. A cancellation is an alert instead: see [Recognise a cancellation](live-information.md#recognise-a-cancellation) |
| Step-free access | It depends on the region. In France, many stops state whether they are accessible (`wheelchairBoarding`). In Great Britain, stops report `NO_INFORMATION`, so asking for a wheelchair-accessible journey does not confirm that the journey is step-free |

> [!WARNING]
> Do not tell a traveller that a journey is accessible on the strength of a plan. Direct them to the operator to confirm it.

## Use OpenTripPlanner's documentation

The planner is [OpenTripPlanner](https://docs.opentripplanner.org/en/v2.8.1/), version 2.8.1, in every region, and the endpoint is its GTFS GraphQL API. This section covers what most integrations need. The planner can do more, and these pages describe the rest:

| Page | Use it for |
|------|------------|
| [GTFS GraphQL API](https://docs.opentripplanner.org/en/v2.8.1/apis/GTFS-GraphQL-API/) | An introduction to the API |
| [Schema for version 2.8.1](https://github.com/opentripplanner/OpenTripPlanner/blob/v2.8.1/application/src/main/resources/org/opentripplanner/apis/gtfs/schema.graphqls) | Every query, argument, type and field, with a description of each. This is exactly the schema the planner uses |
| [Schema reference](https://docs.opentripplanner.org/api/dev-2.x/graphql-gtfs/) | The same information as web pages, which are easier to browse. They describe the newest development version, so they can show features that are not available here |
| [Routing modes](https://docs.opentripplanner.org/en/v2.8.1/RoutingModes/) | What each way of reaching or leaving public transport means |
| [Route request](https://docs.opentripplanner.org/en/v2.8.1/RouteRequest/) | How the planner weighs walking, waiting and changing. The settings are chosen by Journey Alerts, and a request can change those that `preferences` offers |

You can also read the schema from the endpoint by introspection. When you use OpenTripPlanner's documentation, note these differences:

- **The address and the API key are those on this page.** OpenTripPlanner's own examples use an address of their own and no key.
- **Alerts that no longer apply are left out.** See [What the planner leaves out](../reference/alerts.md#what-the-planner-leaves-out).
- **Live alerts have kinds of their own**, which only [Live alerts](../reference/alerts.md) describes.

## Follow a journey you have planned

A plan describes a journey at the moment you ask. If your users travel on the journeys they plan, they also need to know when something changes: a delay, a cancellation or a different platform.

| Approach | What your system does |
|----------|-----------------------|
| Ask the planner again | Sends a [`leg`](live-information.md#check-a-planned-journey) request for each leg, as often as you need the latest information. Suits a page that a user has open |
| Register the journey | Sends one request. Journey Alerts then monitors the journey and sends your system an event when something changes. Suits everything else, because nothing has to be polled |

Journey Alerts recommends registering any journey that a person is going to make. The values you need are already in the plan: for each leg where `transitLeg` is `true`, keep its `id`, `mode`, `start.scheduledTime`, the `stop` of `from` and `to`, `trip { gtfsId }` and `route { gtfsId }`. Then continue with [Step 4: Register a journey](../guides/04-registering-a-journey.md) and [Step 5: Follow a journey](../guides/05-following-a-journey.md).

A planner-only key cannot register journeys. Ask Journey Alerts support (api-support@journey-alerts.com) to add events to your integration: your keys can then register journeys on the events-only platform, `crm`, which never contacts your users.

## Troubleshooting

| Symptom | Cause | Resolution |
|---------|-------|------------|
| Status `401` | The key is missing, or belongs to the other environment | Use a `ja_test_` key with the test address and a `ja_live_` key with the production address |
| Status `404` | The region's code is wrong, or the method is not `POST` | Check the address against [Regions](#regions) |
| Status `429` | The key's budget for the minute is used | Wait for the next minute. See [Rate limits](../reference/errors-and-limits.md#rate-limits) |
| Status `502` after about 30 seconds | The search is too large | Make it smaller. See [Keep requests fast](#keep-requests-fast) |
| Times are an hour out | A time was sent with the wrong offset, or shown in UTC | See [Dates and times](#dates-and-times) |
| `FORBIDDEN` when registering a journey | The key is planner-only | Ask for events to be added to your integration |

## Next steps

- [Find stops](find-stops.md): get the ids of the stops to plan between.
- [Plan journeys](plan-journeys.md): plan a journey between two places.
- [Integration guide](../guides/README.md): plan a journey, register it and receive its events.
