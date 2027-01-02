# Receive events by webhook

A webhook is an HTTPS address of your own that Journey Alerts sends your journeys' events to. This page explains how to write an endpoint, register and verify it, test it, and look after it. It is an alternative to holding a connection to the [Events API](05-following-a-journey.md#receive-events) open: the events are the same.

**On this page**

- [Before you begin](#before-you-begin)
- [How a webhook works](#how-a-webhook-works)
- [Write the endpoint](#write-the-endpoint)
- [Register the webhook](#register-the-webhook)
- [Verify the webhook](#verify-the-webhook)
- [Test the webhook](#test-the-webhook)
- [Handle events that were not delivered](#handle-events-that-were-not-delivered)
- [Look after the webhook](#look-after-the-webhook)
  - [Change the signing secret](#change-the-signing-secret)
  - [Replace an API key](#replace-an-api-key)
  - [Move to a new address](#move-to-a-new-address)
- [Best practices](#best-practices)
- [Troubleshooting](#troubleshooting)
- [Next steps](#next-steps)

## Before you begin

You need:

- an API key ([Step 1: Get access](01-getting-access.md))
- a public HTTPS address, on the standard port, with a certificate from a recognised authority

> [!NOTE]
> Journeys are not monitored in the test environment, so no journey events are sent there. You can still register, verify and test a webhook in the test environment, which exercises everything except the content of real events.

## How a webhook works

```mermaid
sequenceDiagram
    participant Y as Your system
    participant G as GraphQL API
    participant W as Your endpoint
    participant J as Journey Alerts

    Y->>G: createWebhook, with your address
    G-->>Y: The webhook's id and its signing secret
    Note over Y,W: Give the endpoint the secret
    Y->>G: verifyWebhook
    G->>W: A signed challenge
    W-->>G: The challenge, given back
    G-->>Y: The webhook is active
    loop For every event of your journeys
        J->>W: The event, signed
        W-->>J: 204
    end
```

A webhook belongs to the integration of the API key that registered it, not to the key. It is sent the events of every journey registered with that integration's keys ([Your journeys](02-key-concepts.md#your-journeys)). An integration can have up to five.

## Write the endpoint

For each request, your endpoint must do the following, in this order:

1. **Check the signature**, using the body exactly as it was received, before it is parsed. Refuse a request whose signature does not match, or whose timestamp is more than a few minutes from the present. See [Signatures](../reference/webhooks.md#signatures).
2. **Answer a verification.** When `detail-type` is `webhook_verification`, respond with status `200` and the challenge.
3. **Ignore a repeat.** The same event can arrive more than once, with the same `id`.
4. **Store the event, and respond with a `2xx` status within 10 seconds.** Do the work the event calls for afterwards, from your own queue.

The signature follows the open [Standard Webhooks](https://www.standardwebhooks.com) format, for which there are libraries in many languages. The following program does it with Node.js alone. It is [`examples/webhook-receiver.mjs`](../examples/webhook-receiver.mjs).

<!-- embed: examples/webhook-receiver.mjs -->
```javascript
// Receives the events of your journeys on a webhook.
//
//   SIGNING_SECRET=YOUR_SIGNING_SECRET node webhook-receiver.mjs
//
// Needs Node.js 22 or later. It listens on http://127.0.0.1:8080. Journey Alerts sends only
// to a public HTTPS address, so put it behind your own web server or load balancer, which
// holds the certificate and passes requests on.

import { createHmac, timingSafeEqual } from "node:crypto";
import { createServer } from "node:http";

const PORT = Number(process.env.PORT ?? 8080);
const TOLERANCE_SECONDS = 5 * 60;      // refuse a request signed longer ago than this
const MAX_BODY_BYTES = 1024 * 1024;

// While you change the secret, give both, with a comma between them.
const secrets = (process.env.SIGNING_SECRET ?? "").split(",").filter(Boolean);
if (secrets.length === 0 || !secrets.every((secret) => secret.startsWith("whsec_"))) {
  console.error("Set SIGNING_SECRET to your webhook's signing secret. It begins whsec_.");
  process.exit(1);
}

/** Whether the request came from Journey Alerts, was not changed, and is recent. */
function isGenuine(headers, body) {
  const id = headers["webhook-id"];
  const timestamp = headers["webhook-timestamp"];
  const signatures = headers["webhook-signature"];
  if (!id || !timestamp || !signatures) return false;
  if (!(Math.abs(Date.now() / 1000 - Number(timestamp)) <= TOLERANCE_SECONDS)) return false;

  // There can be several signatures, with a space between them. One match is enough.
  const received = signatures.split(" ").filter((s) => s.startsWith("v1,")).map((s) => Buffer.from(s.slice(3), "base64"));
  return secrets.some((secret) => {
    const key = Buffer.from(secret.slice("whsec_".length), "base64");
    const expected = createHmac("sha256", key).update(`${id}.${timestamp}.`).update(body).digest();
    return received.some((signature) => signature.length === expected.length && timingSafeEqual(signature, expected));
  });
}

/** The request's body, exactly as it was sent. The signature is of these bytes. */
async function readBody(request) {
  const chunks = [];
  let size = 0;
  for await (const chunk of request) {
    size += chunk.length;
    if (size > MAX_BODY_BYTES) throw new Error("The body is too large.");
    chunks.push(chunk);
  }
  return Buffer.concat(chunks);
}

const seen = new Set();                // ids of the events already taken

/** Replace this with code that puts the event on a queue of your own. */
async function takeEvent(event) {
  console.log(`${event.time}  ${event["detail-type"]}  ${event.detail.journeyId ?? event.detail.trigger?.journeyId ?? ""}`);
}

createServer(async (request, response) => {
  try {
    if (request.method !== "POST") return response.writeHead(405).end();
    const body = await readBody(request);
    if (!isGenuine(request.headers, body)) return response.writeHead(401).end();
    const event = JSON.parse(body);

    // Sent by verifyWebhook. Give the challenge back to show that the address is yours.
    if (event["detail-type"] === "webhook_verification") {
      response.writeHead(200, { "Content-Type": "application/json" });
      return response.end(JSON.stringify({ challenge: event.detail.challenge }));
    }

    // The same event can arrive more than once.
    if (!seen.has(event.id)) {
      await takeEvent(event);
      seen.add(event.id);
    }
    response.writeHead(204).end();
  } catch (error) {
    // Any status but 2xx asks for the event to be sent again.
    console.error("Not taken:", error.message);
    if (!response.headersSent) response.writeHead(500).end();
  }
}).listen(PORT, "127.0.0.1", () => console.log(`Listening on http://127.0.0.1:${PORT}`));
```

## Register the webhook

```graphql
mutation ($url: String!, $description: String, $eventTypes: [String!]) {
  createWebhook(url: $url, description: $description, eventTypes: $eventTypes) {
    signingSecret
    webhook {
      webhookId
      status
    }
  }
}
```

```json
{
  "url": "https://hooks.example.com/journey-alerts",
  "description": "Live alerts",
  "eventTypes": ["journeyhealthcheck", "journeyhealthcheck_update"]
}
```

Leave `eventTypes` out to receive every type of event. The types are listed in [Event types](../reference/events-api.md#event-types).

```json
{
  "data": {
    "createWebhook": {
      "signingSecret": "whsec_YOUR_SIGNING_SECRET",
      "webhook": {
        "webhookId": "wh_1f2e3d4c5b6a79880a1b2c3d",
        "status": "PENDING"
      }
    }
  }
}
```

> [!IMPORTANT]
> The signing secret is shown once. Store it with your other secrets, and give it to your endpoint before you continue.

If your endpoint, or something in front of it, needs an `Authorization` header, give its whole value as `authorization`, for example `Bearer` and a token of your own. Journey Alerts sends it with every request and never shows it again. It is an addition to the signature, not a replacement for it.

## Verify the webhook

Verification shows that the address is yours. Nothing else is sent to it until then.

```graphql
mutation ($webhookId: ID!) {
  verifyWebhook(webhookId: $webhookId) {
    succeeded
    problem
    statusCode
    webhook {
      status
    }
  }
}
```

```json
{ "webhookId": "wh_1f2e3d4c5b6a79880a1b2c3d" }
```

```json
{
  "data": {
    "verifyWebhook": {
      "succeeded": true,
      "problem": null,
      "statusCode": 200,
      "webhook": {
        "status": "ACTIVE"
      }
    }
  }
}
```

When `succeeded` is `false`, `problem` says why ([WebhookProblem](../reference/graphql-types.md#webhookproblem)). Correct it and verify again, as often as you need to.

An active webhook begins to receive events within a minute. It is not sent events from before that.

## Test the webhook

`testWebhook` sends one event of the type `webhook_test`, and reports how your endpoint answered:

```graphql
mutation ($webhookId: ID!) {
  testWebhook(webhookId: $webhookId) {
    succeeded
    problem
    statusCode
    durationMs
  }
}
```

To test how you handle real events, feed the [sample events](../examples/events) to your own code: a webhook delivers events in exactly that form.

## Handle events that were not delivered

When your endpoint does not take an event, Journey Alerts tries again for 60 seconds, waiting longer each time. An event that is still not taken is kept for 24 hours, and you can ask for it again.

List what was not delivered:

```graphql
query ($webhookId: ID!) {
  undeliveredEvents(webhookId: $webhookId) {
    events {
      eventId
      eventType
      journeyId
      time
      problem
      statusCode
    }
    nextToken
  }
}
```

Then ask for all of it, or for the events you name in `eventIds`:

```graphql
mutation ($webhookId: ID!) {
  redeliverEvents(webhookId: $webhookId) {
    queued
    more
  }
}
```

Up to 100 events are sent for each call. Repeat it while `more` is `true`. An event that is sent again has its original `id` and `time`, so check `time` before you tell a user about it: a delay from three hours ago is no longer news.

If you have a Journey Alerts login with access to API keys, you can also see how many events each webhook took and did not take, and why, under **Usage** ([See how your keys are used](running-in-production.md#see-how-your-keys-are-used)).

For a gap of more than 24 hours, read each journey's status instead ([Catch up on missed events](05-following-a-journey.md#catch-up-on-missed-events)).

## Look after the webhook

Journey Alerts emails the integration's contact whenever a webhook is created, verified, changed, paused or deleted. An email about a change that you did not make can mean that somebody else has your key: contact Journey Alerts at once.

A webhook is **paused**, and sent nothing, in these cases:

| `pausedReason` | Cause |
|----------------|-------|
| `REQUESTED` | You called `pauseWebhook` |
| `ENDPOINT_FAILING` | No event could be delivered for 24 hours, and at least ten were tried |
| `ENDPOINT_GONE` | Your endpoint answered `410` |
| `KEY_NOT_VALID` | The API key that the webhook depends on was revoked, or has expired |

To resume it, call `verifyWebhook`. Events produced while a webhook is paused are not kept for it.

### Change the signing secret

1. Call `rotateWebhookSecret`. It returns a new secret, and for the next 24 hours every request is signed with both.
2. Give your endpoint the new secret.

If the old secret may be known to somebody else, set `expirePrevious` to `true`. The old secret then stops signing at once, and your endpoint refuses requests until it has the new one.

### Replace an API key

A webhook depends on the key that last verified it, and on any key that has since changed its address or its signing secret. Before an old key is revoked, call `verifyWebhook` with the new key. The webhook then depends on the new key alone, and delivery is not interrupted.

### Move to a new address

`updateWebhook` with a new `url` stops delivery until the new address is verified. To move with no gap, register the new address as a second webhook, verify it, and then delete the first. While both are active, each event goes to both: ignore the second copy by its `id`.

## Best practices

- **Take events quickly.** Put each one on a queue of your own and respond. An endpoint that does its work first is more likely to run out of time and be sent the event again.
- **Respond with an error when you could not store an event.** A `2xx` status says that you have it, and it is not sent again.
- **Compare signatures in constant time**, and never log the signing secret.
- **Do not depend on the order of events.** Two events can arrive in the opposite order. `time`, and `_updated` in a status, show which is later.
- **Do not restrict requests by address.** The addresses that requests come from can change. The signature is what shows that a request is genuine.

## Troubleshooting

| Symptom | Cause | Resolution |
|---------|-------|------------|
| `verifyWebhook` reports `WRONG_CHALLENGE` | The endpoint answered `2xx`, but not with the challenge | Respond with JSON whose `challenge` member is the value of `detail.challenge` |
| `verifyWebhook` reports `ANSWERED_WITH_ERROR` with status `301` or `302` | The address redirects. Redirects are not followed | Register the address that it redirects to |
| `verifyWebhook` reports `ADDRESS_NOT_ALLOWED` | The host name leads to a private address | Use a host name that is public |
| `verifyWebhook` reports `CERTIFICATE_NOT_VALID` | The certificate has expired, is for another name, is self-signed, or its chain is incomplete | Install a complete certificate from a recognised authority |
| Every signature fails | The body was parsed and written out again before it was checked | Calculate the signature from the bytes that were received |
| Every signature fails | The secret was used as text | Remove `whsec_`, and decode the rest from base64 |
| The webhook is active but receives nothing | No journey of yours is being monitored, or `eventTypes` leaves out the types that were produced | Call `testWebhook`. Check `eventTypes`, and check a journey with `journeyStatus` |

## Next steps

- [Build notifications from events](building-notifications.md): decide which events to forward to your users, and what to say.
- [Webhooks reference](../reference/webhooks.md): the form of each request, signatures, retries and limits.
- [Run in production](running-in-production.md): API keys, reliable delivery and the go-live checklist.
