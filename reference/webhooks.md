# Webhooks

A webhook is an HTTPS address of yours that Journey Alerts sends your journeys' events to. This page describes the requests that it receives, how they are signed, how your endpoint must respond, and how events are retried. The operations that manage webhooks are part of the [GraphQL API](graphql-api.md#mutations).

**On this page**

- [Requests](#requests)
- [Signatures](#signatures)
- [Responses](#responses)
- [Events](#events)
  - [Verification](#verification)
  - [Test events](#test-events)
- [Retries](#retries)
- [Delivery](#delivery)
- [Addresses](#addresses)
- [Limits](#limits)
- [See also](#see-also)

For step-by-step instructions, with a complete endpoint, see [Receive events by webhook](../guides/receiving-events-by-webhook.md).

## Requests

Each event is sent as one HTTPS `POST` request, whose body is the event as JSON in UTF-8. It has these headers:

| Header | Value |
|--------|-------|
| `Content-Type` | `application/json` |
| `User-Agent` | `JourneyAlerts-Webhooks/1.0` |
| `webhook-id` | The event's `id`. It is the same each time the event is sent |
| `webhook-timestamp` | When this request was made, in seconds since 1 January 1970 UTC |
| `webhook-signature` | One or more signatures. See [Signatures](#signatures) |
| `Authorization` | The value you gave as `authorization`. Absent if you gave none |

## Signatures

Requests are signed as described by the open [Standard Webhooks](https://www.standardwebhooks.com) specification. To check a request:

1. Join `webhook-id`, `webhook-timestamp` and the body, exactly as they were received, with a full stop between them: `{webhook-id}.{webhook-timestamp}.{body}`.
2. Take your signing secret, remove `whsec_` from the start, and decode the rest from base64. The result is the key.
3. Calculate the HMAC-SHA256 of the joined text with that key, and encode it as base64.
4. Compare the result with each signature in `webhook-signature`. The header holds one or more, with a space between them, and each begins `v1,`. The request is genuine if any of them matches.
5. Refuse the request if `webhook-timestamp` is more than five minutes from the present. The timestamp is part of what is signed, so this prevents a captured request from being sent again later.

There are two signatures for 24 hours after [`rotateWebhookSecret`](graphql-api.md#rotatewebhooksecret), one made with each secret.

## Responses

| Your response | Result |
|---------------|--------|
| Any `2xx` status within 10 seconds | The event has been delivered |
| `410` | The event is kept, and the webhook is paused at once |
| Any other status, including a redirect | The event is sent again. See [Retries](#retries) |
| No complete response within 10 seconds, or no connection | The event is sent again |

The body of your response is ignored, except for a [verification](#verification).

## Events

The body has the same form, and the same types of event, as on the Events API: `id`, `source`, `detail-type`, `time` and `detail`. See [Events](events-api.md#events) and [Event types](events-api.md#event-types). Where the Events API delivers an event as a string inside a message, a webhook receives it as the body itself.

Two further types are sent only to webhooks. Their `source` is `com.journey-alerts.webhooks`, and they are not about a journey.

### Verification

Sent by [`verifyWebhook`](graphql-api.md#verifywebhook), once each time it is called:

```json
{
  "id": "9a8b7c6d-5e4f-4a3b-8c2d-1e0f9a8b7c6d",
  "source": "com.journey-alerts.webhooks",
  "detail-type": "webhook_verification",
  "time": "2026-12-31T15:00:00.000Z",
  "detail": {
    "webhookId": "wh_1f2e3d4c5b6a79880a1b2c3d",
    "challenge": "RANDOM_TEXT"
  }
}
```

Respond with a `2xx` status and a JSON body that gives the challenge back:

```json
{ "challenge": "RANDOM_TEXT" }
```

### Test events

Sent by [`testWebhook`](graphql-api.md#testwebhook), once each time it is called. `detail-type` is `webhook_test`, and `detail` holds `webhookId` and a `message`. Respond with any `2xx` status.

## Retries

An event that is not taken is sent again after 2, 5, 10, 20 and 20 seconds, so up to six times in all. No attempt begins more than 60 seconds after the first, so an endpoint that is slow to respond is tried fewer times.

An event that has still not been taken is kept for 24 hours. [`undeliveredEvents`](graphql-api.md#undeliveredevents) lists what is kept, and [`redeliverEvents`](graphql-api.md#redeliverevents) sends it again, with the same retries.

A webhook that has taken nothing for 24 hours, and has failed to take at least ten events in that time, is paused.

## Delivery

| Behaviour | Description |
|-----------|-------------|
| At least once | An event can arrive more than once. Keep the `id` of each event you have handled, and ignore repeats |
| Only while active | Events produced while a webhook is pending or paused are not sent to it later. An event that was already waiting to be sent when the webhook was paused is kept with the undelivered events |
| Not always in order | Events can arrive in a different order from the one they were produced in, in particular when one is sent again. `time`, and `_updated` in a status, show which is later |
| Quickly | An event normally arrives within a few seconds of being produced |
| Independent | A webhook, the other webhooks you have and the Events API do not affect one another. You can use them together: each receives every event |
| Changes take effect within a minute | A new event type or a resumed webhook can take up to a minute to take effect. A webhook that is paused or deleted is sent nothing more from that moment |

## Addresses

A webhook's address must:

- begin `https://` and use the standard port
- have a public host name, not an IP address, that leads only to public addresses
- present a valid certificate from a recognised authority
- not contain a user name, a password or a fragment

## Limits

| Limit | Value |
|-------|-------|
| Webhooks for each integration | 5 |
| Length of `url` | 2,000 characters |
| Length of `description` | 200 characters |
| Event types in `eventTypes` | 50 |
| Length of `authorization` | 2,048 characters |
| Time allowed for a response | 10 seconds |
| Undelivered events listed or sent again by one call | 100 |

The cost of each operation is in [Rate limits](errors-and-limits.md#rate-limits).

## See also

- [Receive events by webhook](../guides/receiving-events-by-webhook.md): write, register, verify and look after an endpoint
- [Events API](events-api.md): the format and types of events, and delivery over a WebSocket connection
- [GraphQL API](graphql-api.md): the operations that manage webhooks
- [GraphQL types](graphql-types.md#webhook): the types those operations use
