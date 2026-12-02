# Step 4: Registering a journey

Registering a journey tells Journey Alerts to monitor it and to keep the user informed. This page covers one-off journeys first, then regular journeys.

All the operations on this page are on the **GraphQL API**:

```
POST https://staging-client-api.journey-alerts.com/graphql
```

## Registering a one-off journey

Use the `createJourney` mutation. It takes four arguments:

| Argument | What to give | Example |
|----------|--------------|---------|
| `platform` | The messaging platform to reach the user on. One of the platforms your key was given | `whatsapp` |
| `channelId` | Your channel on that platform. One of the channel ids your key was given | `YOUR_CHANNEL_ID` |
| `userChannelId` | The user's address on the channel. See [User](02-key-concepts.md#user) | `447700900123` |
| `journey` | The journey: its region and its legs | See below |

```graphql
mutation ($platform: String!, $channelId: String!, $userChannelId: String!, $journey: JourneyServiceObjectInput!) {
  createJourney(platform: $platform, channelId: $channelId, userChannelId: $userChannelId, journey: $journey)
}
```

### How a leg becomes a `service` entry

`journey.service` is a list with one entry for each leg, in travelling order. This is how the leg chosen in [step 3, option A](03-finding-a-journey.md#option-a-plan-a-journey) maps onto an entry:

```mermaid
flowchart LR
    subgraph L [A leg from the planner]
        m[mode]
        f[from.stop.gtfsId<br/>from.stop.name]
        t[to.stop.gtfsId<br/>to.stop.name]
        st[start.scheduledTime]
        id[id]
        tr[trip.gtfsId]
        ro[route.gtfsId]
    end
    subgraph S [An entry in journey.service]
        m2[mode]
        o[originCode, originName<br/>originCodeType: GTFS]
        d[destinationCode, destinationName<br/>destinationCodeType: GTFS]
        ti[schedule.time]
        c[schedule.customData<br/>legId, tripId, legReference, routeId]
    end
    m --> m2
    f --> o
    t --> d
    st --> ti
    id --> c
    tr --> c
    ro --> c
```

| Field of the entry | Value |
|--------------------|-------|
| `mode` | The leg's `mode` |
| `originCode`, `originName` | `from.stop.gtfsId`, `from.stop.name` |
| `originCodeType` | `GTFS` |
| `destinationCode`, `destinationName` | `to.stop.gtfsId`, `to.stop.name` |
| `destinationCodeType` | `GTFS` |
| `isdeparture` | `true` |
| `isoutbound` | `true` |
| `schedule` | A list with one entry, described next |

The one entry in `schedule`:

| Field | Value |
|-------|-------|
| `time` | The leg's `start.scheduledTime` |
| `originCode`, `originCodeType` | The same as on the `service` entry |
| `destinationCode`, `destinationCodeType` | The same as on the `service` entry |
| `customData` | A JSON string holding the ids that tie the leg to its service. See the next table |

The values in `schedule.customData`. All values are strings.

| Name | Value | Needed? |
|------|-------|---------|
| `legId` | The leg's `id` | Give it when you have one. It ties the journey to the exact service |
| `tripId` | `trip.gtfsId` | Always give it when you know the service |
| `legReference` | `trip.gtfsId` again | Always give it when you know the service |
| `routeId` | `route.gtfsId` | Always give it when you know the service |

Around the `service` list, the `journey` itself has:

| Field | Value |
|-------|-------|
| `version` | `"2.1"` |
| `region` | The region's code in upper case, for example `"GB"` |
| `customData` | Optional. A JSON string of your own values to keep with the journey, for example a booking reference. See [Your own data](#your-own-data) |

### The complete request

Variables for registering the 09:06 from Coventry to Birmingham New Street, for a WhatsApp user:

```json
{
  "platform": "whatsapp",
  "channelId": "YOUR_CHANNEL_ID",
  "userChannelId": "447700900123",
  "journey": {
    "version": "2.1",
    "region": "GB",
    "customData": "{\"bookingRef\":\"ABC123\"}",
    "service": [
      {
        "mode": "RAIL",
        "originCode": "rail:COVNTRY",
        "originName": "Coventry",
        "originCodeType": "GTFS",
        "destinationCode": "rail:BHAMNWS",
        "destinationName": "Birmingham New Street",
        "destinationCodeType": "GTFS",
        "isdeparture": true,
        "isoutbound": true,
        "schedule": [
          {
            "time": "2026-12-03T09:06:00Z",
            "originCode": "rail:COVNTRY",
            "originCodeType": "GTFS",
            "destinationCode": "rail:BHAMNWS",
            "destinationCodeType": "GTFS",
            "customData": "{\"legId\":\"rO0ABXdxABhTQ0hFRFVMRURfVFJBTlNJVF9MRUdfVjMAI3JhaWw6VzMzOTQ1X1BfMjAyNi0wNS0xOF8yMDI2LTEyLTExAAoyMDI2LTEyLTAzAAAAAQAAAAMADHJhaWw6Q09WTlRSWQAMcmFpbDpCSEFNTldTAAA=\",\"tripId\":\"rail:W33945_P_2026-05-18_2026-12-11\",\"routeId\":\"rail:452230\",\"legReference\":\"rail:W33945_P_2026-05-18_2026-12-11\"}"
          }
        ]
      }
    ]
  }
}
```

As a `curl` command, with the variables in a file called `variables.json`:

```bash
curl https://staging-client-api.journey-alerts.com/graphql \
  --header "Authorization: Bearer YOUR_API_KEY" \
  --header "Content-Type: application/json" \
  --data "{\"query\": \"mutation (\$platform: String!, \$channelId: String!, \$userChannelId: String!, \$journey: JourneyServiceObjectInput!) { createJourney(platform: \$platform, channelId: \$channelId, userChannelId: \$userChannelId, journey: \$journey) }\", \"variables\": $(cat variables.json)}"
```

### The response

```json
{
  "data": {
    "createJourney": [
      "11111111-2222-4333-8444-555555555555|66666666-7777-4888-8999-000000000000"
    ]
  }
}
```

The result is a list with the id of each leg that was created, in order. **Keep these ids.** You need one of them for every later operation on the journey.

An empty list means that nothing was created.

From this moment, in production, Journey Alerts monitors the journey and messages the user on the channel. Nothing more is needed from you.

### A journey with a change

Give one `service` entry for each leg, in travelling order. This registers the 09:27 from Coventry to Birmingham New Street, then the 09:52 from there to Shrewsbury:

```json
{
  "platform": "whatsapp",
  "channelId": "YOUR_CHANNEL_ID",
  "userChannelId": "447700900123",
  "journey": {
    "version": "2.1",
    "region": "GB",
    "service": [
      {
        "mode": "RAIL",
        "originCode": "rail:COVNTRY",
        "originName": "Coventry",
        "originCodeType": "GTFS",
        "destinationCode": "rail:BHAMNWS",
        "destinationName": "Birmingham New Street",
        "destinationCodeType": "GTFS",
        "isdeparture": true,
        "isoutbound": true,
        "schedule": [
          {
            "time": "2026-12-03T09:27:00Z",
            "originCode": "rail:COVNTRY",
            "originCodeType": "GTFS",
            "destinationCode": "rail:BHAMNWS",
            "destinationCodeType": "GTFS",
            "customData": "{\"legId\":\"rO0ABXdxABhTQ0hFRFVMRURfVFJBTlNJVF9MRUdfVjMAI3JhaWw6VzM0MjYwX1BfMjAyNi0wNS0xOF8yMDI2LTEyLTExAAoyMDI2LTEyLTAzAAAABAAAAAYADHJhaWw6Q09WTlRSWQAMcmFpbDpCSEFNTldTAAA=\",\"tripId\":\"rail:W34260_P_2026-05-18_2026-12-11\",\"routeId\":\"rail:452518\",\"legReference\":\"rail:W34260_P_2026-05-18_2026-12-11\"}"
          }
        ]
      },
      {
        "mode": "RAIL",
        "originCode": "rail:BHAMNWS",
        "originName": "Birmingham New Street",
        "originCodeType": "GTFS",
        "destinationCode": "rail:SHRWBY",
        "destinationName": "Shrewsbury",
        "destinationCodeType": "GTFS",
        "isdeparture": true,
        "isoutbound": true,
        "schedule": [
          {
            "time": "2026-12-03T09:52:00Z",
            "originCode": "rail:BHAMNWS",
            "originCodeType": "GTFS",
            "destinationCode": "rail:SHRWBY",
            "destinationCodeType": "GTFS",
            "customData": "{\"legId\":\"rO0ABXdwABhTQ0hFRFVMRURfVFJBTlNJVF9MRUdfVjMAI3JhaWw6QzE2OTkwX1BfMjAyNi0wNS0xOF8yMDI2LTEyLTExAAoyMDI2LTEyLTAzAAAAAAAAAAYADHJhaWw6QkhBTU5XUwALcmFpbDpTSFJXQlkAAA==\",\"tripId\":\"rail:C16990_P_2026-05-18_2026-12-11\",\"routeId\":\"rail:136944\",\"legReference\":\"rail:C16990_P_2026-05-18_2026-12-11\"}"
          }
        ]
      }
    ]
  }
}
```

The response has one id for each leg. They share the part before the `|`:

```json
{
  "data": {
    "createJourney": [
      "33333333-4444-4555-8666-777777777777|88888888-9999-4aaa-8bbb-222222222222",
      "33333333-4444-4555-8666-777777777777|99999999-aaaa-4bbb-8ccc-333333333333"
    ]
  }
}
```

Leave walking legs out. Only legs on public transport are registered.

### Registering from a departure board

When the journey came from a departure board ([step 3, option B](03-finding-a-journey.md#option-b-read-a-departure-board)), the entry is built the same way, with these differences:

| Field | Value |
|-------|-------|
| `mode` | The route's `mode` |
| `originCode`, `originName` | The stop the user is boarding at |
| `destinationCode`, `destinationName` | The stop the user chose to get off at |
| `schedule[0].time` | The scheduled departure from the boarding stop: `serviceDay + scheduledDeparture`, written as a date and time with an offset |
| `schedule[0].customData` | `tripId`, `legReference` and `routeId`. There is no `legId` on this path |

Variables for a user boarding the same 09:06 at Coventry and getting off at Birmingham International:

```json
{
  "platform": "whatsapp",
  "channelId": "YOUR_CHANNEL_ID",
  "userChannelId": "447700900123",
  "journey": {
    "version": "2.1",
    "region": "GB",
    "service": [
      {
        "mode": "RAIL",
        "originCode": "rail:COVNTRY",
        "originName": "Coventry",
        "originCodeType": "GTFS",
        "destinationCode": "rail:BHAMINT",
        "destinationName": "Birmingham International",
        "destinationCodeType": "GTFS",
        "isdeparture": true,
        "isoutbound": true,
        "schedule": [
          {
            "time": "2026-12-03T09:06:00+00:00",
            "originCode": "rail:COVNTRY",
            "originCodeType": "GTFS",
            "destinationCode": "rail:BHAMINT",
            "destinationCodeType": "GTFS",
            "customData": "{\"tripId\":\"rail:W33945_P_2026-05-18_2026-12-11\",\"routeId\":\"rail:452230\",\"legReference\":\"rail:W33945_P_2026-05-18_2026-12-11\"}"
          }
        ]
      }
    ]
  }
}
```

```json
{
  "data": {
    "createJourney": [
      "22222222-3333-4444-8555-666666666666|77777777-8888-4999-8aaa-111111111111"
    ]
  }
}
```

Journey Alerts works out the arrival time at the stop the user gets off at from the service itself. Reading the status afterwards ([step 5](05-following-a-journey.md#reading-live-status)) shows it:

```json
{
  "data": {
    "journeyStatus": [
      {
        "journeyId": "22222222-3333-4444-8555-666666666666|77777777-8888-4999-8aaa-111111111111",
        "tripId": "GB|rail:W33945_P_2026-05-18_2026-12-11",
        "legReference": "GB|rail:W33945_P_2026-05-18_2026-12-11",
        "originKey": "GB|GTFS|RAIL:COVNTRY",
        "destinationKey": "GB|GTFS|RAIL:BHAMINT",
        "originDepartureTime": "2026-12-03T09:06:00+00:00",
        "destinationArrivalTime": "2026-12-03T09:14:00+00:00",
        "originDepartureVariation": 0.0,
        "destinationArrivalVariation": 0.0
      }
    ]
  }
}
```

### Registering a journey you already know

When the journey came from your own system ([step 3, option C](03-finding-a-journey.md#option-c-you-already-know-the-service)), build the entry in the same way and leave `schedule[0].customData` out. `time` must be the service's exact scheduled departure.

### Using other stop codes

Stops can be given by another kind of code instead of a planner id, where the region has one. Set the code and its code type together, on both the `service` entry and its `schedule` entry, and use the same code type for both ends of a leg.

For rail in Great Britain, stations can be given by their three-letter station code with the code type `CRS`. The planner returns it as `stop.code`:

```json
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
      "time": "2026-12-03T09:06:00Z",
      "originCode": "COV",
      "originCodeType": "CRS",
      "destinationCode": "BHM",
      "destinationCodeType": "CRS",
      "customData": "{\"legId\":\"rO0ABXdxABhTQ0hFRFVMRURfVFJBTlNJVF9MRUdfVjMAI3JhaWw6VzMzOTQ1X1BfMjAyNi0wNS0xOF8yMDI2LTEyLTExAAoyMDI2LTEyLTAzAAAAAQAAAAMADHJhaWw6Q09WTlRSWQAMcmFpbDpCSEFNTldTAAA=\",\"tripId\":\"rail:W33945_P_2026-05-18_2026-12-11\",\"routeId\":\"rail:452230\",\"legReference\":\"rail:W33945_P_2026-05-18_2026-12-11\"}"
    }
  ]
}
```

A journey registered either way is followed in the same way.

### Your own data

`customData` can carry values of your own. They are stored with the journey and returned whenever you read it, on its status, and in its events. Use it for your own references, such as a booking id.

- Put values that apply to the whole journey in `journey.customData`. They are copied to every leg.
- Put values that apply to one leg in that leg's `schedule[0].customData`, alongside the ids.
- Every value must be a string. Convert numbers and other values to strings first.
- Two names are reserved: `apiKeyId` and `apiOwnerId`. They are added to every journey to record the key that registered it. If you send values under those names they are replaced.

## Registering a regular journey

A regular journey is one the user makes on chosen days of the week at the same time, such as a commute. Journey Alerts checks it ahead of each day they travel and tells the user how their journey is looking.

Use the `createRegularJourney` mutation. Its first three arguments are the same as for `createJourney`.

```graphql
mutation ($platform: String!, $channelId: String!, $userChannelId: String!, $journey: RegularJourneyRequestInput!) {
  createRegularJourney(platform: $platform, channelId: $channelId, userChannelId: $userChannelId, journey: $journey)
}
```

A regular journey is not tied to particular services. It is described by where it goes, on which days, and at what time.

| Field of `journey` | Value |
|--------------------|-------|
| `origin`, `destination` | Where the whole journey starts and ends. Each has a `name`, a `stopCode` and a `stopCodeType` |
| `region` | The region's code in upper case |
| `regularity` | Seven `true` or `false` values, one for each day of the week, **Monday first** |
| `startTime` | The next time the journey will be made, in seconds since 1 January 1970 UTC |
| `isReturn` | `false`, unless the legs include a return journey |
| `legs` | One entry for each leg. See the next table |
| `outboundJourney` | The time of day again, in three parts: `departAtTime` (`true`), `time` (hours and minutes in the region's local time) and `date` (the same value as `startTime`) |

Each entry in `legs`:

| Field | Value |
|-------|-------|
| `name`, `destinationName` | The names of the stops where the leg starts and ends |
| `stopCodeOrigin`, `stopCodeType` | The stop where the leg starts, and its code type |
| `stopCodeDestination`, `stopCodeTypeDestination` | The stop where the leg ends, and its code type |
| `legIndex` | The leg's position, starting from `0` |
| `isOutbound` | `true` for a leg of the outward journey |
| `travelMode` | The kind of transport, for example `RAIL` |
| `startTime` | The next time this leg will depart, in seconds since 1 January 1970 UTC |

### The complete request

Variables for a user who travels from Coventry to Birmingham New Street at 08:05 on weekdays, starting on Monday 7 December 2026:

```json
{
  "platform": "whatsapp",
  "channelId": "YOUR_CHANNEL_ID",
  "userChannelId": "447700900123",
  "journey": {
    "origin": {
      "name": "Coventry",
      "stopCode": "rail:COVNTRY",
      "stopCodeType": "GTFS"
    },
    "destination": {
      "name": "Birmingham New Street",
      "stopCode": "rail:BHAMNWS",
      "stopCodeType": "GTFS"
    },
    "region": "GB",
    "regularity": [
      true,
      true,
      true,
      true,
      true,
      false,
      false
    ],
    "startTime": 1796630700,
    "isReturn": false,
    "legs": [
      {
        "name": "Coventry",
        "destinationName": "Birmingham New Street",
        "stopCodeOrigin": "rail:COVNTRY",
        "stopCodeType": "GTFS",
        "stopCodeDestination": "rail:BHAMNWS",
        "stopCodeTypeDestination": "GTFS",
        "legIndex": 0,
        "isOutbound": true,
        "travelMode": "RAIL",
        "startTime": 1796630700
      }
    ],
    "outboundJourney": {
      "departAtTime": true,
      "time": "08:05",
      "date": 1796630700
    }
  }
}
```

### The response

```json
{
  "data": {
    "createRegularJourney": [
      "44444444-5555-4666-8777-888888888888|aaaaaaaa-1111-4222-8333-444444444444"
    ]
  }
}
```

As with a one-off journey, the result is the id of each leg. Keep them.

### What the user gets

```mermaid
flowchart LR
    R[Registered:<br/>weekdays at 08:05] --> C{Is today one of<br/>the chosen days?}
    C -- yes --> H[Ahead of 08:05:<br/>check the journey and<br/>message the user]
    H --> X{Has something<br/>changed since?}
    X -- yes --> M[Message the user again]
    C -- no --> W[Nothing today]
```

Each check and each change also produces an event. See [Events for regular journeys](../reference/events-api.md#events-for-regular-journeys).

## Checking what you registered

Read the journey back with any of its leg ids:

```graphql
query ($id: ID!) {
  journey(journeyId: $id) {
    userId
    journeyId
    platform
    channelId
    active
    optedOut
    notification
    muteUntil
    region
    travelMode
    legIndex
    isFinalLeg
    origin { name stopCode stopCodeType }
    destination { name stopCode stopCodeType }
    schedule { scheduledDepartureDateTime time }
    customData
  }
}
```

```json
{ "id": "11111111-2222-4333-8444-555555555555|66666666-7777-4888-8999-000000000000" }
```

```json
{
  "data": {
    "journey": {
      "userId": "aaaaaaaa-bbbb-4ccc-8ddd-eeeeeeeeeeee",
      "journeyId": "11111111-2222-4333-8444-555555555555|66666666-7777-4888-8999-000000000000",
      "platform": "whatsapp",
      "channelId": "YOUR_CHANNEL_ID",
      "active": true,
      "optedOut": false,
      "notification": true,
      "muteUntil": null,
      "region": "GB",
      "travelMode": "RAIL",
      "legIndex": 0,
      "isFinalLeg": true,
      "origin": {
        "name": "Coventry",
        "stopCode": "rail:COVNTRY",
        "stopCodeType": "GTFS"
      },
      "destination": {
        "name": "Birmingham New Street",
        "stopCode": "rail:BHAMNWS",
        "stopCodeType": "GTFS"
      },
      "schedule": {
        "scheduledDepartureDateTime": "2026-12-03T09:06:00+00:00",
        "time": "09:06"
      },
      "customData": "{\"apiKeyId\":\"AbCdEfGhIjKl\",\"apiOwnerId\":\"0b0f8a52-6c1e-4f43-9a55-3d6f0c1f7a01\",\"bookingRef\":\"ABC123\",\"legId\":\"rO0ABXdxABhTQ0hFRFVMRURfVFJBTlNJVF9MRUdfVjMAI3JhaWw6VzMzOTQ1X1BfMjAyNi0wNS0xOF8yMDI2LTEyLTExAAoyMDI2LTEyLTAzAAAAAQAAAAMADHJhaWw6Q09WTlRSWQAMcmFpbDpCSEFNTldTAAA=\",\"legReference\":\"rail:W33945_P_2026-05-18_2026-12-11\",\"routeId\":\"rail:452230\",\"tripId\":\"rail:W33945_P_2026-05-18_2026-12-11\"}"
    }
  }
}
```

Note `userId`: it is the id Journey Alerts has given this user. `customData` is a string containing JSON, holding the ids you sent, your own values, and the two reserved names.

## If it goes wrong

| What you see | What it means | What to do |
|--------------|---------------|------------|
| `errorType: "FORBIDDEN"` | Your key has not been given that `platform` and `channelId` | Use a pair that `apiClient` lists. They must match exactly |
| `errorType: "BAD_REQUEST"` | Part of the request is not valid. The `message` says which | A common cause is a `customData` value that is not a string |
| An empty list | Nothing was registered | Check the request, in particular `userChannelId` and the stops. If it looks right, contact support |
| `errorType: "RATE_LIMITED"` | You have used this minute's budget | Wait for the next minute |
| `errorType: "UPSTREAM_UNAVAILABLE"` | Journey Alerts could not complete the request just now | Try again |

A refused request looks like this:

```json
{
  "data": null,
  "errors": [
    {
      "path": [
        "createJourney"
      ],
      "data": null,
      "errorType": "FORBIDDEN",
      "errorInfo": null,
      "locations": [
        {
          "line": 1,
          "column": 117,
          "sourceName": null
        }
      ],
      "message": "This API key may not use that platform and channel."
    }
  ]
}
```

All the error codes are in [Errors and limits](../reference/errors-and-limits.md).

Next: [Following a journey](05-following-a-journey.md)
