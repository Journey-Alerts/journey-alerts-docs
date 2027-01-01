# Errors and limits

This page describes the errors that each endpoint of the Journey Alerts Client API returns, the rate limits and size limits on requests, and which failed requests to retry.

**On this page**

- [GraphQL API errors](#graphql-api-errors)
  - [Error codes](#error-codes)
  - [Requests that are not valid GraphQL](#requests-that-are-not-valid-graphql)
  - [Authentication failures](#authentication-failures)
- [Journey planner API errors](#journey-planner-api-errors)
- [Events API errors](#events-api-errors)
- [Rate limits](#rate-limits)
- [Size limits](#size-limits)
- [Retrying](#retrying)
- [See also](#see-also)

## GraphQL API errors

The GraphQL API responds with HTTP status `200` and a JSON body, even when an operation fails. A failure is reported in `errors`, and the operation's value in `data` is `null`:

```json
{
  "data": null,
  "errors": [
    {
      "path": [
        "journeyStatus"
      ],
      "data": null,
      "errorType": "NOT_FOUND",
      "errorInfo": null,
      "locations": [
        {
          "line": 1,
          "column": 20,
          "sourceName": null
        }
      ],
      "message": "No journey with that id."
    }
  ]
}
```

| Member of an error | Description |
|--------------------|-------------|
| `errorType` | The error's code. See [Error codes](#error-codes) |
| `message` | A sentence describing the problem, for a person to read. Do not match on its text |
| `path` | The operation that failed |
| `locations` | Where in the query the operation is |
| `data`, `errorInfo` | Always `null` |

### Error codes

| `errorType` | Meaning | What to do |
|-------------|---------|------------|
| `BAD_REQUEST` | An argument is missing, empty, too long or not valid. `message` says which | Correct the request |
| `FORBIDDEN` | Your key may not register journeys on that platform and channel | Use a platform and channel pair that `apiClient` lists |
| `NOT_FOUND` | There is no such journey, user or webhook among those registered with your API keys | Check the id |
| `NOT_AVAILABLE` | The operation is not available in this environment. No operation currently returns this code | Contact support |
| `RATE_LIMITED` | The request does not fit in what is left of your budget for this minute | Wait until the next minute, then try again |
| `UPSTREAM_UNAVAILABLE` | Journey Alerts could not complete the request in time | Try again, except for `createJourney` and `createRegularJourney`: see [Retrying](#retrying). If it keeps happening, contact support |
| `INTERNAL` | An unexpected error occurred in Journey Alerts | Try again. If it keeps happening, contact support |

Journey Alerts may add more codes. Treat a code that you do not recognise as a failure.

### Requests that are not valid GraphQL

A request that does not match the schema, for example one that asks for a field that does not exist, also receives HTTP status `200`. The error has a `message` and no `errorType`:

```json
{
  "data": null,
  "errors": [
    {
      "path": null,
      "locations": [
        {
          "line": 1,
          "column": 15,
          "sourceName": null
        }
      ],
      "message": "Validation error of type FieldUndefined: Field 'nonsense' in type 'ApiClient' is undefined @ 'apiClient/nonsense'"
    }
  ]
}
```

### Authentication failures

A request with no API key, or with a key that is wrong, revoked, expired or for the other environment, receives HTTP status `401`. Write the scheme exactly as `Bearer`, with a capital B: `Authorization: bearer YOUR_API_KEY` is refused.

```json
{
  "errors": [
    {
      "errorType": "UnauthorizedException",
      "message": "You are not authorized to make this call."
    }
  ]
}
```

## Journey planner API errors

The journey planner API returns the planner's own GraphQL errors, which have HTTP status `200`:

```json
{
  "errors": [
    {
      "message": "Validation error (FieldUndefined@[nonsense]) : Field 'nonsense' in type 'QueryType' is undefined",
      "locations": [
        {
          "line": 1,
          "column": 3
        }
      ],
      "extensions": {
        "classification": "ValidationError"
      }
    }
  ]
}
```

The endpoint accepts only `POST` requests to `/otp/{region}/gtfs/v1`. Send one GraphQL operation in each request: a JSON array of operations is refused. Only the JSON body is passed to the planner; request headers other than `Authorization` and `Content-Type` are ignored. The region may be written in any case; the examples use lower case.

A request that the endpoint itself refuses receives one of the following HTTP statuses and a JSON body in the same shape, with the code in `extensions.code`:

| Status | `extensions.code` | Meaning |
|--------|-------------------|---------|
| `400` | `BAD_REQUEST` | The body is not a JSON object with a `query` string |
| `401` | `UNAUTHENTICATED` | The API key is missing or not valid |
| `404` | `NOT_FOUND` | There is no journey planner for that region |
| `413` | `BAD_REQUEST` | The request body is larger than 64 KB |
| `429` | `RATE_LIMITED` | You have used your budget for this minute |
| `502` | `UPSTREAM_UNAVAILABLE` | The planner did not answer in time. Try again once. If it fails again, make the search smaller: see [Keep requests fast](../journey-planner/README.md#keep-requests-fast) |
| `502` | `RESPONSE_TOO_LARGE` | The response is too large to return. Ask for fewer results or fewer fields. The same request fails again |
| `500` | `INTERNAL` | An unexpected error occurred in Journey Alerts. Try again |

Two refusals can arrive without a GraphQL error body:

| Status | Body | Meaning | Treat it as |
|--------|------|---------|-------------|
| `404` | `{"message":"Not Found"}` | The method is not `POST`, or the path is not `/otp/{region}/gtfs/v1` | A mistake in the request |
| `429` | Not in GraphQL form | The endpoint as a whole is receiving more requests than it accepts | `RATE_LIMITED`: wait, then try again |

For example, a request for a region that does not exist receives the following response:

```json
{
  "errors": [
    {
      "message": "There is no journey planner for that region.",
      "extensions": {
        "code": "NOT_FOUND"
      }
    }
  ]
}
```

## Events API errors

The Events API reports errors in messages on the WebSocket connection:

| Message | Meaning |
|---------|---------|
| `connection_error` with `UnauthorizedException`, after which the connection closes | The API key is missing or not valid |
| `subscribe_error` with `UnauthorizedException` | The channel is not one your key may subscribe to |
| `subscribe_error` with `BadRequestException` | The channel is not written correctly |
| `subscribe_error` with `DuplicatedOperationError` | There is already a subscription with that `id` on the connection |
| `unsubscribe_error` with `UnknownOperationError` | There is no subscription with that `id` on the connection |
| `publish_error` | Keys cannot publish events |

For the form of each message, see [Events API](events-api.md#messages).

## Rate limits

Each API key has a budget for each minute, shared by the GraphQL API and the journey planner API. Each operation uses part of the budget:

| Operation | Cost |
|---------|------|
| A journey planner request | 5 |
| `verifyWebhook`, `testWebhook` | 10 |
| `createWebhook`, `updateWebhook`, `pauseWebhook`, `rotateWebhookSecret`, `deleteWebhook`, `redeliverEvents` | 5 |
| `createJourney`, `createRegularJourney` | 3 |
| Any other GraphQL operation | 1 |

A key's budget is 120 a minute unless a different figure has been agreed for its integration. Each of an integration's keys has the whole budget, separately. A budget of 120 is enough for 24 journey planner requests, or 40 registrations, or 120 other operations, in a minute. The budget can be raised: ask your Journey Alerts account manager ([Higher volumes and event delivery options](../guides/running-in-production.md#higher-volumes-and-event-delivery-options)).

How the budget is counted:

| Rule | Detail |
|------|--------|
| The minute | The budget is reset at the start of each clock minute, not sixty seconds after a first request |
| Several operations in one request | Each top-level operation is charged separately. A request with two `createJourney` operations costs 6 |
| Failed operations | A GraphQL API operation is charged even when it fails, for example with `BAD_REQUEST`, `FORBIDDEN`, `NOT_FOUND` or `UPSTREAM_UNAVAILABLE`. A journey planner request refused with status `400`, `401`, `404` or `413` is not charged; one that fails with status `502` is |
| A refused operation | An operation that does not fit in what is left of the budget is refused, and is not charged. A cheaper operation may still succeed in the same minute: with 4 left, a journey planner request is refused, but `journeyStatus` succeeds |
| How refusals are reported | `RATE_LIMITED` on the GraphQL API, and HTTP status `429` with `RATE_LIMITED` on the journey planner API. No `Retry-After` header is sent: wait until the next minute begins |

Connecting and subscribing on the Events API do not use the budget.

## Size limits

| Limit | Value |
|-------|-------|
| Legs in one journey (`journey.service`) | 20 |
| Codes in one `locations` lookup | 50 |
| Length of an id, platform, channel or user address argument | 200 characters |
| Depth of a GraphQL API query | 10 levels |
| Top-level operations in one GraphQL API request, counting each alias | 50 |
| Size of a journey planner request body | 64 KB |
| Time allowed for one request | About 30 seconds |
| Length of an Events API connection | 24 hours |
| Size of one event | About 240 KB on the Events API. A larger event cannot be delivered, and is not sent |
| Webhooks | See [Limits](webhooks.md#limits) |

## Retrying

| Failure | Whether to retry |
|---------|------------------|
| `UPSTREAM_UNAVAILABLE`, `INTERNAL`, or a journey planner status `502` with `UPSTREAM_UNAVAILABLE` or status `500` | Yes, after a short wait. Wait longer each time. For `createJourney` and `createRegularJourney`, see the caution below |
| `RATE_LIMITED`, status `429` | Yes, in the next minute |
| A journey planner status `502` with `RESPONSE_TOO_LARGE` | No. Ask for fewer results or fewer fields |
| `BAD_REQUEST`, `FORBIDDEN`, `NOT_FOUND`, `NOT_AVAILABLE`, status `400`, `401`, `404`, `413` | No. The same request fails again |

> [!IMPORTANT]
> Take care when retrying `createJourney` and `createRegularJourney`. Journey Alerts does not recognise a journey that it has been given before, so if the first attempt succeeded but you did not receive the response, a second attempt registers the journey twice. This includes `UPSTREAM_UNAVAILABLE`: Journey Alerts stops waiting after about 30 seconds, and a registration can still complete after that.

If you know the user's `userId`, list their journeys with `userJourneys` before retrying, to see whether the journey is there. For a user for whom you have not registered a journey before, there is no `userId` to query with: register the journey again, then list the user's journeys with the `userId` on the new journey, and remove one if there are two.

## See also

- [GraphQL API](graphql-api.md): every query and mutation, with its arguments and errors.
- [Planner reference](../journey-planner/reference.md): finding stops, planning journeys and reading live information.
- [Events API](events-api.md): connecting, subscribing, and every message and event type.
- [Webhooks](webhooks.md): the requests that a webhook receives, and how they are retried.
- [Run in production](../guides/running-in-production.md): plan for higher volumes and reliable event delivery.
