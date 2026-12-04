# GraphQL types

This page describes every object, input object and scalar that the [GraphQL API](graphql-api.md) uses, with the type and meaning of each field. It also describes the free-form fields, the names used in `customData`, and the stop code types.

**On this page**

- [Conventions](#conventions)
- [Objects](#objects)
  - [ApiClient](#apiclient)
  - [Channel](#channel)
  - [Journey](#journey)
  - [JourneySchedule](#journeyschedule)
  - [Stop](#stop)
  - [JourneyStatus](#journeystatus)
  - [JourneyStatusChange](#journeystatuschange)
  - [LiveLegData](#livelegdata)
  - [LiveLegAdditionalData](#livelegadditionaldata)
  - [TransportNode](#transportnode)
  - [AdditionalCode](#additionalcode)
- [Input objects](#input-objects)
  - [JourneyServiceObjectInput](#journeyserviceobjectinput)
  - [JourneyServiceLegInput](#journeyserviceleginput)
  - [JourneyServiceScheduleInput](#journeyservicescheduleinput)
  - [RegularJourneyRequestInput](#regularjourneyrequestinput)
  - [RegularJourneyLegInput](#regularjourneyleginput)
  - [RegularJourneyOutboundInput](#regularjourneyoutboundinput)
  - [StopInput](#stopinput)
  - [LocationInput](#locationinput)
- [Scalars](#scalars)
- [Free-form fields](#free-form-fields)
- [`customData`](#customdata)
- [Stop code types](#stop-code-types)
- [See also](#see-also)

## Conventions

Fields marked "Reserved" are used by Journey Alerts itself. Do not rely on them.

Every field of an object can be `null` unless its type ends in `!`. In particular, a field is `null` when it does not apply. For example, the fields for regular journeys are `null` on a one-off journey.

This page uses two terms for the value of a field named `journeyId`:

| Term | Meaning | Example |
|------|---------|---------|
| **Leg id** | The whole id of one leg: the journey id, a `\|`, and the leg's own part | `11111111-2222-4333-8444-555555555555\|66666666-7777-4888-8999-000000000000` |
| **Journey id** | The first part of a leg id, before the `\|`. The same for every leg of a journey | `11111111-2222-4333-8444-555555555555` |

The same objects appear in events from the [Events API](events-api.md). There, fields of type `AWSJSON` are JSON objects, not strings.

## Objects

Objects appear in responses. The following diagram shows how they fit together.

```mermaid
flowchart LR
    ApiClient -- channels --> Channel
    JourneyStatus -- trigger --> Journey
    JourneyStatus -- "origin, destination" --> Stop
    JourneyStatus -- liveLegData --> LiveLegData
    JourneyStatus -- _updatedDiff --> JourneyStatusChange
    LiveLegData -- additionalData --> LiveLegAdditionalData
    Journey -- "origin, destination" --> Stop
    Journey -- schedule --> JourneySchedule
    TransportNode -- additionalCodes --> AdditionalCode
```

### ApiClient

The API key a request was made with. Returned by [`apiClient`](graphql-api.md#apiclient).

| Field | Type | Description |
|-------|------|-------------|
| `keyId` | `ID!` | The key's public id. It is not a secret. |
| `clientId` | `ID!` | Your client id. |
| `channels` | [`[Channel!]!`](#channel) | The platform and channel pairs the key may register journeys on. |
| `eventsChannel` | `String!` | The channel your journeys' events are published beneath, for example `/journeys/0b0f8a52-6c1e-4f43-9a55-3d6f0c1f7a01`. See [Channels](events-api.md#channels). |

### Channel

A platform and a channel on it, on which journeys can be registered.

| Field | Type | Description |
|-------|------|-------------|
| `platform` | `String!` | The platform: `crm` for events only, or a messaging platform such as `whatsapp`. |
| `channelId` | `String!` | The channel on that platform. |

### Journey

One leg of a registered journey. A multi-leg journey is several `Journey` objects, one for each leg, whose leg ids begin with the same journey id.

| Field | Type | Description |
|-------|------|-------------|
| `userId` | `ID` | The user the journey is for. |
| `journeyId` | `ID` | The leg id: the journey id, a `\|`, and the leg's own part. |
| `platform` | `String` | The platform the journey is registered on. |
| `channelId` | `String` | The channel on that platform. |
| `active` | `Boolean` | Whether the leg is registered. `false` once the journey has been deleted. |
| `optedOut` | `Boolean` | `true` while the user is opted out of notifications. See [`updateUserOptOut`](graphql-api.md#updateuseroptout). |
| `notification` | `Boolean` | `false` while the journey's notifications (its events and, if you use Journey Alerts' messaging, its messages) are switched off. See [`updateJourneyNotification`](graphql-api.md#updatejourneynotification). |
| `muteUntil` | `AWSTimestamp` | Notifications are paused until this time, in seconds since 1 January 1970 UTC. Regular journeys. |
| `isReturn` | `Boolean` | `false` on every journey registered as these pages describe. |
| `isOutbound` | `Boolean` | `true` on every journey registered as these pages describe. |
| `region` | `String` | The region's code, for example `GB`. |
| `originKey` | `String` | The stop where the leg starts, as `{region}\|{code type}\|{code}` in upper case, for example `GB\|GTFS\|RAIL:COVNTRY`. |
| `destinationKey` | `String` | The stop where the leg ends, in the same form as `originKey`. |
| `schedule` | [`JourneySchedule`](#journeyschedule) | When the leg is scheduled to depart. |
| `origin` | [`Stop`](#stop) | The stop where the leg starts. |
| `destination` | [`Stop`](#stop) | The stop where the leg ends. |
| `travelMode` | `String` | The kind of transport, for example `RAIL` or `BUS`. |
| `legIndex` | `Int` | The leg's position in the journey, starting from `0`. |
| `isFinalLeg` | `Boolean` | `true` for the last leg of the journey. |
| `finalLeg` | `Boolean` | The same as `isFinalLeg`. |
| `dateCreated` | `AWSTimestamp` | When the leg was registered, in seconds since 1 January 1970 UTC. |
| `lastModified` | `AWSTimestamp` | When the leg was last changed, in seconds since 1 January 1970 UTC. |
| `modified` | `String` | Reserved. |
| `customData` | `AWSJSON` | The values recorded with the leg, as a string containing a JSON object whose values are strings: the ids given when registering, your own values, and the two reserved names. See [`customData`](#customdata). |
| `scheduledDepartureDateTime` | `AWSTimestamp` | The leg's scheduled departure, in seconds since 1 January 1970 UTC. One-off journeys. |
| `scheduledDepartureDate` | `String` | The date and hour of the scheduled departure, as `YYYY-MM-DDTHH`. One-off journeys. |
| `regularity` | `[Boolean]` | The days of the week a regular journey is made: seven values, Monday first. `null` for a one-off journey. |
| `regularityDays` | `String` | Reserved. Regular journeys. |
| `regularityTime` | `String` | The time of day of a regular journey, as `HH:mm` in the region's local time. |
| `originCrs` | `String` | The origin's code, when the leg was registered with the code type `CRS`. |
| `destinationCrs` | `String` | The destination's code, when the leg was registered with the code type `CRS`. |
| `originNaptan` | `String` | The origin's code, when the leg was registered with the code type `NAPTAN`. |
| `destinationNaptan` | `String` | The destination's code, when the leg was registered with the code type `NAPTAN`. |
| `originUnlocode` | `String` | The origin's code, when the leg was registered with the code type `UNLOCODE`. |
| `destinationUnlocode` | `String` | The destination's code, when the leg was registered with the code type `UNLOCODE`. |
| `outboundTimeJourneyId` | `String` | Reserved. In events this member is named `outboundTime\|journeyId`. |
| `migratedFromNRE` | `Boolean` | Reserved. |
| `_expiry` | `AWSTimestamp` | When the record will be removed, in seconds since 1 January 1970 UTC. |

### JourneySchedule

When a leg is scheduled to depart.

| Field | Type | Description |
|-------|------|-------------|
| `departAtTime` | `Boolean` | `true` when `time` is a departure time. |
| `monitoringWindow` | `Int` | Reserved. |
| `scheduledDepartureDateTime` | `String` | The scheduled departure, as an ISO 8601 date and time with an offset. |
| `scheduledArrivalDateTime` | `String` | The scheduled arrival, as an ISO 8601 date and time with an offset, when it was recorded. |
| `time` | `String` | The departure's time of day, as `HH:mm` in the region's local time. |

### Stop

A stop or station, as it was given when the journey was registered.

| Field | Type | Description |
|-------|------|-------------|
| `name` | `String` | The stop's name. |
| `stopCode` | `String` | The stop's code. |
| `stopCodeType` | `String` | The kind of code `stopCode` is, for example `GTFS` for a journey planner stop id. See [Stop code types](#stop-code-types). |
| `countryCode` | `String` | The region's code. |
| `crsCode` | `String` | The code again, when the code type is `CRS`. |
| `naptanCode` | `String` | The code again, when the code type is `NAPTAN`. |
| `unlocodeCode` | `String` | The code again, when the code type is `UNLOCODE`. |
| `geohashCode` | `String` | The code again, when the code type is `GEOHASH`. |

### JourneyStatus

The live status of one leg of a journey. Returned by [`journeyStatus`](graphql-api.md#journeystatus), and carried by events: as the `detail` of an event about one leg, in `journeyLegs` of an event about a whole journey, and in `monitoredJourneys` of a regular journey's events. For a regular journey, it is the status of one leg of a service monitored for the journey.

| Field | Type | Description |
|-------|------|-------------|
| `journeyId` | `ID` | The leg id: the journey id, a `\|`, and the leg's own part. For a service monitored for a regular journey it has four parts instead. See [Statuses of monitored services](events-api.md#statuses-of-monitored-services). |
| `userId` | `ID` | The user the journey is for. |
| `active` | `Boolean` | Whether the leg is being followed. |
| `region` | `String` | The region's code. |
| `platform` | `String` | May be `null`. Read the platform from `trigger`. |
| `channelId` | `String` | May be `null`. Read the channel from `trigger`. |
| `legIndex` | `Int` | May be `null`. Read the leg's position from `trigger`. |
| `isHealthCheck` | `Boolean` | `true` on the statuses of the services monitored for a regular journey. Otherwise `null`. |
| `tripId` | `String` | The service being followed, as `{region}\|{service id}`, for example `GB\|rail:W33945_P_2026-05-18_2026-12-11`. `null` when no service was found for the leg. |
| `routeId` | `String` | The service's route, as `{region}\|{route id}`. |
| `itineraryReference` | `String` | Reserved. `null` or an empty string. |
| `legReference` | `String` | For a registered leg: the `legReference` given when registering, as `{region}\|{legReference}`. For a service monitored for a regular journey: the region, a `\|`, and the journey planner's `id` for the leg. |
| `originKey` | `String` | The stop where the leg starts, as `{region}\|{code type}\|{code}` in upper case. |
| `origin` | [`Stop`](#stop) | The stop where the leg starts. |
| `originCancelled` | `Boolean` | `true` when the service's call at the origin is cancelled. |
| `originDelayed` | `Boolean` | `true` when the departure has been reported as delayed without saying by how long. A delay of known length is given in `originDepartureVariation` instead, and this stays `false`. |
| `originDeparture` | `AWSTimestamp` | The scheduled departure, in seconds since 1 January 1970 UTC. |
| `originDepartureTime` | `String` | The scheduled departure, as an ISO 8601 date and time: with an offset for a registered leg (`2026-12-03T09:06:00+00:00`), in UTC with milliseconds for a service monitored for a regular journey (`2026-12-07T08:06:00.000Z`). |
| `originEstimatedDepartureTime` | `String` | The expected departure, as an ISO 8601 date and time. The same as the scheduled departure when the service is on time. |
| `originDepartureVariation` | `Float` | How late the departure is expected to be, in minutes. Negative when early, `0` when on time. Can be `null` when it is not known. |
| `destinationKey` | `String` | The stop where the leg ends, in the same form as `originKey`. |
| `destination` | [`Stop`](#stop) | The stop where the leg ends. |
| `destinationCancelled` | `Boolean` | `true` when the service's call at the destination is cancelled. |
| `destinationDelayed` | `Boolean` | `true` when the arrival has been reported as delayed without saying by how long. A delay of known length is given in `destinationArrivalVariation` instead, and this stays `false`. |
| `destinationArrival` | `AWSTimestamp` | The scheduled arrival, in seconds since 1 January 1970 UTC. |
| `destinationArrivalTime` | `String` | The scheduled arrival, as an ISO 8601 date and time, in the same forms as `originDepartureTime`. |
| `destinationEstimatedArrivalTime` | `String` | The expected arrival, as an ISO 8601 date and time. The same as the scheduled arrival when the service is on time. |
| `destinationArrivalVariation` | `Float` | How late the arrival is expected to be, in minutes. Negative when early, `0` when on time. Can be `null` when it is not known. |
| `scheduledDepartureDateTime` | `AWSTimestamp` | Reserved. Use `originDeparture`. |
| `scheduledArrivalDateTime` | `AWSTimestamp` | Reserved. Use `destinationArrival`. |
| `realtimeDepartureDate` | `String` | The expected departure as text. Usually the date and hour, as `YYYY-MM-DDTHH`, but its form varies: use `realtimeDepartureDateTime` instead. |
| `realtimeDepartureDateTime` | `AWSTimestamp` | The expected departure, in seconds since 1 January 1970 UTC. |
| `realtimeArrivalDate` | `String` | The expected arrival as text. Usually the date and hour, as `YYYY-MM-DDTHH`, but its form varies: use `realtimeArrivalDateTime` instead. |
| `realtimeArrivalDateTime` | `AWSTimestamp` | The expected arrival, in seconds since 1 January 1970 UTC. |
| `liveLegData` | [`LiveLegData`](#livelegdata) | Further live information about the leg: platforms, the number of carriages, cancellations, and the reasons for delays and cancellations. |
| `trigger` | [`Journey`](#journey) | The leg as it was registered, with your `customData`. For a service monitored for a regular journey it describes that service instead. |
| `_updated` | `AWSTimestamp` | When the status last changed, in seconds since 1 January 1970 UTC. `null` until the first change. |
| `_createTriggerEvent` | `Boolean` | `true` when the latest change to the status produced an event. `false` when it was recorded without one. |
| `_updatedDiff` | [`[JourneyStatusChange]`](#journeystatuschange) | The leg's history: every change to the status, newest first. `null` until the first change. |
| `_expiry` | `AWSTimestamp` | When the record will be removed, in seconds since 1 January 1970 UTC. |

### JourneyStatusChange

One change to a leg's status. A status's `_updatedDiff` is a list of them, newest first: the leg's history. Every event about the leg has an entry, so the list can be used to replay events that were missed ([Catch up on missed events](../guides/05-following-a-journey.md#catch-up-on-missed-events)).

| Field | Type | Description |
|-------|------|-------------|
| `eventType` | `String` | The event's type: the `detail-type` of the event the change produced, or would have produced. |
| `timedEvent` | `Boolean` | `true` for a set point in the journey, `false` for a change in live information. |
| `_updated` | `AWSTimestamp` | When the change happened, in seconds since 1 January 1970 UTC. |
| `_updatedDateTime` | `String` | The same moment, as an ISO 8601 date and time. `null` on some entries. |
| `_createTriggerEvent` | `Boolean` | `true` when the change produced an event. `false` when it was recorded without one. |
| `_triggerReason` | `String` | A sentence saying what was noticed. On changes in live information. |
| `_triggerDecision` | `String` | A sentence saying why the change did, or did not, produce an event. On changes in live information. |
| `_updatedDiff` | `AWSJSON` | The fields of [`JourneyStatus`](#journeystatus) that changed, with their new values, as a string containing a JSON object. It holds only what changed, so it has no fixed set of fields. |

For an example, see [`_updatedDiff`](events-api.md#_updateddiff) in the Events API reference, where the same entries appear in events.

### LiveLegData

Further live information about a leg.

| Field | Type | Description |
|-------|------|-------------|
| `additionalData` | [`LiveLegAdditionalData`](#livelegadditionaldata) | The live information, in three parts. |

### LiveLegAdditionalData

Live information about a leg that is not in the fields of [`JourneyStatus`](#journeystatus) itself.

| Field | Type | Description |
|-------|------|-------------|
| `origin` | `AWSJSON` | What is known about the stop where the leg starts. |
| `destination` | `AWSJSON` | What is known about the stop where the leg ends. |
| `trip` | `AWSJSON` | What is known about the service as a whole, and about the other stops it calls at. |

Each field is a string that contains a JSON object. Every value in that object is a string, and its name says what kind of information the value is. The names are the same as the `alertHeaderText` of the journey planner's alerts ([Alert](planner-api.md#alert)), and the values are the alerts' `alertDescriptionText`.

| Name | Value | Meaning | Usually in |
|------|-------|---------|------------|
| `platform` | `{stop}:{platform}`, for example `COVNTRY:3` | The platform the service uses at that stop | `origin`, `destination` |
| `carriages` | `{stop}:{number}`, for example `COVNTRY:8` | How many carriages the service has at that stop | `origin`, `destination` |
| `departure_delayed` | `{stop}:true` or `{stop}:false` | `true` when the departure from that stop is delayed by an unknown amount. Sets `originDelayed` | `origin` |
| `arrival_delayed` | `{stop}:true` or `{stop}:false` | `true` when the arrival at that stop is delayed by an unknown amount. Sets `destinationDelayed` | `destination` |
| `cancellation` | `{stop}`, for example `COVNTRY` | The service's call at that stop is cancelled. Sets `originCancelled` or `destinationCancelled` | `origin`, `destination` |
| `cancellation_v2` | A string containing JSON: `stopId`, and where they exist `prevStop` and `nextStop`, the nearest stops before and after it that are not cancelled | The same cancellation, with the stops either side | `origin`, `destination` |
| `cancellation_cleared` | `{stop}` | A call that had been cancelled is running after all | `origin`, `destination` |
| `delay_reason` | A string containing JSON, described after this table | Why the service is delayed | `trip` |
| `cancel_reason` | A string containing JSON | Why the service is cancelled | `trip` |
| `planned_delay_reason`, `planned_cancel_reason` | A string containing JSON | A disruption planned in advance, such as engineering work | `trip` |
| `delay_reason_closed`, `cancel_reason_closed` | A string containing JSON | A reason that no longer applies | `trip` |

`{stop}` is the stop's id without the part up to its first colon: `COVNTRY` for `rail:COVNTRY`.

Information about a stop that is neither the leg's first nor its last, such as the platform at a stop in between, is put in `trip`.

The reason values are themselves strings that contain a JSON object:

| Member of a reason | Type | Description |
|--------------------|------|-------------|
| `summary` | String | The reason, as a sentence that can be shown to a passenger |
| `description` | String | A longer explanation, when there is one |
| `source` | String | Where the information came from. For information only |
| `version` | String | The version of this format |

Other members can be present in a reason. Ignore any you do not recognise.

For example, `trip` for a delayed service, as the GraphQL API returns it:

```json
"{\"delay_reason\":\"{\\\"version\\\":\\\"1.0\\\",\\\"source\\\":\\\"DARWIN\\\",\\\"summary\\\":\\\"This service has been delayed by a fault with the signalling system\\\"}\"}"
```

Parsed once, it is an object with one name, `delay_reason`, whose value is a string. Parsed again, that value is:

```json
{
  "version": "1.0",
  "source": "DARWIN",
  "summary": "This service has been delayed by a fault with the signalling system"
}
```

> [!IMPORTANT]
> The names listed in this section are not a complete list. Which names appear depends on the region and the operator, and new ones are added over time. That is why these fields are free-form rather than having a fixed set of fields. Ignore any name you do not recognise.

### TransportNode

A stop or station. Returned by [`locations`](graphql-api.md#locations).

| Field | Type | Description |
|-------|------|-------------|
| `code` | `String` | The stop's public code, where it has one, for example a station code. |
| `codeType` | `String` | The code type that was asked for. |
| `latitude` | `Float` | The stop's latitude. |
| `longitude` | `Float` | The stop's longitude. |
| `geohash` | `String` | The stop's position as a geohash. |
| `name` | `String` | The stop's name. |
| `gtfsId` | `String` | The stop's id in the journey planner. |
| `vehicleMode` | `String` | The kind of transport that calls at the stop, for example `RAIL`. |
| `locality` | `String` | The place the stop is in, when known. |
| `additionalCodes` | [`[AdditionalCode]`](#additionalcode) | Other codes held for the stop. |
| `data` | `AWSJSON` | The full record held for the stop, as a JSON object. It can be large: ask for it only when you need it. |

### AdditionalCode

Another code held for a stop.

| Field | Type | Description |
|-------|------|-------------|
| `codeType` | `String` | The kind of code. |
| `code` | `String` | The code. |

## Input objects

Input objects appear in requests. The following diagram shows how they fit together.

```mermaid
flowchart LR
    subgraph One-off journey
        JourneyServiceObjectInput -- service --> JourneyServiceLegInput
        JourneyServiceLegInput -- schedule --> JourneyServiceScheduleInput
    end
    subgraph Regular journey
        RegularJourneyRequestInput -- "origin, destination" --> StopInput
        RegularJourneyRequestInput -- legs --> RegularJourneyLegInput
        RegularJourneyRequestInput -- outboundJourney --> RegularJourneyOutboundInput
    end
```

You must give every field whose **Required** column says "Yes".

### JourneyServiceObjectInput

A one-off journey to register with [`createJourney`](graphql-api.md#createjourney).

| Field | Type | Required | Description |
|-------|------|----------|-------------|
| `version` | `String!` | Yes | A fixed value: always `"2.1"`. Reserved. It has no effect, but must be sent. |
| `userGUID` | `String` | No | Reserved. Leave out. |
| `clickGUID` | `String` | No | Reserved. Leave out. |
| `button_id` | `String` | No | Reserved. Leave out. |
| `customData` | `AWSJSON` | No | Your own values to keep with the journey, as a JSON object whose values are all strings. Copied to every leg. See [`customData`](#customdata). |
| `region` | `String!` | Yes | The region's code in upper case, for example `GB`. |
| `service` | [`[JourneyServiceLegInput!]!`](#journeyserviceleginput) | Yes | The journey's legs, in travelling order. Between 1 and 20. |

### JourneyServiceLegInput

One leg of a one-off journey.

| Field | Type | Required | Description |
|-------|------|----------|-------------|
| `mode` | `String!` | Yes | The kind of transport, for example `RAIL` or `BUS`. Use the journey planner's `mode` for the leg. |
| `originCode` | `String!` | Yes | The code of the stop where the leg starts. |
| `originName` | `String!` | Yes | The name of the stop where the leg starts. |
| `originCodeType` | `String!` | Yes | The kind of code `originCode` is. `GTFS` for a journey planner stop id. See [Stop code types](#stop-code-types). |
| `destinationCode` | `String!` | Yes | The code of the stop where the leg ends. |
| `destinationName` | `String!` | Yes | The name of the stop where the leg ends. |
| `destinationCodeType` | `String!` | Yes | The kind of code `destinationCode` is. Use the same code type as for the origin. |
| `isdeparture` | `Boolean!` | Yes | A fixed value: always `true`. Reserved. It has no effect, but must be sent. |
| `isoutbound` | `Boolean!` | Yes | A fixed value: always `true`. Register a return journey as a journey of its own. |
| `schedule` | [`[JourneyServiceScheduleInput!]!`](#journeyservicescheduleinput) | Yes | When the leg departs. Give one entry. |

### JourneyServiceScheduleInput

When a leg departs, and which service it is.

| Field | Type | Required | Description |
|-------|------|----------|-------------|
| `time` | `String!` | Yes | The service's scheduled departure from the origin, as an ISO 8601 date and time with an offset, for example `2026-12-03T09:06:00+00:00`. |
| `originCode` | `String!` | Yes | The same value as the leg's `originCode`. |
| `originCodeType` | `String!` | Yes | The same value as the leg's `originCodeType`. |
| `destinationCode` | `String!` | Yes | The same value as the leg's `destinationCode`. |
| `destinationCodeType` | `String!` | Yes | The same value as the leg's `destinationCodeType`. |
| `customData` | `AWSJSON` | No | The ids that tie the leg to its service, and any values of your own for this leg, as a JSON object whose values are all strings. See [`customData`](#customdata). |

### RegularJourneyRequestInput

A regular journey to register with [`createRegularJourney`](graphql-api.md#createregularjourney).

| Field | Type | Required | Description |
|-------|------|----------|-------------|
| `origin` | [`StopInput!`](#stopinput) | Yes | Where the whole journey starts. |
| `region` | `String` | No | The region's code in upper case, for example `GB`. |
| `destination` | [`StopInput!`](#stopinput) | Yes | Where the whole journey ends. |
| `regularity` | `[Boolean!]!` | Yes | The days of the week the journey is made: seven values, Monday first. |
| `startTime` | `AWSTimestamp!` | Yes | The next time the journey will be made, in seconds since 1 January 1970 UTC. |
| `isReturn` | `Boolean!` | Yes | A fixed value: always `false`. Register a return journey as a regular journey of its own. |
| `legs` | [`[RegularJourneyLegInput!]!`](#regularjourneyleginput) | Yes | The journey's legs, in travelling order. |
| `outboundJourney` | [`RegularJourneyOutboundInput!`](#regularjourneyoutboundinput) | Yes | The journey's time of day. |

### RegularJourneyLegInput

One leg of a regular journey.

| Field | Type | Required | Description |
|-------|------|----------|-------------|
| `name` | `String!` | Yes | The name of the stop where the leg starts. |
| `destinationName` | `String!` | Yes | The name of the stop where the leg ends. |
| `stopCodeOrigin` | `String!` | Yes | The code of the stop where the leg starts. |
| `stopCodeType` | `String!` | Yes | The kind of code `stopCodeOrigin` is. `GTFS` for a journey planner stop id. |
| `stopCodeDestination` | `String!` | Yes | The code of the stop where the leg ends. |
| `stopCodeTypeDestination` | `String!` | Yes | The kind of code `stopCodeDestination` is. |
| `legIndex` | `Int!` | Yes | The leg's position in the journey, starting from `0`. |
| `isOutbound` | `Boolean!` | Yes | A fixed value: always `true`. |
| `travelMode` | `String!` | Yes | The kind of transport, for example `RAIL` or `BUS`. |
| `startTime` | `AWSTimestamp!` | Yes | The next time the leg will depart, in seconds since 1 January 1970 UTC. |

### RegularJourneyOutboundInput

The time of day of a regular journey.

| Field | Type | Required | Description |
|-------|------|----------|-------------|
| `departAtTime` | `Boolean!` | Yes | Use `true`. |
| `time` | `String!` | Yes | The time of day, as `HH:mm` in the region's local time. |
| `date` | `AWSTimestamp!` | Yes | The next time the journey will be made, in seconds since 1 January 1970 UTC. The same value as the journey's `startTime`. |

### StopInput

A stop or station.

| Field | Type | Required | Description |
|-------|------|----------|-------------|
| `name` | `String` | No | The stop's name. |
| `stopCode` | `String!` | Yes | The stop's code. |
| `stopCodeType` | `String!` | Yes | The kind of code `stopCode` is. `GTFS` for a journey planner stop id. |
| `countryCode` | `String` | No | The region's code. Optional. |

### LocationInput

The stops to look up with [`locations`](graphql-api.md#locations).

| Field | Type | Required | Description |
|-------|------|----------|-------------|
| `codes` | `[String!]!` | Yes | The codes to look up. Between 1 and 50. |
| `codeType` | `String!` | Yes | The kind of code they are. `GTFS` for journey planner stop ids. See [Stop code types](#stop-code-types). |
| `codeOnly` | `String` | No | `"true"` to leave the full record (`data`) out of the lookup, which is quicker. A string, not a boolean. |
| `language` | `String` | No | The language for names, for example `en`. |
| `region` | `String` | No | The region's code in upper case, for example `GB`. |

## Scalars

The fields and arguments of the GraphQL API use the following scalars.

| Scalar | Description | Example |
|--------|-------------|---------|
| `ID` | An identifier, sent and returned as a string | `"aaaaaaaa-bbbb-4ccc-8ddd-eeeeeeeeeeee"` |
| `String` | Text | `"Coventry"` |
| `Int` | A whole number | `0` |
| `Float` | A number that may have a fractional part | `12.0` |
| `Boolean` | `true` or `false` | `true` |
| `AWSTimestamp` | A moment in time, as a whole number of seconds since 1 January 1970 UTC | `1796288760` |
| `AWSJSON` | Free-form data, as **a string that contains JSON**. Convert an object to a JSON string before sending it, and parse the string after reading it | `"{\"bookingRef\":\"ABC123\"}"` |

## Free-form fields

Fields of type `AWSJSON` hold a string that contains JSON. The following table describes what each of them contains, and how far its contents are fixed.

| Field | Contains | Shape |
|-------|----------|-------|
| `customData` on [`Journey`](#journey) and on the input objects | An object of named string values | Open. Six names have a meaning, listed under [`customData`](#customdata). Any other name is yours |
| `origin`, `destination` and `trip` on [`LiveLegAdditionalData`](#livelegadditionaldata) | An object of named string values, one for each kind of live information | Open. The names in use are listed under [`LiveLegAdditionalData`](#livelegadditionaldata), and new ones are added |
| `_updatedDiff` on [`JourneyStatusChange`](#journeystatuschange) | An object holding the fields of the status that one change affected | Open. It holds only the fields that changed, each a field of [`JourneyStatus`](#journeystatus) |
| `data` on [`TransportNode`](#transportnode) | The full record held for the stop | Not fixed. It depends on the kind of code that was looked up |

In events from the [Events API](events-api.md) the same data is given as JSON objects, not as strings.

## `customData`

`customData` holds named string values that are kept with a journey. It appears in three places.

| Where | Type | Holds |
|-------|------|-------|
| [`JourneyServiceObjectInput.customData`](#journeyserviceobjectinput) | `AWSJSON` | Your own values for the whole journey. Copied to every leg |
| [`JourneyServiceScheduleInput.customData`](#journeyservicescheduleinput) | `AWSJSON` | The ids that tie a leg to its service, and your own values for that leg |
| [`Journey.customData`](#journey) | `AWSJSON` | Everything that was recorded for the leg |

It must be a JSON object, and every value in it must be a string.

The following six names have a defined meaning.

| Name | Set by | Value |
|------|--------|-------|
| `legId` | You, on a leg's `schedule` entry | The journey planner's `id` for the leg. Ties the leg to the exact service |
| `tripId` | You, on a leg's `schedule` entry | The service's id: the journey planner's `trip.gtfsId`. Decides which service is followed |
| `legReference` | You, on a leg's `schedule` entry | The service's id again: the same value as `tripId`. Labels the leg: it is returned as `legReference` in the leg's status and events, and is `null` there if you leave it out. It has no part in choosing the service |
| `routeId` | You, on a leg's `schedule` entry | The route's id: the journey planner's `route.gtfsId` |
| `apiKeyId` | The API | The id of the key that registered the journey. Reserved: a value you send under this name is replaced |
| `apiOwnerId` | The API | Identifies the holder of that key. Reserved: a value you send under this name is replaced |

Any other name is yours to use. A regular journey does not carry values of your own: its `customData` holds only `apiKeyId` and `apiOwnerId`.

## Stop code types

When you give a stop, you give its code and its code type: the kind of code it is. The code types available depend on the region. The following table gives examples.

| Code type | Description | Available in | Example code |
|-----------|-------------|--------------|--------------|
| `GTFS` | The stop's id in the journey planner (`gtfsId`) | Every region | `rail:COVNTRY` |
| `CRS` | A three-letter railway station code | Rail in Great Britain | `COV` |

Use `GTFS` unless you need another code type: it works for every stop in every region. Ask your Journey Alerts account manager about other code types for your region.

## See also

- [GraphQL API](graphql-api.md): the queries and mutations that use these types
- [Events API](events-api.md): the events in which the same objects appear
- [Journey planner API](planner-api.md): finding the stops, services and stop ids to register
- [Errors and limits](errors-and-limits.md): error codes, HTTP statuses, rate limits and size limits
- [API reference conventions](README.md#conventions): the notation, identifiers, and dates and times used across the reference
