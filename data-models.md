# Data Models

This document provides a high-level overview of the key data models used in the Journey Alerts Platform API integration. **Please note that all schema details in this document are preliminary drafts and subject to change as the API is finalized.**

## Journey Planning Models

> **Note:** The specific fields, data types, and structures described below represent the conceptual model and may be implemented differently in the final API. This information is provided for planning purposes only.

### Plan

A plan represents a collection of possible itineraries for a journey between an origin and destination.

| Field | Type | Description |
|-------|------|-------------|
| `planReference` | String | Unique identifier for the plan |
| `itineraries` | Array<Itinerary> | List of possible journey options |
| `from` | Location | Origin location |
| `to` | Location | Destination location |
| `departureTime` | Timestamp | Requested departure time |
| *Additional fields* | *Various* | *Additional fields may be included in the final implementation* |

### Itinerary

An itinerary represents a specific route option within a plan. When a customer selects an itinerary, it becomes the basis for their registered journey.

| Field | Type | Description |
|-------|------|-------------|
| `itineraryReference` | String | Unique identifier for the itinerary |
| `legs` | Array<Leg> | List of journey segments |
| `duration` | Integer | Total duration in seconds |
| `startTime` | Timestamp | Start time of the first leg |
| `endTime` | Timestamp | End time of the last leg |
| `walkDistance` | Float | Total walking distance in meters |
| `transfers` | Integer | Number of transfers |
| *Additional fields* | *Various* | *Additional fields may be included in the final implementation* |

### Leg

A leg represents a single segment of an itinerary using one mode of transport. Each leg is associated with a specific vehicle trip through its tripId.

| Field | Type | Description |
|-------|------|-------------|
| `legReference` | String | Unique identifier for the leg |
| `mode` | String | Mode of transport (WALK, RAIL, BUS, etc.) |
| `startTime` | Timestamp | Start time of the leg |
| `endTime` | Timestamp | End time of the leg |
| `from` | Location | Origin location of the leg |
| `to` | Location | Destination location of the leg |
| `distance` | Float | Distance in meters |
| `tripId` | String | Identifier for the vehicle operating this leg |
| `trip` | Trip | Trip details (for public transport) |
| *Additional fields* | *Various* | *Additional fields may be included in the final implementation* |

### Trip

A trip represents a specific vehicle journey with a schedule. This corresponds to the vehicle operating a particular leg.

| Field | Type | Description |
|-------|------|-------------|
| `gtfsId` | String | GTFS identifier for the trip |
| `stoptimesForDate` | Array<Stoptime> | Schedule for each stop on the route |
| `alerts` | Array<Alert> | Alerts related to this trip |
| *Additional fields* | *Various* | *Additional fields may be included in the final implementation* |

### Stoptime

A stoptime represents a scheduled stop within a trip.

| Field | Type | Description |
|-------|------|-------------|
| `stopPosition` | Integer | Position of the stop in the sequence |
| `stop` | Stop | Details of the stop |
| `scheduledArrival` | Integer | Scheduled arrival time (seconds from midnight) |
| `scheduledDeparture` | Integer | Scheduled departure time (seconds from midnight) |
| `realtimeArrival` | Integer | Real-time arrival time (seconds from midnight) |
| `realtimeDeparture` | Integer | Real-time departure time (seconds from midnight) |
| `arrivalDelay` | Integer | Delay in seconds (negative for early) |
| `departureDelay` | Integer | Delay in seconds (negative for early) |
| *Additional fields* | *Various* | *Additional fields may be included in the final implementation* |

### Location

A location represents a geographic point with additional metadata.

| Field | Type | Description |
|-------|------|-------------|
| `lat` | Float | Latitude |
| `lon` | Float | Longitude |
| `name` | String | Location name |
| `stop` | Stop | Associated stop (if applicable) |
| *Additional fields* | *Various* | *Additional fields may be included in the final implementation* |

### Stop

A stop represents a transit stop location.

| Field | Type | Description |
|-------|------|-------------|
| `gtfsId` | String | GTFS identifier for the stop |
| `name` | String | Stop name |
| `code` | String | Short code (e.g., station code) |
| `vehicleMode` | String | Mode of transport serving this stop |
| *Additional fields* | *Various* | *Additional fields may be included in the final implementation* |

