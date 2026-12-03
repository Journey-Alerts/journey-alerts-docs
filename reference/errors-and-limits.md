# Errors and limits

What can go wrong on each endpoint, and the limits on requests.

## GraphQL API errors

The GraphQL API answers with HTTP status `200` and a JSON body, even when an operation fails. A failure is reported in `errors`, and the operation's value in `data` is `null`:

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
| `errorType` | The error's code. See the next table |
| `message` | A sentence describing the problem, for a person to read. Do not match on its text |
| `path` | The operation that failed |
| `locations` | Where in the query the operation is |
| `data`, `errorInfo` | Always `null` |

### Error codes

| `errorType` | Meaning | What to do |
|-------------|---------|------------|
| `BAD_REQUEST` | An argument is missing, empty, too long or not valid. `message` says which | Correct the request |
| `FORBIDDEN` | Your key may not register journeys on that platform and channel | Use a platform and channel pair that `apiClient` lists |
| `NOT_FOUND` | There is no such journey or user among those registered with your API keys | Check the id |
| `NOT_AVAILABLE` | The operation is not switched on in this environment | Contact support |
| `RATE_LIMITED` | You have used your budget for this minute | Wait until the next minute, then try again |
| `UPSTREAM_UNAVAILABLE` | Journey Alerts could not complete the request just now | Try again. If it keeps happening, contact support |
| `INTERNAL` | Something went wrong on our side | Try again. If it keeps happening, contact support |

More codes may be added. Treat one you do not recognise as a failure.

### Requests that are not valid GraphQL

A request that does not match the schema, for example one that asks for a field that does not exist, is also answered with status `200`. The error has a `message` and no `errorType`:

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

A request with no key, or a key that is wrong, revoked or expired, or for the other environment, is answered with HTTP status `401`:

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

The planner's own answers are returned as they are, including its own GraphQL errors, which come with status `200`:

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

Requests that the endpoint itself refuses are answered with one of these statuses and a JSON body in the same shape, with the code in `extensions.code`:

| Status | `extensions.code` | Meaning |
|--------|-------------------|---------|
| `400` | `BAD_REQUEST` | The body is not JSON with a `query` string |
| `401` | `UNAUTHENTICATED` | The API key is missing or not valid |
| `404` | `NOT_FOUND` | There is no journey planner for that region |
| `413` | `BAD_REQUEST` | The request body is larger than 64 KB |
| `429` | `RATE_LIMITED` | You have used your budget for this minute |
| `502` | `UPSTREAM_UNAVAILABLE` | The planner did not answer in time. Try again |
| `502` | `RESPONSE_TOO_LARGE` | The answer is too large to return. Ask for fewer results or fewer fields |

For example, a region that does not exist:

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

| What happens | Meaning |
|--------------|---------|
| `connection_error` with `UnauthorizedException`, after which the connection closes | The API key is missing or not valid |
| `subscribe_error` with `UnauthorizedException` | The channel is not one your key may subscribe to |
| `subscribe_error` with `BadRequestException` | The channel is not written correctly |
| `subscribe_error` with `DuplicatedOperationError` | There is already a subscription with that `id` on the connection |
| `unsubscribe_error` with `UnknownOperationError` | There is no subscription with that `id` on the connection |
| `publish_error` | Keys cannot publish events |

See [Events API](events-api.md#messages).

## Rate limits

Each key has a budget for each minute, shared by the GraphQL API and the journey planner API. Each request uses some of it:

| Request | Cost |
|---------|------|
| A journey planner request | 5 |
| `createJourney`, `createRegularJourney` | 3 |
| Any other GraphQL operation | 1 |

A key's budget is 120 a minute unless a different figure has been agreed. It can be raised: ask your Journey Alerts account manager ([Higher volumes](../guides/running-in-production.md#higher-volumes)). That is enough for 24 planner requests, or 40 registrations, or 120 other operations, in a minute.

When the budget is used up, requests are refused until the next minute begins: with `RATE_LIMITED` on the GraphQL API, and with status `429` on the journey planner API.

Connecting and subscribing on the Events API do not use the budget.

## Size limits

| Limit | Value |
|-------|-------|
| Legs in one journey (`journey.service`) | 20 |
| Codes in one `locations` lookup | 50 |
| Length of an id, platform, channel or user address argument | 200 characters |
| Depth of a GraphQL API query | 10 levels |
| Operations in one GraphQL API request | 50 |
| Size of a journey planner request body | 64 KB |
| Time allowed for one request | About 30 seconds |
| Length of an Events API connection | 24 hours |

## Retrying

| Failure | Retry? |
|---------|--------|
| `UPSTREAM_UNAVAILABLE`, `INTERNAL`, status `502` | Yes, after a short wait. Wait longer each time |
| `RATE_LIMITED`, status `429` | Yes, in the next minute |
| `BAD_REQUEST`, `FORBIDDEN`, `NOT_FOUND`, `NOT_AVAILABLE`, status `400`, `401`, `404`, `413` | No. The same request will fail again |

Take care when retrying `createJourney` and `createRegularJourney`. Journey Alerts does not recognise a journey it has been given before, so if the first attempt did succeed but you did not get the answer, a second attempt registers the journey twice. If you know the user's `userId`, list their journeys with `userJourneys` before retrying, to see whether it is there. For a user you have not registered a journey for before, there is no `userId` to ask with: register again, then list the user's journeys with the `userId` on the new journey, and remove one if there are two.
