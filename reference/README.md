# API reference

The API reference describes every operation, type, event, error and limit of the Journey Alerts Client API, together with its endpoints, authentication and conventions. If you are new to the API, start with the [integration guide](../guides/README.md) instead.

**On this page**

- [Reference pages](#reference-pages)
- [Endpoints](#endpoints)
- [Authentication](#authentication)
- [Conventions](#conventions)
  - [Requests](#requests)
  - [Schemas](#schemas)
  - [Responses](#responses)
  - [Notation](#notation)
  - [Identifiers](#identifiers)
  - [Dates and times](#dates-and-times)
  - [Free-form fields](#free-form-fields)
  - [Events and messages](#events-and-messages)
  - [Values that grow](#values-that-grow)
- [See also](#see-also)

## Reference pages

| Page | Contents |
|------|----------|
| [GraphQL API](graphql-api.md) | The queries and mutations for registering, reading and managing journeys, and for managing webhooks |
| [GraphQL types](graphql-types.md) | Every object, input object, enumeration and scalar the GraphQL API uses |
| [Planner reference](../journey-planner/reference.md) | The queries and types of the journey planner API. It is part of the [Journey planner](../journey-planner/README.md) section |
| [Live alerts](alerts.md) | Every kind of live alert, such as platforms, carriages, delays, cancellations and their reasons |
| [Events API](events-api.md) | Connecting, subscribing, every type of event, and what each carries |
| [Webhooks](webhooks.md) | The requests that a webhook receives, signatures, responses and retries |
| [Errors and limits](errors-and-limits.md) | Error codes, HTTP statuses, rate limits and size limits |

## Endpoints

| Endpoint | Protocol | Test environment | Production environment |
|----------|----------|------------------|------------------------|
| [GraphQL API](graphql-api.md) | GraphQL over HTTPS `POST` | `https://staging-client-api.journey-alerts.com/graphql` | `https://client-api.journey-alerts.com/graphql` |
| [Journey planner API](../journey-planner/reference.md) | GraphQL over HTTPS `POST` | `https://planner.staging-client-api.journey-alerts.com/otp/{region}/gtfs/v1` | `https://planner.client-api.journey-alerts.com/otp/{region}/gtfs/v1` |
| [Events API](events-api.md) | WebSocket | `wss://events.staging-client-api.journey-alerts.com/event/realtime` | `wss://events.client-api.journey-alerts.com/event/realtime` |

## Authentication

Every request to every endpoint carries an API key.

| Endpoint | How the key is sent |
|----------|---------------------|
| GraphQL API, journey planner API | The HTTP header `Authorization: Bearer YOUR_API_KEY` |
| Events API | In a WebSocket subprotocol when connecting, and in each `subscribe` message. See [Events API](events-api.md#open-a-connection) |

Each API key belongs to one environment, which its prefix shows:

| Property | Test environment | Production environment |
|----------|------------------|------------------------|
| API keys begin | `ja_test_` | `ja_live_` |

A key works in its own environment only. To get an API key, see [Step 1: Get access](../guides/01-getting-access.md).

## Conventions

### Requests

The GraphQL API and the journey planner API both take an HTTP `POST` with the header `Content-Type: application/json` and a JSON body:

| Member | Type | Required | Description |
|--------|------|----------|-------------|
| `query` | String | Yes | The GraphQL operation |
| `variables` | Object | No | Values for the operation's variables |
| `operationName` | String | No | Which operation to run, when `query` holds more than one |

### Schemas

Both the GraphQL API and the journey planner API answer GraphQL introspection queries, sent with your key like any other request. Any GraphQL tool that lets you set the `Authorization` header can read either schema from its endpoint and export it.

### Responses

A response is JSON with `data`, and with `errors` when the request fails. See [Errors and limits](errors-and-limits.md).

### Notation

Types are written as in GraphQL:

| Notation | Meaning |
|----------|---------|
| `String` | A value that may be `null` |
| `String!` | A value that is never `null`. For an argument or input field: it is required |
| `[String]` | A list |
| `[String!]!` | A list that is never `null`, of values that are never `null` |

### Identifiers

| Identifier | Form | Example |
|------------|------|---------|
| Leg id | Two UUIDs joined by a `\|`: the journey id, then the leg's own part. It identifies one leg of a registered journey, and is what fields and arguments called `journeyId` hold | `11111111-2222-4333-8444-555555555555\|66666666-7777-4888-8999-000000000000` |
| Journey id | The first part of a leg id, before the `\|`. Shared by all the legs of a journey, so it identifies the journey as a whole | `11111111-2222-4333-8444-555555555555` |
| User id (`userId`) | A UUID | `aaaaaaaa-bbbb-4ccc-8ddd-eeeeeeeeeeee` |
| Stop id (`gtfsId`) | `{feed}:{id}` | `rail:COVNTRY` |
| Service id (`trip.gtfsId`) | `{feed}:{id}` | `rail:W33945_P_2026-05-18_2026-12-11` |
| Region | A short code. Upper case in the GraphQL API, lower case in the planner's address | `GB`, `gb` |

[The `journeyId` argument](graphql-api.md#the-journeyid-argument) sets out which of the two each operation takes, and whether the operation then applies to one leg or to the whole journey.

### Dates and times

| Form | Example | Where |
|------|---------|-------|
| ISO 8601 date and time with an offset | `2026-12-03T09:06:00+00:00` | Fields of type `String` that hold a time, and `OffsetDateTime` in the planner |
| Seconds since 1 January 1970 UTC | `1796288760` | Fields of type `AWSTimestamp`, and `Long` in the planner |
| Seconds after the start of the service's day | `32760` | Stop times in the planner. See [Stop times](../journey-planner/reference.md#stoptime) |
| `HH:mm` in the region's local time | `09:06` | The time of day of a regular journey |

### Free-form fields

Fields of type `AWSJSON` hold a string that contains JSON. Convert an object to a JSON string before sending it, and parse the string after reading it. In events from the Events API the same fields are JSON objects.

### Events and messages

Journey Alerts tells you about a registered journey through events and its live status. It can also message the user itself, on a messaging channel that you provide. Messaging is optional, and nothing in this reference depends on it. A journey's events and its messages together are called its notifications. See [Events and messages](../guides/02-key-concepts.md#events-and-messages).

### Values that grow

Journey Alerts adds regions, platforms, kinds of transport, stop code types, event types, kinds of live information and error codes over time. Where this reference gives values for them, they are examples, not complete lists. Write your integration to tolerate values that it has not seen before.

## See also

- [Integration guide](../guides/README.md): build an integration step by step, from getting an API key to following a journey.
- [Journey planner](../journey-planner/README.md): find stops, plan journeys, read departures and get live information.
- [Examples](../examples/README.md): run example programs that use the GraphQL API, the journey planner API and the Events API.