## Journey Registration Models

> **Note:** The actual implementation details of these models are still being finalized. The information provided here outlines the conceptual structure but specific field names, types, and required/optional status may change.

### RegisterJourneyInput

Input data for registering a customer journey in the platform. This associates a customer with a specific itinerary from a plan.

| Field | Type | Description |
|-------|------|-------------|
| `planReference` | String | Reference ID of the plan |
| `itineraryReference` | String | Reference ID of the selected itinerary |
| `customerDetails` | CustomerDetails | Customer identification and contact details |
| *Additional fields* | *Various* | *Additional fields may be included in the final implementation* |

### CustomerDetails

Details about the customer for journey notifications.

| Field | Type | Description |
|-------|------|-------------|
| `identifier` | String | Customer identifier in the third-party system |
| `phoneNumber` | String | Phone number for SMS/WhatsApp (optional) |
| `pushToken` | String | Device token for push notifications (optional) |
| `email` | String | Email address (optional) |
| *Additional fields* | *Various* | *Additional fields may be included in the final implementation* |

### RegisteredJourney

Response data after registering a journey. A registered journey is based on an itinerary and consists of multiple journey legs.

| Field | Type | Description |
|-------|------|-------------|
| `journeyId` | String | Unique identifier for the registered journey |
| `status` | String | Current status of the journey (ACTIVE, COMPLETED, etc.) |
| `registeredAt` | Timestamp | When the journey was registered |
| `legs` | Array<JourneyLeg> | Array of journey leg objects, each with details about a specific segment of the journey |
| *Additional fields* | *Various* | *Additional fields may be included in the final implementation* |

### JourneyLeg

Represents a specific leg within a registered journey, with status information.

| Field | Type | Description |
|-------|------|-------------|
| `legReference` | String | Reference ID of the itinerary leg |
| `tripId` | String | Identifier for the vehicle operating this leg |
| `from` | Location | Origin location |
| `to` | Location | Destination location |
| `scheduledDeparture` | Timestamp | Originally scheduled departure time |
| `expectedDeparture` | Timestamp | Expected departure time (with delays) |
| `scheduledArrival` | Timestamp | Originally scheduled arrival time |
| `expectedArrival` | Timestamp | Expected arrival time (with delays) |
| `platform` | String | Platform information (if available) |
| `status` | String | Current status (ON_TIME, DELAYED, CANCELLED, etc.) |
| *Additional fields* | *Various* | *Additional fields may be included in the final implementation* |

## Event Models

> **Important:** The event models are still under development. The structure described below represents the conceptual approach rather than a finalized schema. Specific event types and their payloads will be documented in detail as they are finalized.

### JourneyEvent

Structure of events delivered through the Events API. Details of specific event types are still being finalized.

| Field | Type | Description |
|-------|------|-------------|
| `type` | String | Type of message ("event") |
| `journeyId` | String | Identifier of the registered journey |
| `eventType` | String | Type of event (specific types to be defined) |
| `timestamp` | Timestamp | When the event was generated |
| `leg` | JourneyLeg | Details of the affected journey leg |
| `eventDetails` | Object | Event-specific details (structure depends on event type) |
| *Additional fields* | *Various* | *Additional fields may be included in the final implementation* |

## Reference ID Formats

Reference IDs in the system follow specific formats that encode key information. The actual implementation may vary:

### Leg Reference

Format: `{originGeohash}_{destinationGeohash}_{startTime}_{endTime}`

Example: `gcpvj0m_gcpvnpv_1738693440_1738694700`

### Itinerary Reference

Format: `{originGeohash}_{destinationGeohash}_{startTime}_{endTime}_{legsHash}`

Example: `gcpvj0m_gcpvr2v_1738690769_1738701075_a1b2c3d4`

### Plan Reference

Format: `{originGeohash}_{destinationGeohash}_{departureTime}_{itinerariesHash}`

Example: `gcpvj0m_gcpvr2v_1738690769_e5f6g7h8`

---

> **Final Note:** This document will be updated as the API design is finalized. The current information should be used for planning purposes only and not considered a definitive specification. 