# Step 4: Register a journey

Registering a journey tells Journey Alerts to monitor it. From then on, Journey Alerts produces events about the journey, each carrying its live status, and, if you use Journey Alerts' messaging, messages the user. This page explains how to register one-off journeys and regular journeys, and how to check what you registered.

**On this page**

- [Before you begin](#before-you-begin)
- [Register a one-off journey](#register-a-one-off-journey)
  - [Build a `service` entry from a leg](#build-a-service-entry-from-a-leg)
  - [The complete request](#the-complete-request)
  - [The response](#the-response)
  - [Register a multi-leg journey](#register-a-multi-leg-journey)
  - [Register a return journey](#register-a-return-journey)
  - [Register from a departure board](#register-from-a-departure-board)
  - [Register a journey you already know](#register-a-journey-you-already-know)
  - [Check that the right service is followed](#check-that-the-right-service-is-followed)
  - [A journey registered well ahead](#a-journey-registered-well-ahead)
  - [Avoid registering a journey twice](#avoid-registering-a-journey-twice)
  - [Use other stop codes](#use-other-stop-codes)
  - [Your own data](#your-own-data)
- [Register a regular journey](#register-a-regular-journey)
  - [The complete request for a regular journey](#the-complete-request-for-a-regular-journey)
  - [The response for a regular journey](#the-response-for-a-regular-journey)
  - [Your own data on a regular journey](#your-own-data-on-a-regular-journey)
  - [Events produced by a regular journey](#events-produced-by-a-regular-journey)
- [Check what you registered](#check-what-you-registered)
  - [Read every leg of a multi-leg journey](#read-every-leg-of-a-multi-leg-journey)
- [Troubleshooting](#troubleshooting)
- [Next steps](#next-steps)

> [!NOTE]
> The examples on this page were recorded on 3 December 2026 and follow the 09:06 from Coventry to Birmingham New Street. Identifiers such as leg ids and `tripId` change with the timetable, so plan again for a departure that is still ahead before you send any of these requests. See [About the examples](README.md#about-the-examples).

## Before you begin

- Find the journey to register, with the journey planner API or from your own system, as described in [Step 3](03-finding-a-journey.md).
- Know which platform and channel pairs your API key was given ([Platform and channel](02-key-concepts.md#platform-and-channel)).
- Send every operation on this page to the **GraphQL API**:

  ```text
  POST https://staging-client-api.journey-alerts.com/graphql
  ```

## Register a one-off journey

Use the `createJourney` mutation. It takes four arguments:

| Argument | Value | Example |
|----------|-------|---------|
| `platform` | The platform to register the journey on. With `channelId`, it must be one of the pairs your integration has. See [Platform and channel](02-key-concepts.md#platform-and-channel) | `whatsapp` |
| `channelId` | The channel on that platform | `YOUR_CHANNEL_ID` |
| `userChannelId` | The user's address on the channel. See [User](02-key-concepts.md#user) | `447700900123` |
| `journey` | The journey: its region and its legs | See below |

The examples on this page register on a messaging channel. For an events-only integration, send the same requests with these three values instead:

| Argument | Events-only value | Example |
|----------|-------------------|---------|
| `platform` | `crm` | `crm` |
| `channelId` | The channel id that `apiClient` lists with `crm` | `YOUR_CHANNEL_ID` |
| `userChannelId` | Your own identifier for the user | `customer-0042` |

Everything else on this page is the same for both kinds of integration.

```graphql
mutation ($platform: String!, $channelId: String!, $userChannelId: String!, $journey: JourneyServiceObjectInput!) {
  createJourney(platform: $platform, channelId: $channelId, userChannelId: $userChannelId, journey: $journey)
}
```

### Build a `service` entry from a leg

`journey.service` is a list with one entry for each leg, in travelling order. **Build every entry from one leg of the journey planner's answer in [Step 3](03-finding-a-journey.md).** You do not need to look anything up elsewhere.

The tables below show where each value comes from. They use the leg chosen in [Step 3, option A](03-finding-a-journey.md#option-a-plan-a-journey): the 09:06 from Coventry to Birmingham New Street. This is that leg, exactly as the planner returned it:

```json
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
```

The `service` entry for it:

| Field of the `service` entry | Where the value comes from | Value in this example |
|------------------------------|----------------------------|-----------------------|
| `mode` | The leg's `mode` | `RAIL` |
| `originCode` | The leg's `from.stop.gtfsId` | `rail:COVNTRY` |
| `originName` | The leg's `from.stop.name` | `Coventry` |
| `originCodeType` | Not from the planner. `GTFS`, because the code is a `gtfsId` | `GTFS` |
| `destinationCode` | The leg's `to.stop.gtfsId` | `rail:BHAMNWS` |
| `destinationName` | The leg's `to.stop.name` | `Birmingham New Street` |
| `destinationCodeType` | Not from the planner. `GTFS`, because the code is a `gtfsId` | `GTFS` |
| `isdeparture` | Not from the planner. A fixed value: always `true`. It is reserved and changes nothing, but it has to be sent | `true` |
| `isoutbound` | Not from the planner. A fixed value: always `true`. See [Register a return journey](#register-a-return-journey) | `true` |
| `schedule` | A list with one entry, described next | See the next table |

The one entry in `schedule`:

| Field of the `schedule` entry | Where the value comes from | Value in this example |
|-------------------------------|----------------------------|-----------------------|
| `time` | The leg's `start.scheduledTime` | `2026-12-03T09:06:00Z` |
| `originCode` | The leg's `from.stop.gtfsId`, as on the `service` entry | `rail:COVNTRY` |
| `originCodeType` | As on the `service` entry | `GTFS` |
| `destinationCode` | The leg's `to.stop.gtfsId`, as on the `service` entry | `rail:BHAMNWS` |
| `destinationCodeType` | As on the `service` entry | `GTFS` |
| `customData` | The ids that tie the leg to its service, described next | See the next table |

`schedule.customData` holds four of the planner's ids. Build an object with these names, then convert it to a JSON string ([Free-form fields](02-key-concepts.md#free-form-fields)). Every value is a string.

| Name in `customData` | Where the value comes from | Value in this example | When to send it |
|----------------------|----------------------------|-----------------------|-----------------|
| `legId` | The leg's `id` | `rO0ABXdxABhTQ0hFRFVMRURfVFJBTlNJVF9MRUdfVjMAI3JhaWw6VzMzOTQ1X1BfMjAyNi0wNS0xOF8yMDI2LTEyLTExAAoyMDI2LTEyLTAzAAAAAQAAAAMADHJhaWw6Q09WTlRSWQAMcmFpbDpCSEFNTldTAAA=` | Give it when you have one. It ties the journey to the exact service |
| `tripId` | The leg's `trip.gtfsId` | `rail:W33945_P_2026-05-18_2026-12-11` | Always give it when you know the service |
| `legReference` | The leg's `trip.gtfsId` again | `rail:W33945_P_2026-05-18_2026-12-11` | Always give it when you know the service |
| `routeId` | The leg's `route.gtfsId` | `rail:452230` | Always give it when you know the service |

`tripId` and `legReference` carry the same value but have different purposes, so send both:

| Name in `customData` | What it does | If you leave it out |
|----------------------|--------------|---------------------|
| `tripId` | Decides which service is followed | Journey Alerts looks for the service by its stops and time instead ([Step 3](03-finding-a-journey.md#registering-without-the-planners-ids)) |
| `legReference` | Labels the leg. It comes back as `legReference` in the leg's status and in every event about it, and Journey Alerts' messaging looks legs up by it | The same service is still followed, at the same times. `legReference` is `null` in the status and in events. On a messaging platform, the messaging may not recognise a leg that has none |

Around the `service` list, the `journey` itself has:

| Field of `journey` | Where the value comes from | Value in this example |
|--------------------|----------------------------|-----------------------|
| `version` | Not from the planner. A fixed value: always `"2.1"`. It is reserved and changes nothing, but it has to be sent | `"2.1"` |
| `region` | The region you asked the planner about, in upper case | `"GB"` |
| `customData` | Optional. A JSON string of your own values to keep with the journey, for example a booking reference. See [Your own data](#your-own-data) | `"{\"bookingRef\":\"ABC123\"}"` |

### The complete request

Putting those values together gives the variables for registering the 09:06 from Coventry to Birmingham New Street. Here the journey is registered on a WhatsApp channel, for a user with the phone number 07700 900123:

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

The result is a list with one **leg id** for each leg that was registered. A leg id is in two parts joined by a `|`: the journey id, which all the legs of the journey share, and the leg's own part ([Journey ids and leg ids](02-key-concepts.md#journey-ids-and-leg-ids)). This journey has one leg, so there is one leg id.

> [!IMPORTANT]
> Keep these ids. You need one of them for every later operation on the journey.

An empty list means that nothing was registered: Journey Alerts could not find or create a user for that `userChannelId`. It does not mean that a stop or a time was wrong. Those do not prevent a journey from being registered ([Troubleshooting](#troubleshooting)).

From this moment, in production, Journey Alerts monitors the journey and produces events about it. [Step 5](05-following-a-journey.md) shows how to receive them. If you use Journey Alerts' messaging, the user is also messaged on the channel, with no further action from you.

### Register a multi-leg journey

Register a multi-leg journey in the same way, with one `service` entry for each leg, in travelling order. Build each entry from its own leg of the planner's answer, as above. This registers the 09:27 from Coventry to Birmingham New Street, then the 09:52 from there to Shrewsbury:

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

The response has one leg id for each leg. Both begin with the same journey id, `33333333-4444-4555-8666-777777777777`, the part before the `|`. **The leg ids are not necessarily in travelling order**, so do not assume that the first is the first leg. To find out which leg an id belongs to, read the legs back and look at `legIndex` ([Read every leg of a multi-leg journey](#read-every-leg-of-a-multi-leg-journey)).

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

### Register a return journey

Register a return as a journey of its own: one `createJourney` request for the outward journey, and another for the return. Send `isoutbound: true` on every leg of both.

Each then has its own journey id, its own leg ids and its own events, and each can be changed or removed without affecting the other. To link the two in your own system, put the same reference in the `journey.customData` of each ([Your own data](#your-own-data)).

### Register from a departure board

When the journey came from a departure board ([Step 3, option B](03-finding-a-journey.md#option-b-read-a-departure-board)), build the entry in the same way, with these differences:

| Field | Value |
|-------|-------|
| `mode` | The route's `mode` |
| `originCode`, `originName` | The stop the user is boarding at |
| `destinationCode`, `destinationName` | The stop the user chose to get off at |
| `schedule[0].time` | The scheduled departure from the boarding stop: `serviceDay + scheduledDeparture`, written as a date and time with an offset |
| `schedule[0].customData` | `tripId`, `legReference` and `routeId`. There is no `legId` on this path, except for a service that leaves after midnight, which needs one ([Step 3](03-finding-a-journey.md#values-to-keep-for-registration-1)) |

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

Journey Alerts works out the arrival time at the stop the user gets off at from the service itself. Reading the status afterwards ([Step 5](05-following-a-journey.md#read-live-status)) shows it:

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

### Register a journey you already know

When the journey came from your own system, such as a ticket sale ([Step 3, option C](03-finding-a-journey.md#option-c-confirm-a-service-you-already-know)), there are two ways to register it.

**Recommended: confirm the service with the planner, then register it with its ids.** Use the planner as [Step 3](03-finding-a-journey.md#confirm-the-service-with-the-planner) describes, then build the entry exactly as for a planned journey or a departure board, above. Put your own reference, such as the booking reference, in `journey.customData` ([Your own data](#your-own-data)).

**Without the planner's ids.** Build the entry in the same way and leave `schedule[0].customData` out, or put only your own values in it. The service is then identified only by these fields:

| Field | What to give |
|-------|--------------|
| `originCode`, `originCodeType` | The stop where the leg starts, and the kind of code it is |
| `destinationCode`, `destinationCodeType` | The stop where the leg ends, in the same kind of code |
| `mode` | The kind of transport, for example `RAIL` |
| `schedule[0].time` | The service's scheduled departure from the first stop, exact to the minute, as a date and time with an offset |

Journey Alerts looks for a service that matches. It does not always find one, and it does not tell you when it has not. [Step 3](03-finding-a-journey.md#registering-without-the-planners-ids) explains how the service is found and when it is not.

### Check that the right service is followed

A journey is registered whether or not a service was found for it, so **check every journey immediately after registering it**, whichever way you registered it. Read its status with any of its leg ids ([Step 5](05-following-a-journey.md#read-live-status)):

```graphql
query ($id: ID!) {
  journeyStatus(journeyId: $id) {
    journeyId
    tripId
    originDepartureTime
    destinationArrivalTime
  }
}
```

```json
{ "id": "11111111-2222-4333-8444-555555555555|66666666-7777-4888-8999-000000000000" }
```

```json
{
  "data": {
    "journeyStatus": [
      {
        "journeyId": "11111111-2222-4333-8444-555555555555|66666666-7777-4888-8999-000000000000",
        "tripId": "GB|rail:W33945_P_2026-05-18_2026-12-11",
        "originDepartureTime": "2026-12-03T09:06:00+00:00",
        "destinationArrivalTime": "2026-12-03T09:27:00+00:00"
      }
    ]
  }
}
```

| Check | If it fails |
|-------|-------------|
| `tripId` is not `null` | No service was found. The leg produces no events |
| `originDepartureTime` is the departure you meant, on the right date | A different service, or the wrong day, is being followed |

In a status, `tripId` is the region, a `|` and the service's id. For example, the planner's `trip.gtfsId` `rail:W33945_P_2026-05-18_2026-12-11` appears in the status as `GB|rail:W33945_P_2026-05-18_2026-12-11`. Remove the prefix before you compare it with the id you sent.

If either check fails, remove the journey ([Step 6](06-managing-journeys.md#remove-a-journey)), confirm the service with the planner, and register it again with the planner's ids. Do not tell your user that they will be kept informed until both checks pass.

These checks confirm that the right service was found when you registered. They do not tell you whether the timetable has changed since. For that, see [A journey registered well ahead](#a-journey-registered-well-ahead).

### A journey registered well ahead

A journey can be registered as far ahead as the timetable reaches, and the timetable can change before the day of travel. This section describes how Journey Alerts handles such a change. The behaviour is the same however the journey was registered: with all of the planner's ids, with some of them, or with none.

About two hours before the journey's first departure, every leg is looked up again in the timetable as it then stands. The lookup is by the leg's two stops and the scheduled departure time it was registered with. The ids you sent when you registered are not used for it.

| By the day of travel | What the lookup finds | What happens to the leg |
|----------------------|-----------------------|-------------------------|
| Nothing has changed | The same service | Nothing |
| The timetable has been reissued. The service has a new id, and still leaves at the same time | The service, under its new id | The leg moves to it, and `tripId` in its status changes. You do nothing |
| The service has been retimed, even by a minute, or withdrawn | No service at the registered time | The leg is left as it was registered. It is **not** moved to the retimed service. Its events at set points still arrive, at the old times, but no live information reaches it |

In the last case there is no error and no event to indicate it, and `journeyStatus` still shows the old service and the old time, so the checks in [Check that the right service is followed](#check-that-the-right-service-is-followed) still pass.

The lookup happens once. It is skipped if the journey's notifications are switched off at that moment, and for a journey registered less than two hours before its first departure.

**Example.** On 10 September you sell a ticket for the 09:06 from Coventry to Birmingham New Street on 3 December. You confirm the service with the planner and register it with the planner's `legId`, `tripId`, `legReference` and `routeId`. In November the timetable is reissued, and the train now leaves at 09:14.

```mermaid
flowchart TB
    S[10 September: registered as the 09:06,<br/>with the planner's ids] --> R[November: the timetable is reissued.<br/>The train now leaves at 09:14]
    R --> L[3 December, about 07:06: the leg is looked up.<br/>No service leaves Coventry for<br/>Birmingham New Street at 09:06]
    L --> X[The leg stays as the 09:06.<br/>Events arrive for a 09:06 departure,<br/>with no delay and no platform.<br/>The 09:14 is not followed]
```

The journey no longer follows the train your user will take. To follow the 09:14, plan the journey again and register it again.

> [!IMPORTANT]
> Your system is responsible for noticing a retimed service and moving the journey to it. Journey Alerts does not do this for you: which service replaces the one your user booked depends on what their ticket is valid for, and only you know that.

**What to do.** For every journey registered more than a few days ahead, confirm the service with the planner again shortly before travel, in the same way as when you registered it ([Confirm the service with the planner](03-finding-a-journey.md#confirm-the-service-with-the-planner)). This takes one planner request for each leg. The nearer to travel you check, the more changes you catch. As a minimum, check on the day before travel.

| What the planner returns | Action |
|--------------------------|--------|
| A service between the leg's stops at the registered time | Nothing. If its id has changed, the lookup two hours before departure moves the leg to it |
| No service at that time | Find the service your user will now take, remove the journey, and register the new one ([Change a one-off journey](06-managing-journeys.md#change-a-one-off-journey)). Tell your user that the time has changed. Remove the journey even when there is nothing to replace it with: until you do, its events keep arriving |

**Withdrawn is not the same as cancelled.** A service that is retimed or withdrawn from the timetable before the day, and a service that is cancelled on the day, behave in opposite ways:

| Aspect | Retimed or withdrawn from the timetable before the day | Cancelled on the day of travel |
|--------|--------------------------------------------------------|--------------------------------|
| How you find out | Nothing from Journey Alerts tells you. You find out from the planner | An event with `originCancelled` or `destinationCancelled` set to `true` ([Choose which events to forward](building-notifications.md#choose-which-events-to-forward)) |
| What arrives afterwards | Every set-point event, at the old times, showing no delay and no platform, for a service that does not run at that time | Nothing. That event is the last for the leg and for the legs after it |
| The mistake to avoid | Passing those events on ("your 09:06 is on time"), and waiting for a cancellation event: none will come | Waiting for a later event to confirm the cancellation: none will come |
| What to do | Remove the journey, which stops its events, and register the service your user will take | Tell your user at once |

### Avoid registering a journey twice

Journey Alerts does not recognise a journey it has been given before. If you send the same registration twice, two journeys are registered: each has its own leg ids, and each produces its own events. A booking reference in `customData` does not prevent this.

Guard against this in your own system: record the leg ids you are given against your own record of the journey, and do not register a journey that already has them. If a request fails in a way that leaves you unsure whether it succeeded, see [Retrying](../reference/errors-and-limits.md#retrying).

### Use other stop codes

Stops can be given by another kind of code instead of a stop id (`gtfsId`), where the region has one. Set the code and its code type together, on both the `service` entry and its `schedule` entry, and use the same code type for both ends of a leg.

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

A journey registered with either kind of code is followed in the same way.

### Your own data

`customData` can carry values of your own. They are stored with the journey and returned whenever you read it, on its status, and in its events. Use it for your own references, such as a booking id.

- Put values that apply to the whole journey in `journey.customData`. They are copied to every leg.
- Put values that apply to one leg in that leg's `schedule[0].customData`, alongside the ids.
- Every value must be a string. Convert numbers and other values to strings first.
- Two names are reserved: `apiKeyId` and `apiOwnerId`. They are added to every journey to record the key that registered it. If you send values under those names they are replaced.

## Register a regular journey

A regular journey is one the user makes on chosen days of the week at the same time, such as a commute. On each of those days, ahead of the journey's time, Journey Alerts chooses the services the user could take and produces an event that lists them, each with its live status. If one of those services is then cancelled or delayed, it produces further events, which carry the live status of all of them and say what changed.

As for a one-off journey, you decide what to do with those events. If you register the journey on a messaging platform, Journey Alerts also messages the user about that day's journey.

Use the `createRegularJourney` mutation. Its first three arguments are the same as for `createJourney`.

A regular journey can carry values of your own, such as a booking reference, as a one-off journey can. See [Your own data on a regular journey](#your-own-data-on-a-regular-journey).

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
| `isReturn` | A fixed value: always `false`. Register a return commute as a regular journey of its own |
| `legs` | One entry for each leg. See the next table |
| `outboundJourney` | The time of day again, in three parts: `departAtTime` (`true`), `time` (hours and minutes in the region's local time) and `date` (the same value as `startTime`) |
| `customData` | Optional. A JSON string of your own values to keep with the journey. See [Your own data on a regular journey](#your-own-data-on-a-regular-journey) |

Each entry in `legs`:

| Field | Value |
|-------|-------|
| `name`, `destinationName` | The names of the stops where the leg starts and ends |
| `stopCodeOrigin`, `stopCodeType` | The stop where the leg starts, and its code type |
| `stopCodeDestination`, `stopCodeTypeDestination` | The stop where the leg ends, and its code type |
| `legIndex` | The leg's position, starting from `0` |
| `isOutbound` | A fixed value: always `true` |
| `travelMode` | The kind of transport, for example `RAIL` |
| `startTime` | The next time this leg will depart, in seconds since 1 January 1970 UTC |

### The complete request for a regular journey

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

### The response for a regular journey

```json
{
  "data": {
    "createRegularJourney": [
      "44444444-5555-4666-8777-888888888888|aaaaaaaa-1111-4222-8333-444444444444"
    ]
  }
}
```

As with a one-off journey, the result is one leg id for each leg. Keep them.

### Your own data on a regular journey

To keep values of your own with a regular journey, add `customData` to `journey`. It takes the same form as for a one-off journey ([Your own data](#your-own-data)): a JSON string of an object whose values are all strings, in which the two reserved names are replaced. For example, add `"customData": "{\"bookingRef\":\"ABC123\"}"` to `journey` in the request above. [`createRegularJourney`](../reference/graphql-api.md#createregularjourney) in the reference shows that request in full.

A regular journey has one `customData`, for the whole journey. It is copied to every leg, and it is returned when you read a leg. This request reads the leg registered above, with that value. The response was recorded on 1 January 2027:

```graphql
query ($id: ID!) {
  journey(journeyId: $id) {
    journeyId
    regularity
    regularityTime
    customData
  }
}
```

```json
{ "id": "44444444-5555-4666-8777-888888888888|aaaaaaaa-1111-4222-8333-444444444444" }
```

```json
{
  "data": {
    "journey": {
      "journeyId": "44444444-5555-4666-8777-888888888888|aaaaaaaa-1111-4222-8333-444444444444",
      "regularity": [
        true,
        true,
        true,
        true,
        true,
        false,
        false
      ],
      "regularityTime": "08:05",
      "customData": "{\"apiKeyId\":\"AbCdEfGhIjKl\",\"apiOwnerId\":\"0b0f8a52-6c1e-4f43-9a55-3d6f0c1f7a01\",\"bookingRef\":\"ABC123\"}"
    }
  }
}
```

The journey's two events carry the same values, in `detail.trigger.customData`. The statuses of the services monitored for the journey do not: they describe those services. [`customData`](../reference/graphql-types.md#customdata) in the reference lists every place where your values are returned.

The values cannot be changed after the journey is registered. Changing the journey's days and time keeps them ([Change a regular journey's days and time](06-managing-journeys.md#change-a-regular-journeys-days-and-time)).

### Events produced by a regular journey

A regular journey is followed through its events. On each chosen day, Journey Alerts chooses up to three ways of making the journey, monitors those services until the journey's time, and tells you about them in two types of event.

```mermaid
flowchart LR
    R[Registered:<br/>weekdays at 08:05] --> C{Is today one of<br/>the chosen days?}
    C -- no --> W[Nothing today]
    C -- yes --> H[Ahead of 08:05:<br/>journeyhealthcheck,<br/>with the services monitored today]
    H --> X{Is one of them cancelled<br/>or delayed before 08:05?}
    X -- yes --> M[journeyhealthcheck_update,<br/>with every service as it now<br/>stands, and what changed]
    M --> X
    X -- no --> N[Nothing more today]
```

| Event | When | What it carries |
|-------|------|-----------------|
| `journeyhealthcheck` | Once on each chosen day, ahead of the journey's time. How far ahead depends on the region: for example, two hours in `GB` and 30 minutes in `FR` | The regular journey as you registered it, the date and time of that day's journey, and `monitoredJourneys`: up to three ways of making the journey, the earliest expected to leave at or after its time, each with its live status |
| `journeyhealthcheck_update` | After that, each time something significant changes for one of those services: a cancellation, a delay, a reason. Not after the journey's time has passed | The same, with every monitored service as it now stands, and `monitoredTriggerReasons`: what changed |

For the journey registered above, the events of Monday 7 December 2026 could be these:

| Time | Event | What `monitoredJourneys` shows |
|------|-------|--------------------------------|
| 06:06 | `journeyhealthcheck` | Three direct trains: the 08:06, the 08:12 and the 08:26, all on time |
| 07:41 | `journeyhealthcheck_update` | The same three trains. The 08:06 is now cancelled at Coventry. `monitoredTriggerReasons` names the 08:06 and says that it was cancelled |

Both events are shown in full in [Events for regular journeys](../reference/events-api.md#events-for-regular-journeys).

When you handle these events:

- **Read `monitoredJourneys`.** It is a list of ways of making the journey. Each is a list of leg statuses in travelling order: one status for a direct service, and one for each leg, including walks, for a journey with changes. The statuses have the same fields as the status of a one-off journey's leg ([Interpret a status](05-following-a-journey.md#interpret-a-status)).
- **Treat each event as the whole picture for that day.** Every event carries every monitored service. Replace what you hold for that journey and day with the newest event's `monitoredJourneys`.
- **Use `monitoredTriggerReasons` to find what changed.** Each entry names the status that changed, by its `journeyId`.
- **Expect the same services all day.** They are chosen once, for `journeyhealthcheck`. A cancelled service stays in the list, marked as cancelled.
- **Allow for an empty list.** When no service is found, `monitoredJourneys` is an empty list and no update follows that day.
- **Read the same statuses at any time with `journeyStatus`.** Give the regular journey's leg id, and it returns every monitored service as it now stands, as one list. Give the `journeyId` of one status from an event, with the `userId`, and it returns that status. Use it when a user opens a page, or after you have been disconnected, because these events are not sent again. See [Status of a regular journey](../reference/graphql-api.md#status-of-a-regular-journey).
- **Do not treat the identifiers inside `monitoredJourneys` as leg ids.** They are for that day only, and only `journeyStatus` accepts them. To manage the regular journey, use its own leg id.
- **Expect no events while the journey is paused.** A day on which notifications are off or paused produces neither event ([Pause a regular journey until a date](06-managing-journeys.md#pause-a-regular-journey-until-a-date)).

[Events for regular journeys](../reference/events-api.md#events-for-regular-journeys) describes exactly when each event is produced, which changes produce an update, and every member of both events. [Step 5](05-following-a-journey.md#receive-events) shows how to receive events, and [Build notifications from events](building-notifications.md#notifications-for-a-regular-journey) how to turn these two into notifications.

## Check what you registered

The `journey` query reads back one leg: the leg whose leg id you give. It does not return the other legs of a multi-leg journey.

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

`userId` is the id Journey Alerts has given this user. `customData` is a string containing JSON, holding the ids you sent, your own values, and the two reserved names.

### Read every leg of a multi-leg journey

To read all the legs of a journey in one request, use `userJourneys`. Give it the `userId` from the answer above, and in `journeyId` the journey id: the part of any of its leg ids before the `|`. This reads the multi-leg journey registered above:

```graphql
query ($userId: ID!, $journeyId: ID) {
  userJourneys(userId: $userId, journeyId: $journeyId) {
    journeyId
    legIndex
    isFinalLeg
    origin { name stopCode stopCodeType }
    destination { name stopCode stopCodeType }
    schedule { scheduledDepartureDateTime }
  }
}
```

```json
{ "userId": "aaaaaaaa-bbbb-4ccc-8ddd-eeeeeeeeeeee", "journeyId": "33333333-4444-4555-8666-777777777777" }
```

```json
{
  "data": {
    "userJourneys": [
      {
        "journeyId": "33333333-4444-4555-8666-777777777777|99999999-aaaa-4bbb-8ccc-333333333333",
        "legIndex": 1,
        "isFinalLeg": true,
        "origin": {
          "name": "Birmingham New Street",
          "stopCode": "rail:BHAMNWS",
          "stopCodeType": "GTFS"
        },
        "destination": {
          "name": "Shrewsbury",
          "stopCode": "rail:SHRWBY",
          "stopCodeType": "GTFS"
        },
        "schedule": {
          "scheduledDepartureDateTime": "2026-12-03T09:52:00+00:00"
        }
      },
      {
        "journeyId": "33333333-4444-4555-8666-777777777777|88888888-9999-4aaa-8bbb-222222222222",
        "legIndex": 0,
        "isFinalLeg": false,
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
          "scheduledDepartureDateTime": "2026-12-03T09:27:00+00:00"
        }
      }
    ]
  }
}
```

The legs are not returned in any particular order. Use `legIndex` to put them in travelling order.

A journey's live status can be read for all of its legs at once in the same way, with the journey id and the `userId`. See [Step 5](05-following-a-journey.md#read-live-status).

## Troubleshooting

| Symptom | Cause | Resolution |
|---------|-------|------------|
| `errorType: "FORBIDDEN"` | Your key has not been given that `platform` and `channelId` | Use a pair that `apiClient` lists. The `channelId` must match exactly; the platform is matched regardless of case |
| `errorType: "BAD_REQUEST"` | Part of the request is not valid. The `message` says which part | Correct that part of the request. A common cause is a `customData` value that is not a string |
| An empty list, with no error | Journey Alerts could not find or create a user for that `userChannelId`. Nothing was registered | Check `userChannelId`. Because nothing was registered, it is safe to send the request again. If it keeps happening, contact support |
| Leg ids are returned, but the leg's `tripId` in `journeyStatus` is `null` | The journey was registered, but no service was found for that leg. There is nothing for Journey Alerts to follow | See [Check that the right service is followed](#check-that-the-right-service-is-followed) |
| Two journeys exist for one booking | The registration was sent twice | See [Avoid registering a journey twice](#avoid-registering-a-journey-twice) |
| `errorType: "RATE_LIMITED"` | You have used this minute's budget | Wait for the next minute |
| `errorType: "UPSTREAM_UNAVAILABLE"` | Journey Alerts could not complete the request at that moment | Try again |

A refused request returns a response like this:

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

## Next steps

- [Step 5: Follow a journey](05-following-a-journey.md): read the live status of the journeys you registered, and receive their events.
- [Step 6: Manage journeys](06-managing-journeys.md): list, pause, change and remove journeys after registering them.
- [Errors and limits](../reference/errors-and-limits.md): every error code, the rate limits, and how to retry a request.
