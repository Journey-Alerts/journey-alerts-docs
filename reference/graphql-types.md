# GraphQL types

Every object, input object and scalar used by the [GraphQL API](graphql-api.md).

| Objects (in responses) | Input objects (in requests) | Other |
|------------------------|-----------------------------|-------|
| [`ApiClient`](#apiclient) | [`JourneyServiceObjectInput`](#journeyserviceobjectinput) | [Scalars](#scalars) |
| [`Channel`](#channel) | [`JourneyServiceLegInput`](#journeyserviceleginput) | [`customData`](#customdata) |
| [`Journey`](#journey) | [`JourneyServiceScheduleInput`](#journeyservicescheduleinput) | [Stop code types](#stop-code-types) |
| [`JourneySchedule`](#journeyschedule) | [`RegularJourneyRequestInput`](#regularjourneyrequestinput) | |
| [`Stop`](#stop) | [`RegularJourneyLegInput`](#regularjourneyleginput) | |
| [`JourneyStatus`](#journeystatus) | [`RegularJourneyOutboundInput`](#regularjourneyoutboundinput) | |
| [`LiveLegData`](#livelegdata) | [`StopInput`](#stopinput) | |
| [`LiveLegAdditionalData`](#livelegadditionaldata) | [`LocationInput`](#locationinput) | |
| [`TransportNode`](#transportnode) | | |
| [`AdditionalCode`](#additionalcode) | | |

Fields marked "Reserved" are used by Journey Alerts itself. Do not rely on them.

Every field of an object can be `null` unless its type ends in `!`. In particular, a field is `null` when it does not apply: the fields for regular journeys are `null` on a one-off journey, for example.

## Objects

How the objects fit together:

```mermaid
flowchart LR
    ApiClient -- channels --> Channel
    JourneyStatus -- trigger --> Journey
    JourneyStatus -- "origin, destination" --> Stop
    JourneyStatus -- liveLegData --> LiveLegData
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

A messaging platform and a channel on it.

| Field | Type | Description |
|-------|------|-------------|
| `platform` | `String!` | The messaging platform, for example `whatsapp`. |
| `channelId` | `String!` | Your channel on that platform. |

### Journey

One leg of a registered journey. A journey of several legs is several `Journey` objects whose `journeyId` values share the part before the `|`.

| Field | Type | Description |
|-------|------|-------------|
| `userId` | `ID` | The user the journey is for. |
| `journeyId` | `ID` | The leg's id: `{journey}\|{leg}`. |
| `platform` | `String` | The messaging platform the user is reached on. |
| `channelId` | `String` | The channel on that platform. |
| `active` | `Boolean` | Whether the leg is registered. `false` once the journey has been deleted. |
| `optedOut` | `Boolean` | `true` while the user is opted out of messages. See [`updateUserOptOut`](graphql-api.md#updateuseroptout). |
| `notification` | `Boolean` | `false` while notifications are switched off for the journey. See [`updateJourneyNotification`](graphql-api.md#updatejourneynotification). |
| `muteUntil` | `AWSTimestamp` | Notifications are paused until this time, in seconds since 1 January 1970 UTC. Regular journeys. |
| `isReturn` | `Boolean` | `true` for a leg of a return journey. |
| `isOutbound` | `Boolean` | `true` for a leg of an outward journey. |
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
| `customData` | `AWSJSON` | The values recorded with the leg, as a JSON object of strings: the ids given when registering, your own values, and the two reserved names. See [`customData`](#customdata). |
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
| `outboundTimeJourneyId` | `String` | Reserved. |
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

The live status of one leg of a journey. Returned by [`journeyStatus`](graphql-api.md#journeystatus), and carried by events about a leg.

| Field | Type | Description |
|-------|------|-------------|
| `journeyId` | `ID` | The leg's id: `{journey}\|{leg}`. |
| `userId` | `ID` | The user the journey is for. |
| `active` | `Boolean` | Whether the leg is being followed. |
| `region` | `String` | The region's code. |
| `platform` | `String` | May be `null`. Read the platform from `trigger`. |
| `channelId` | `String` | May be `null`. Read the channel from `trigger`. |
| `legIndex` | `Int` | May be `null`. Read the leg's position from `trigger`. |
| `isHealthCheck` | `Boolean` | `true` for a status produced by a regular journey's check. |
| `tripId` | `String` | The service being followed, as `{region}\|{service id}`, for example `GB\|rail:W33945_P_2026-05-18_2026-12-11`. `null` when no service was found for the leg. |
| `routeId` | `String` | The service's route, as `{region}\|{route id}`. |
| `itineraryReference` | `String` | Reserved. |
| `legReference` | `String` | The `legReference` given when registering, as `{region}\|{legReference}`. |
| `originKey` | `String` | The stop where the leg starts, as `{region}\|{code type}\|{code}` in upper case. |
| `origin` | [`Stop`](#stop) | The stop where the leg starts. |
| `originCancelled` | `Boolean` | `true` when the service's call at the origin is cancelled. |
| `originDelayed` | `Boolean` | `true` when the departure is delayed. |
| `originDeparture` | `AWSTimestamp` | The scheduled departure, in seconds since 1 January 1970 UTC. |
| `originDepartureTime` | `String` | The scheduled departure, as an ISO 8601 date and time with an offset. |
| `originEstimatedDepartureTime` | `String` | The expected departure, as an ISO 8601 date and time with an offset. |
| `originDepartureVariation` | `Float` | How late the departure is expected to be, in minutes. Negative when early, `0` when on time. |
| `destinationKey` | `String` | The stop where the leg ends, in the same form as `originKey`. |
| `destination` | [`Stop`](#stop) | The stop where the leg ends. |
| `destinationCancelled` | `Boolean` | `true` when the service's call at the destination is cancelled. |
| `destinationDelayed` | `Boolean` | `true` when the arrival is delayed. |
| `destinationArrival` | `AWSTimestamp` | The scheduled arrival, in seconds since 1 January 1970 UTC. |
| `destinationArrivalTime` | `String` | The scheduled arrival, as an ISO 8601 date and time with an offset. |
| `destinationEstimatedArrivalTime` | `String` | The expected arrival, as an ISO 8601 date and time with an offset. |
| `destinationArrivalVariation` | `Float` | How late the arrival is expected to be, in minutes. Negative when early, `0` when on time. |
| `scheduledDepartureDateTime` | `AWSTimestamp` | Reserved. Use `originDeparture`. |
| `scheduledArrivalDateTime` | `AWSTimestamp` | Reserved. Use `destinationArrival`. |
| `realtimeDepartureDate` | `String` | The date and hour of the expected departure, as `YYYY-MM-DDTHH`. |
| `realtimeDepartureDateTime` | `AWSTimestamp` | The expected departure, in seconds since 1 January 1970 UTC. |
| `realtimeArrivalDate` | `String` | The date and hour of the expected arrival, as `YYYY-MM-DDTHH`. |
| `realtimeArrivalDateTime` | `AWSTimestamp` | The expected arrival, in seconds since 1 January 1970 UTC. |
| `liveLegData` | [`LiveLegData`](#livelegdata) | Further live information about the leg, such as platforms. |
| `trigger` | [`Journey`](#journey) | The leg as it was registered. |
| `_updated` | `AWSTimestamp` | When the status last changed, in seconds since 1 January 1970 UTC. |
| `_createTriggerEvent` | `Boolean` | Whether the latest change was one that the user is told about. |
| `_updatedDiff` | `AWSJSON` | The leg's history, as a JSON array, newest first. See [`_updatedDiff`](events-api.md#_updateddiff). |
| `_expiry` | `AWSTimestamp` | When the record will be removed, in seconds since 1 January 1970 UTC. |

### LiveLegData

Further live information about a leg.

| Field | Type | Description |
|-------|------|-------------|
| `additionalData` | [`LiveLegAdditionalData`](#livelegadditionaldata) | The live information, in three parts. |

### LiveLegAdditionalData

Live information about a leg that is not in the fields of [`JourneyStatus`](#journeystatus) itself, such as platforms. Each field is a JSON object of string values. Which names appear depends on the region and the operator; `platform`, `carriages`, `cancellation` and `delay_reason` are examples. A value about a stop begins with that stop and a colon: `COVNTRY:3` is platform 3 at Coventry.

| Field | Type | Description |
|-------|------|-------------|
| `origin` | `AWSJSON` | What is known about the leg's first stop. |
| `destination` | `AWSJSON` | What is known about the leg's last stop. |
| `trip` | `AWSJSON` | What is known about the service as a whole. |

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

How the input objects fit together:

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

A field marked "Yes" under Required must be given.

### JourneyServiceObjectInput

A one-off journey to register with [`createJourney`](graphql-api.md#createjourney).

| Field | Type | Required | Description |
|-------|------|----------|-------------|
| `version` | `String!` | Yes | The version of the request format. Use `"2.1"`. |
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
| `isdeparture` | `Boolean!` | Yes | Use `true`. |
| `isoutbound` | `Boolean!` | Yes | Use `true`. |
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
| `isReturn` | `Boolean!` | Yes | `true` when `legs` includes a return journey. Otherwise `false`. |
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
| `isOutbound` | `Boolean!` | Yes | `true` for a leg of the outward journey, `false` for a leg of a return journey. |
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

| Scalar | Description | Example |
|--------|-------------|---------|
| `ID` | An identifier, sent and returned as a string | `"aaaaaaaa-bbbb-4ccc-8ddd-eeeeeeeeeeee"` |
| `String` | Text | `"Coventry"` |
| `Int` | A whole number | `0` |
| `Float` | A number that may have a fractional part | `12.0` |
| `Boolean` | `true` or `false` | `true` |
| `AWSTimestamp` | A moment in time, as a whole number of seconds since 1 January 1970 UTC | `1796288760` |
| `AWSJSON` | Free-form data, as **a string that contains JSON**. Convert an object to a JSON string before sending it, and parse the string after reading it | `"{\"bookingRef\":\"ABC123\"}"` |

## `customData`

`customData` holds named string values that are kept with a journey. It appears in three places:

| Where | Type | Holds |
|-------|------|-------|
| [`JourneyServiceObjectInput.customData`](#journeyserviceobjectinput) | `AWSJSON` | Your own values for the whole journey. Copied to every leg |
| [`JourneyServiceScheduleInput.customData`](#journeyservicescheduleinput) | `AWSJSON` | The ids that tie a leg to its service, and your own values for that leg |
| [`Journey.customData`](#journey) | `AWSJSON` | Everything that was recorded for the leg |

It must be a JSON object, and every value in it must be a string.

These names have a meaning:

| Name | Set by | Value |
|------|--------|-------|
| `legId` | You, on a leg's `schedule` entry | The journey planner's `id` for the leg. Ties the leg to the exact service |
| `tripId` | You, on a leg's `schedule` entry | The service's id: the journey planner's `trip.gtfsId` |
| `legReference` | You, on a leg's `schedule` entry | The service's id again: the same value as `tripId` |
| `routeId` | You, on a leg's `schedule` entry | The route's id: the journey planner's `route.gtfsId` |
| `apiKeyId` | The API | The id of the key that registered the journey. Reserved: a value you send under this name is replaced |
| `apiOwnerId` | The API | Identifies the holder of that key. Reserved: a value you send under this name is replaced |

Any other name is yours to use.

## Stop code types

When you give a stop, you give its code and say what kind of code it is. The kinds available depend on the region. These are examples:

| Code type | The code is | Where | Example code |
|-----------|-------------|-------|--------------|
| `GTFS` | The stop's id in the journey planner (`gtfsId`) | Every region | `rail:COVNTRY` |
| `CRS` | A three-letter railway station code | Rail in Great Britain | `COV` |

`GTFS` works for every stop in every region, so use it unless you have a reason not to. Ask us about other code types for your region.
