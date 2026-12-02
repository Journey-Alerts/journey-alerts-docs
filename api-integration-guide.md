# Journey Alerts Client API: Integration Guide

## Overview

There are three endpoints, used with the same API key.

| Endpoint | What it is for |
|----------|----------------|
| **GraphQL API** | Registering journeys, reading their live status, managing them, and looking up stops |
| **Journey planner** | Planning journeys and reading departure boards. This is an [OpenTripPlanner](https://docs.opentripplanner.org/en/latest/apis/GTFS-GraphQL-API/) GraphQL endpoint |
| **Events** | Receiving your journeys' events as they happen, over a WebSocket |

The addresses are in the [README](README.md#endpoints). The examples here use the test
environment.

A typical integration:

1. Find the journey, in one of two ways:
   - **Plan it.** Query the journey planner for itineraries between two places and
     let your user choose one.
   - **Pick it from a departure board.** Show the next departures from a stop and let
     your user choose theirs, and where they get off. See
     [Registering from a departure board](#registering-from-a-departure-board).
2. Register it with `createJourney`.
3. Journey Alerts monitors the journey and messages the user on your channel.
4. Optionally, read the journey's live status, or subscribe to its events, to show the
   same information in your own product.

If you already know which services your user is travelling on, skip step 1: see
[Registering without the planner](#registering-without-the-planner).

## Authentication

Send your API key on every request to either endpoint:

```
Authorization: Bearer YOUR_API_KEY
```

- Keys beginning `ja_test_` work in the test environment only. Keys beginning
  `ja_live_` work in production only.
- A key is issued for particular **channels** (see below). It can only register
  journeys on those.
- A key can read, manage and receive events for the journeys **registered with your
  API keys**, and no others (see [Your journeys](#your-journeys)).
- Keep keys on your servers. Do not put one in a mobile app or a web page.
- A request without a valid key gets HTTP `401`.

`apiClient` tells you what a key can do:

```graphql
{
  apiClient {
    keyId
    clientId
    channels { platform channelId }
    eventsChannel
  }
}
```

## Concepts

### Platform and channel

A journey is registered on a messaging **platform** (for example `whatsapp`, `webchat`
or `facebook`) and a **channel** on it: your WhatsApp sender, your web chat, your
Facebook page. Journey Alerts sends the user their journey updates there.

Your key lists the platform and channel pairs you may register journeys on.

### Your journeys

Once a journey is registered, it can be read, managed and followed only with the API
keys of the person who registered it:

- Keys are issued to a named user. If you hold several keys, they all see the journeys
  registered with any of them. A replacement for a lost key carries on where the old
  one left off.
- Keys issued to someone else do not see your journeys, even for the same organisation
  and the same channel. To your key, their journeys do not exist, and the reverse.
- Journeys that were not registered through this API, for example by a user directly
  in your WhatsApp channel, are not visible through it.

### User

When you register a journey you identify the user by their address on the channel,
`userChannelId`:

| Platform | `userChannelId` |
|----------|-----------------|
| `whatsapp`, `twiliosms`, `rcs` | The user's phone number in international format, digits only: no `+`, spaces or leading zeros. For example `447700900123` |
| `webchat` | Your identifier for the user in your web chat |
| `facebook` | The user's page-scoped id |

Give the address exactly in that form. The same person written two ways (with and
without a `+`, say) is treated as two different users.

Journey Alerts finds or creates the user and gives them a `userId`. You will see it on
every journey you read, and you need it for `userJourneys` and `updateUserOptOut`.
`userJourneys` lists only the journeys you registered for that user.

**Consent.** Registering a journey causes Journey Alerts to send messages to that user
on the channel. Only register journeys for users who have agreed to receive them.

Registering does not itself send a message. The user's first message is the journey's
next scheduled update (see [Event Types](event-types.md#events-at-set-points-in-a-journey)),
so tell them yourself that they are signed up.

The user is messaged exactly as if they had registered the journey themselves on that
channel. As well as updates about the journey, that includes Journey Alerts' own
follow-ups: for example, after they arrive, an invitation to set up a regular journey.
Let your users know to expect these.

### Journey and legs

A journey is one or more **legs**, each a single service between two stops. Every leg
has an id of the form `{journey}|{leg}`. The part before the `|` is the same for every
leg of a journey.

Wherever an operation takes a `journeyId`, give a leg's id. Operations that change a
journey (notifications, delete) apply to all of its legs.

### Region

`GB` (Great Britain), `FR` (France: Île-de-France) or `DE` (Germany: Berlin and
Brandenburg). The region is in the planner's address, and in the journey you register.

### JSON fields

A few fields hold free-form data and have the type `AWSJSON`. In a response such a
field is a string containing JSON, which you parse. In a request you send a string
containing JSON. `customData` is the main one.

## Journey planner

```
POST https://planner.staging-client-api.journey-alerts.com/otp/{region}/gtfs/v1
```

`{region}` is `gb`, `fr` or `de`.

This is OpenTripPlanner's GTFS GraphQL API. Your request is passed to the planner for
that region as it is, and its answer is returned as it is, so **OpenTripPlanner's
documentation is the reference** for what you can ask:

- [GTFS GraphQL API](https://docs.opentripplanner.org/en/latest/apis/GTFS-GraphQL-API/)
- [Schema reference](https://docs.opentripplanner.org/api/dev-2.x/graphql-gtfs/)

Any GraphQL client or tool that lets you set the `Authorization` header works against
it, including schema introspection. The planners run OpenTripPlanner 2.8, so the newest
additions in the reference may not be available yet; introspection shows exactly what
is.

Things you will commonly use:

| Query | For |
|-------|-----|
| `planConnection` | Itineraries between two places |
| `stops(name:)`, `stop(id:)` | Finding stops |
| `stop(id:) { stoptimesWithoutPatterns }` | A departure board. See [Registering from a departure board](#registering-from-a-departure-board) |
| `trip(id:) { stoptimesForDate }` | The stops a service calls at, with times |
| `leg(id:)` | Fetching a leg again later, with its current realtime information |

Requests must be `POST` with a JSON body containing a `query` string (and optionally
`variables` and `operationName`), no larger than 64 KB.

### Planning a journey

```graphql
query ($from: String!, $to: String!, $when: OffsetDateTime!) {
  planConnection(
    origin: { location: { stopLocation: { stopLocationId: $from } } }
    destination: { location: { stopLocation: { stopLocationId: $to } } }
    dateTime: { earliestDeparture: $when }
    first: 3
    modes: { transitOnly: true }
  ) {
    edges {
      node {
        start
        end
        legs {
          id
          mode
          transitLeg
          start { scheduledTime estimated { time delay } }
          end { scheduledTime estimated { time delay } }
          from { stop { gtfsId code name } }
          to { stop { gtfsId code name } }
          trip { gtfsId }
          route { gtfsId shortName longName }
        }
      }
    }
  }
}
```

Keep these from each leg you intend to register: `id`, `mode`, `start.scheduledTime`,
both stops' `gtfsId`, `code` and `name`, `trip.gtfsId` and `route.gtfsId`.

## Stop lookup

If you hold your own stop codes, `locations` on the GraphQL API resolves them:

```graphql
query {
  locations(input: { codes: ["LDS", "MAN"], codeType: "CRS", codeOnly: "true", region: "GB" }) {
    code
    name
    gtfsId
    latitude
    longitude
    additionalCodes { codeType code }
  }
}
```

`codeType` is the kind of code you are giving: `CRS`, `TIPLOC`, `NAPTAN`, `ATCO`, or
`GTFS` for a planner stop id. `gtfsId` in the answer is the stop's id in the planner.
Codes that are not found are simply absent from the answer.

## Registering a journey

```graphql
mutation ($journey: JourneyServiceObjectInput!) {
  createJourney(
    platform: "whatsapp"
    channelId: "YOUR_CHANNEL_ID"
    userChannelId: "447700900123"
    journey: $journey
  )
}
```

`journey` holds one entry in `service` for each leg:

```json
{
  "version": "2.1",
  "region": "GB",
  "service": [
    {
      "mode": "RAIL",
      "originCode": "COV",
      "originName": "Coventry",
      "originCodeType": "CRS",
      "destinationCode": "BHM",
      "destinationName": "Birmingham New Street",
      "destinationCodeType": "CRS",
      "isdeparture": true,
      "isoutbound": true,
      "schedule": [
        {
          "time": "2026-12-02T09:06:00+00:00",
          "originCode": "COV",
          "originCodeType": "CRS",
          "destinationCode": "BHM",
          "destinationCodeType": "CRS",
          "customData": "{\"legId\":\"<leg id from the planner>\",\"tripId\":\"rail:W33938_P_2026-05-18_2026-12-11\",\"routeId\":\"rail:451961\",\"legReference\":\"rail:W33938_P_2026-05-18_2026-12-11\"}"
        }
      ]
    }
  ]
}
```

Filling it in from a planner leg:

| Field | From the planner leg |
|-------|----------------------|
| `mode` | `mode` |
| `originName`, `destinationName` | `from.stop.name`, `to.stop.name` |
| `originCode`, `destinationCode` and their code types | See the table below |
| `schedule[0].time` | `start.scheduledTime` |
| `schedule[0].customData.legId` | `id` |
| `schedule[0].customData.tripId` | `trip.gtfsId` |
| `schedule[0].customData.routeId` | `route.gtfsId` |
| `schedule[0].customData.legReference` | `trip.gtfsId` again |

Which stop code to use:

| Leg | Code | Code type |
|-----|------|-----------|
| Rail in Great Britain | The station code, `stop.code` (for example `COV`) | `CRS` |
| Anything else | The stop's id, `stop.gtfsId` | `GTFS` |

Use the same code type for both ends of a leg, and repeat the codes in the `schedule`
entry.

Notes:

- `customData` values must all be strings. `legId` ties the leg to the planner's
  service, which is what lets Journey Alerts follow it in realtime. If you have no
  `legId`, give `tripId`.
- `legReference` is the service's id, the same value as `tripId`. It is returned on
  the leg's status. Journey Alerts' own channels set it, so set it too.
- You may add your own string values to `customData`, on the journey or on a leg's
  `schedule` entry. They are stored with the journey and returned with it and with its
  events. Use this for your own references, such as a booking id.
- The journey's `customData` also gets `apiKeyId` and `apiOwnerId`, which record the
  key that registered it and whose it is. Those two names are reserved: values you
  give under them are replaced.
- Leave walking and other non-public-transport legs out.

The result is the id of each leg created, in order:

```json
{ "data": { "createJourney": ["11111111-…-555555555555|66666666-…-000000000000"] } }
```

An empty list means nothing was created.

### Registering from a departure board

Instead of planning between two places, you can show the next departures from a stop
and let the user pick the one they are catching. This suits a sign at a station or
stop, or a "which train are you on?" screen. It takes two planner queries.

**1. The departure board.** The next departures from a stop:

```graphql
query ($stop: String!, $n: Int!) {
  stop(id: $stop) {
    gtfsId
    name
    code
    stoptimesWithoutPatterns(numberOfDepartures: $n, omitNonPickups: true) {
      serviceDay
      scheduledDeparture
      realtimeDeparture
      departureDelay
      realtime
      headsign
      trip {
        gtfsId
        route { gtfsId mode shortName longName }
      }
    }
  }
}
```

```json
{ "stop": "rail:COVNTRY", "n": 10 }
```

- `stop` is the stop's id in the planner (`gtfsId`). Find it with `locations` or the
  planner's `stops(name:)`.
- Times are seconds after `serviceDay`, which is the start of the service's day in
  seconds since 1 January 1970 UTC. So the scheduled departure is
  `serviceDay + scheduledDeparture`, and the expected one `serviceDay + realtimeDeparture`.
- `departureDelay` is in seconds. `realtime` says whether the service has live
  information.
- The list is ordered by expected departure, so a late-running service can appear
  after one scheduled later.

**2. Where the service calls.** For the departure the user picks, its stops:

```graphql
query ($trip: String!, $date: String!) {
  trip(id: $trip) {
    gtfsId
    route { gtfsId mode }
    stoptimesForDate(serviceDate: $date) {
      stopPosition
      scheduledArrival
      scheduledDeparture
      realtimeArrival
      realtimeDeparture
      stop { gtfsId code name }
    }
  }
}
```

```json
{ "trip": "rail:C01352_P_2026-05-18_2026-12-11", "date": "20261202" }
```

- `date` is the day of `serviceDay`, as `YYYYMMDD` in the region's local time.
- The stops are in calling order. Those after the user's stop are where they can get
  off. Offer them the choice, or use the last one.
- Times are again seconds after `serviceDay`.

**3. Register it.** One `service` entry, built as for a planned leg, with these
differences:

| Field | Value |
|-------|-------|
| `mode` | `route.mode` |
| `originCode`, `originName` | The stop the user is boarding at |
| `destinationCode`, `destinationName` | The stop they chose to get off at |
| `schedule[0].time` | The scheduled departure from the boarding stop: `serviceDay + scheduledDeparture`, as a date and time with offset |
| `schedule[0].customData` | `tripId` and `legReference`, both `trip.gtfsId`, and `routeId`, `route.gtfsId`. There is no `legId` on this path |

Stop codes and code types follow the [same rule](#registering-a-journey) as for a
planned leg.

```json
{
  "version": "2.1",
  "region": "GB",
  "service": [
    {
      "mode": "RAIL",
      "originCode": "COV",
      "originName": "Coventry",
      "originCodeType": "CRS",
      "destinationCode": "BHI",
      "destinationName": "Birmingham International",
      "destinationCodeType": "CRS",
      "isdeparture": true,
      "isoutbound": true,
      "schedule": [
        {
          "time": "2026-12-02T20:06:00+00:00",
          "originCode": "COV",
          "originCodeType": "CRS",
          "destinationCode": "BHI",
          "destinationCodeType": "CRS",
          "customData": "{\"tripId\":\"rail:C01352_P_2026-05-18_2026-12-11\",\"routeId\":\"rail:445129\",\"legReference\":\"rail:C01352_P_2026-05-18_2026-12-11\"}"
        }
      ]
    }
  ]
}
```

Journey Alerts works out the arrival time at the stop the user gets off at from the
service itself. A worked example is in
[Example Journey Flow](example-journey-flow.md#from-a-departure-board).

### Registering without the planner

If you already know the services (for example, your user has booked a ticket), you can
build the same request from your own data. Give the stops' codes and the scheduled
departure time of each leg. To have each leg matched to a specific service, find it in
the planner first and include its `legId` or `tripId`, as above.

### Regular journeys

> **Not available yet.** `createRegularJourney` currently answers with the error
> `NOT_AVAILABLE`. What follows describes how it will work.

A regular journey is one the user makes on chosen days of the week, at the same time.
Journey Alerts checks it ahead of each occasion.

```graphql
mutation ($journey: RegularJourneyRequestInput!) {
  createRegularJourney(
    platform: "whatsapp"
    channelId: "YOUR_CHANNEL_ID"
    userChannelId: "447700900123"
    journey: $journey
  )
}
```

```json
{
  "origin": { "name": "Coventry", "stopCode": "COV", "stopCodeType": "CRS" },
  "destination": { "name": "Birmingham New Street", "stopCode": "BHM", "stopCodeType": "CRS" },
  "region": "GB",
  "regularity": [true, true, true, true, true, false, false],
  "startTime": 1764662700,
  "isReturn": false,
  "legs": [
    {
      "name": "Coventry",
      "destinationName": "Birmingham New Street",
      "stopCodeOrigin": "COV",
      "stopCodeType": "CRS",
      "stopCodeDestination": "BHM",
      "stopCodeTypeDestination": "CRS",
      "legIndex": 0,
      "isOutbound": true,
      "travelMode": "RAIL",
      "startTime": 1764662700
    }
  ],
  "outboundJourney": { "departAtTime": true, "time": "08:05", "date": 1764662700 }
}
```

- `regularity` is seven flags, Monday first.
- `startTime` and `date` are the next departure, in seconds since 1 January 1970 UTC.
  `time` is the same moment as `HH:mm` in the region's local time.

## Reading journeys

A journey leg, by id:

```graphql
query {
  journey(journeyId: "11111111-…|66666666-…") {
    userId
    journeyId
    platform
    channelId
    active
    notification
    muteUntil
    region
    travelMode
    origin { name stopCode stopCodeType }
    destination { name stopCode stopCodeType }
    schedule { time scheduledDepartureDateTime }
    regularity
    customData
  }
}
```

A user's active journeys:

```graphql
query {
  userJourneys(userId: "aaaaaaaa-…") {
    journeyId
    legIndex
    origin { name }
    destination { name }
    schedule { scheduledDepartureDateTime }
  }
}
```

Pass `journeyId` (the part before the `|` is enough) to get the legs of one journey.

### Live status

```graphql
query {
  journeyStatus(journeyId: "11111111-…|66666666-…") {
    journeyId
    tripId
    legReference
    originDepartureTime
    originEstimatedDepartureTime
    originDepartureVariation
    originCancelled
    destinationArrivalTime
    destinationEstimatedArrivalTime
    destinationArrivalVariation
    destinationCancelled
    liveLegData { additionalData { origin destination trip } }
  }
}
```

This returns the live status of every leg of the journey: scheduled and expected times,
delay in minutes, cancellations, and details such as platforms. See
[Data Models](data-models.md#journeystatus).

## Managing journeys

| To | Use |
|----|-----|
| Stop notifications for a journey | `updateJourneyNotification(journeyId: …, notification: false)` |
| Pause a regular journey's notifications until a time | `updateJourneyNotification(journeyId: …, notification: false, muteUntil: 1765267200)` |
| Resume notifications | `updateJourneyNotification(journeyId: …, notification: true)` |
| Change a regular journey's days and time | `updateRegularJourney(journeyId: …, regularity: […], startTime: …)` |
| Stop monitoring a journey | `deleteJourney(journeyId: …)` |
| Opt a user out of notifications for all their active journeys, or back in | `updateUserOptOut(userId: …, optOut: true)` |

`muteUntil` and `startTime` are seconds since 1 January 1970 UTC.

`updateUserOptOut` affects every active journey the user has. It is refused, as
`NOT_FOUND`, unless all of them were registered with your API keys.

## Events

Your journeys' events are published on your **events channel**, which `apiClient`
gives you as `eventsChannel`. Connect to the events endpoint with your key and
subscribe to:

| Channel | You receive |
|---------|-------------|
| `{eventsChannel}/*` | The events of every journey registered with your API keys |
| `{eventsChannel}/{journey}` | One journey's events. `{journey}` is the part of a leg's id before the `\|` |

Each event is a JSON object:

```json
{
  "id": "f1c2…",
  "source": "com.journey-alerts.nowandnext.realtime",
  "detail-type": "legdepart_realtime",
  "time": "2026-12-02T08:41:07Z",
  "detail": { "journeyId": "11111111-…|66666666-…", "originDepartureVariation": 12, "…": "…" }
}
```

How to connect, and what each event means, is in [Event Types](event-types.md).

## Errors

GraphQL API errors are returned in `errors`, with a code in `errorType`:

```json
{
  "data": { "journey": null },
  "errors": [
    { "path": ["journey"], "errorType": "RATE_LIMITED", "message": "Rate limit exceeded. Please slow down and try again shortly." }
  ]
}
```

| `errorType` | Meaning |
|-------------|---------|
| `BAD_REQUEST` | An argument is missing or not valid |
| `FORBIDDEN` | Your key may not register journeys on that platform and channel |
| `NOT_FOUND` | No such journey or user among those registered with your API keys |
| `NOT_AVAILABLE` | The operation is not switched on yet (regular journeys) |
| `RATE_LIMITED` | Too many requests. Wait and try again |
| `UPSTREAM_UNAVAILABLE` | Temporarily unavailable. Try again |
| `INTERNAL` | Something went wrong on our side |

A missing or invalid key is HTTP `401` with `UnauthorizedException`. The events
endpoint refuses a connection or a subscription with `UnauthorizedException` too.

The journey planner returns the planner's own answers, including its own GraphQL
errors. Requests the endpoint itself refuses are JSON in the same shape, with the code
in `extensions.code`, and one of these statuses: `400` (not a GraphQL request), `401`
(key), `404` (no planner for that region), `413` (request too large), `429` (rate
limit), `502` (the planner did not answer, or its answer was too large to return).

## Rate limits

Each key has a budget per minute, 120 units unless agreed otherwise:

| Request | Units |
|---------|-------|
| A journey planner query | 5 |
| `createJourney`, `createRegularJourney` | 3 |
| Anything else | 1 |

## Good practice

- Register a journey soon after planning it. A planner leg id stops being valid when
  timetables are updated.
- Delivery of events is at least once. Use the event's `id` to discard duplicates.
- Reconnect a dropped events connection and subscribe again. A connection lasts at
  most 24 hours. Treat one that has stopped sending keep-alives as dropped (see
  [Event Types](event-types.md#connecting)).
- Ask the planner only for the fields and the number of itineraries you need.

## Changelog

| Date | Changes |
|------|---------|
| December 2026 | Beta. Test environment available. |
