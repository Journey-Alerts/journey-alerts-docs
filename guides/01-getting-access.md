# Step 1: Getting access

Every request to the API carries an API key. This page explains how to get one, what comes with it, and how to check that it works.

## Ask for a key

API keys are issued by Journey Alerts on request. Write to api-support@journey-alerts.com with:

| What we need | Why |
|--------------|-----|
| Your organisation | So that the key is set up for the right account |
| The email address the key is to be issued against | Every key issued against the same address sees the same journeys. For a system that a team looks after, give a shared, role-based address, not a person's own. See [Keys for a service](running-in-production.md#keys-for-a-service) |
| Which environment you want: test, production, or both | Each environment has its own keys |
| Whether you want Journey Alerts to message your users | It is optional. If you will keep your users informed yourself, from the events, ask for an events-only key. See [Events and messages](02-key-concepts.md#events-and-messages) |
| If you do want messaging, the messaging channels to use | Journey Alerts sends its messages on a channel you provide. See [Platform and channel](02-key-concepts.md#platform-and-channel) |
| Roughly how many requests a minute you expect at your busiest | Each key has a budget of requests for each minute. It can be raised to fit |

You will receive, for each environment:

| What you get | Example | Used for |
|--------------|---------|----------|
| An API key | Begins `ja_test_` (test) or `ja_live_` (production) | The `Authorization` header of every request |
| Your client id | `1234` | Information only. It is returned by `apiClient` |
| One or more platform and channel pairs | `crm` and a channel id for an events-only key. `whatsapp` and a channel id for messaging | The `platform` and `channelId` arguments when you register a journey. A key can only register journeys on the pairs it has been given |

The key is shown to you once and cannot be recovered. If you lose it, ask for a new one.

> **Coming later.** You will be able to create and revoke your own keys by signing in to Journey Alerts. Until then, keys are issued by hand as described here.

## Environments

| | Test | Production |
|---|---|---|
| Keys begin | `ja_test_` | `ja_live_` |
| GraphQL API | `https://staging-client-api.journey-alerts.com/graphql` | `https://client-api.journey-alerts.com/graphql` |
| Journey planner API | `https://planner.staging-client-api.journey-alerts.com/otp/{region}/gtfs/v1` | `https://planner.client-api.journey-alerts.com/otp/{region}/gtfs/v1` |
| Events API | `wss://events.staging-client-api.journey-alerts.com/event/realtime` | `wss://events.client-api.journey-alerts.com/event/realtime` |
| Journeys are monitored | No | Yes |
| Events are produced | No | Yes |
| Users are messaged | No | Only for journeys registered on a messaging platform. Never on the events-only platform, `crm` |

A test key does not work in production, and a production key does not work in test.

**Use the test environment to build your integration.** You can plan journeys, register them, read their status and manage them. Journeys registered there are not monitored, so they produce no events and nobody is messaged.

**Use production to see events.** The test environment cannot show you a delay, a platform or a cancellation arriving, so the first real events you see will be in production. With an events-only key this is safe to do at any time: register a real journey on the `crm` platform, for an identifier of your own, and watch its events arrive. Nobody is messaged. On a messaging platform the user of the journey is messaged, so give your own phone number or address.

To build and test your handling of events before that, use the sample events in [`examples/events/`](../examples/events) ([Building notifications from events](building-notifications.md#about-the-sample-events)).

**To see either environment at work without writing anything**, run the [ticket desk demo](../examples/ticket-desk/README.md) with your key. It registers journeys from a page in your browser, shows their events as they arrive, and plays the sample events when there are no live ones.

## Send the key with every request

Put the key in the `Authorization` header, after the word `Bearer`:

```
Authorization: Bearer YOUR_API_KEY
```

The GraphQL API and the journey planner API both take the key this way. The Events API is a WebSocket, and takes the same key differently: in a subprotocol when you connect, and again in each `subscribe` message. [Step 5](05-following-a-journey.md#3-connect-and-subscribe) shows how.

## Check that your key works

The `apiClient` query describes the key you are using. It is the simplest request there is, so it makes a good first test.

The GraphQL API takes a `POST` request whose body is JSON with two members: `query`, the GraphQL operation as a string, and (when the operation has variables) `variables`.

```bash
curl https://staging-client-api.journey-alerts.com/graphql \
  --header "Authorization: Bearer YOUR_API_KEY" \
  --header "Content-Type: application/json" \
  --data '{"query": "{ apiClient { keyId clientId channels { platform channelId } eventsChannel } }"}'
```

The response for an events-only key:

```json
{
  "data": {
    "apiClient": {
      "keyId": "AbCdEfGhIjKl",
      "clientId": "1234",
      "channels": [
        {
          "platform": "crm",
          "channelId": "YOUR_CHANNEL_ID"
        }
      ],
      "eventsChannel": "/journeys/0b0f8a52-6c1e-4f43-9a55-3d6f0c1f7a01"
    }
  }
}
```

A key that was given a messaging channel differs only in `channels`, which names that platform. For WhatsApp:

```json
{
  "data": {
    "apiClient": {
      "keyId": "AbCdEfGhIjKl",
      "clientId": "1234",
      "channels": [
        {
          "platform": "whatsapp",
          "channelId": "YOUR_CHANNEL_ID"
        }
      ],
      "eventsChannel": "/journeys/0b0f8a52-6c1e-4f43-9a55-3d6f0c1f7a01"
    }
  }
}
```

A key can hold more than one pair, and then `channels` lists each of them.

| Field | Meaning |
|-------|---------|
| `keyId` | The public id of your key. It is not a secret, and is safe to quote when you contact support |
| `clientId` | Your client id |
| `channels` | The platform and channel pairs you may register journeys on |
| `eventsChannel` | Where your journeys' events are published. You will use it in [step 5](05-following-a-journey.md#receiving-events) |

If the key is missing or wrong, the response has HTTP status `401`:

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

## Looking after your key

- **Keep it on your servers.** Never put a key in a mobile app, a web page, or anything else that is sent to a user's device.
- **Keep it out of source control**, tickets and chat. Load it from your secrets store or an environment variable.
- **If a key may have been exposed, tell us straight away.** We will revoke it and issue a new one.
- **A replacement key carries on where the old one left off.** Keys issued against the same address see the same journeys. See [Your journeys](02-key-concepts.md#your-journeys).

## Rate limits

Each key has a budget of requests per minute. If you exceed it, requests are refused until the next minute starts. The budget can be raised: ask your Journey Alerts account manager. The details are in [Errors and limits](../reference/errors-and-limits.md#rate-limits), and planning for volume is in [Running in production](running-in-production.md#higher-volumes).

Next: [Key concepts](02-key-concepts.md)
