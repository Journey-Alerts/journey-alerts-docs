# Data Models

The types of the GraphQL API. The API itself is the definitive reference: read its
schema by introspection, with your key.

Conventions:

- Times named `…DateTime`, `…Departure`, `…Arrival`, `startTime`, `muteUntil` and
  `_updated` that are numbers are **seconds since 1 January 1970 UTC**. Times that are
  strings are ISO 8601 with an offset.
- Fields of type `AWSJSON` are strings containing JSON.
- Any field may be null when the information is not available.

Journey planner types are OpenTripPlanner's and are documented
[there](https://docs.opentripplanner.org/api/dev-2.x/graphql-gtfs/).

## Registering

### JourneyServiceObjectInput

A one-off journey to register with `createJourney`.

| Field | Type | Description |
|-------|------|-------------|
| `version` | String, required | `"2.1"` |
| `region` | String, required | `GB`, `FR` or `DE` |
| `service` | [JourneyServiceLegInput], required | The legs, in travel order |
| `customData` | AWSJSON | A JSON object of string values, copied to every leg. For your own references. The names `apiKeyId` and `apiOwnerId` are reserved |
| `userGUID`, `clickGUID`, `button_id` | String | Optional tracking values |

### JourneyServiceLegInput

| Field | Type | Description |
|-------|------|-------------|
| `mode` | String, required | The planner's mode for the leg, for example `RAIL`, `BUS`, `SUBWAY`, `TRAM` |
| `originCode`, `destinationCode` | String, required | The stop's code |
| `originCodeType`, `destinationCodeType` | String, required | `CRS` for rail stations in Great Britain, `GTFS` for a planner stop id |
| `originName`, `destinationName` | String, required | Names to show the user |
| `isdeparture` | Boolean, required | `true` |
| `isoutbound` | Boolean, required | `true` for the outward journey, `false` for a return |
| `schedule` | [JourneyServiceScheduleInput], required | One entry: the service |

### JourneyServiceScheduleInput

| Field | Type | Description |
|-------|------|-------------|
| `time` | String, required | Scheduled departure of the leg, ISO 8601 with offset |
| `originCode`, `originCodeType`, `destinationCode`, `destinationCodeType` | String, required | The same values as on the leg |
| `customData` | AWSJSON | A JSON object of string values. See below |

`customData` on a schedule entry:

| Key | Description |
|-----|-------------|
| `legId` | The planner's leg `id`. Ties the leg to the exact service |
| `tripId` | The planner's `trip.gtfsId`. Use it when you have no `legId` |
| `routeId` | The planner's `route.gtfsId` |
| `legReference` | The service's id: the same value as `tripId`. Returned on the leg's status |
| `itineraryReference` | Leave out. Used by Journey Alerts' own channels |
| anything else | Your own string values. The names `apiKeyId` and `apiOwnerId` are reserved |

### RegularJourneyRequestInput

A regular journey to register with `createRegularJourney`. Regular journeys are not
switched on yet: see the
[Integration Guide](api-integration-guide.md#regular-journeys).

| Field | Type | Description |
|-------|------|-------------|
| `origin`, `destination` | StopInput, required | `name`, `stopCode`, `stopCodeType` |
| `region` | String | `GB`, `FR` or `DE` |
| `regularity` | [Boolean], required | Seven flags, Monday first |
| `startTime` | Number, required | The next departure |
| `isReturn` | Boolean, required | |
| `legs` | [RegularJourneyLegInput], required | See below |
| `outboundJourney` | required | `departAtTime` (`true`), `time` (`HH:mm`, local), `date` (the same moment as `startTime`) |

RegularJourneyLegInput: `name`, `destinationName`, `stopCodeOrigin`, `stopCodeType`,
`stopCodeDestination`, `stopCodeTypeDestination`, `legIndex` (from 0), `isOutbound`,
`travelMode`, `startTime`. All required.

## Journey

One leg of a registered journey.

| Field | Type | Description |
|-------|------|-------------|
| `journeyId` | ID | `{journey}|{leg}` |
| `userId` | ID | The user the journey belongs to |
| `platform`, `channelId` | String | Where the user is messaged |
| `active` | Boolean | `false` once deleted |
| `notification` | Boolean | `false` while notifications are switched off |
| `muteUntil` | Number | Notifications are paused until then. Regular journeys |
| `optedOut` | Boolean | The user has opted out |
| `region` | String | |
| `origin`, `destination` | Stop | `name`, `stopCode`, `stopCodeType`, `countryCode` and the code under its own name (`crsCode`, …) |
| `originKey`, `destinationKey` | String | `{region}|{stopCodeType}|{stopCode}` |
| `travelMode` | String | |
| `legIndex` | Int | Position of the leg in the journey, from 0 |
| `isFinalLeg` | Boolean | |
| `isOutbound`, `isReturn` | Boolean | |
| `schedule` | JourneySchedule | `scheduledDepartureDateTime` (ISO 8601), `time` (`HH:mm`), `departAtTime` |
| `scheduledDepartureDateTime` | Number | |
| `customData` | AWSJSON | The values given when registering, plus `apiKeyId` and `apiOwnerId`, which record the key that registered the journey and whose it is |
| `regularity` | [Boolean] | Regular journeys: seven flags, Monday first |
| `regularityDays`, `regularityTime` | String | Regular journeys |
| `dateCreated`, `lastModified` | Number | |

## JourneyStatus

The live status of one leg. Returned by `journeyStatus` and carried by events.

| Field | Type | Description |
|-------|------|-------------|
| `journeyId` | ID | `{journey}|{leg}` |
| `userId` | ID | |
| `active` | Boolean | |
| `region` | String | |
| `tripId` | String | `{region}|{planner trip id}` |
| `routeId` | String | `{region}|{planner route id}` |
| `legReference`, `itineraryReference` | String | The references given when registering, prefixed with the region |
| `origin`, `destination` | Stop | |
| `originKey`, `destinationKey` | String | |
| `originDeparture` | Number | Scheduled departure |
| `originDepartureTime` | String | Scheduled departure, ISO 8601 |
| `originEstimatedDepartureTime` | String | Expected departure, ISO 8601 |
| `realtimeDepartureDateTime` | Number | Expected departure |
| `originDepartureVariation` | Number | Minutes late (positive) or early (negative) |
| `originDelayed` | Boolean | Delayed, even if by an unknown amount |
| `originCancelled` | Boolean | The departure is cancelled |
| `destinationArrival`, `destinationArrivalTime`, `destinationEstimatedArrivalTime`, `realtimeArrivalDateTime`, `destinationArrivalVariation`, `destinationDelayed`, `destinationCancelled` | | The same, for the arrival |
| `liveLegData` | | Further realtime details. See below |
| `trigger` | Journey | The journey leg as registered |
| `_updated` | Number | When the status last changed |
| `_createTriggerEvent` | Boolean | Whether the latest change was one the user is told about |
| `_updatedDiff` | AWSJSON | The history of changes to the status, as a JSON array |

### liveLegData

`liveLegData.additionalData` has three fields, `origin`, `destination` and `trip`, each
an `AWSJSON` object of realtime facts: about the leg's first stop, its last stop, and
the service as a whole.

Each fact about a stop is a string of the form `{stop}:{value}`:

| Key | Value | Example |
|-----|-------|---------|
| `platform` | Platform number | `"BHAMNWS:6"` |
| `carriages` | Number of carriages | `"BHAMNWS:9"` |
| `departure_delayed`, `arrival_delayed` | `true` or `false` | `"COVNTRY:false"` |
| `cancellation` | The stop alone when the call is cancelled; `{stop}:false` when it has been restored | `"BHAMNWS"` |

Facts about the service (`trip`) include `delay_reason` and `cancel_reason`, each a
string containing JSON that describes the reason.

Other keys can appear. Ignore any you do not recognise.

## TransportNode

Returned by `locations`.

| Field | Type | Description |
|-------|------|-------------|
| `code`, `codeType` | String | The code you asked for |
| `name` | String | |
| `gtfsId` | String | The stop's id in the journey planner |
| `latitude`, `longitude` | Number | |
| `geohash` | String | |
| `vehicleMode` | String | |
| `locality` | String | |
| `additionalCodes` | [{ `codeType`, `code` }] | Other codes for the same place |
| `data` | AWSJSON | The full record held for the place. Ask for it only when you need it |

`LocationInput`: `codes` (required), `codeType` (required), `codeOnly` (`"true"` or
`"false"`), `language`, `region`.

## Events

Events are not part of the GraphQL schema. See [Event Types](event-types.md#the-event).

## ApiClient

Returned by `apiClient`:

| Field | Description |
|-------|-------------|
| `keyId` | The id of the key in use. Not a secret |
| `clientId` | Your client id |
| `channels` | The `{ platform, channelId }` pairs the key may register journeys on |
| `eventsChannel` | Where your journeys' events are published. See [Event Types](event-types.md#subscribing) |
