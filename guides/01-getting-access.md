# Step 1: Get access

Every request to the API carries an API key. This page explains how to request a key, what is issued with it, and how to check that it works.

**On this page**

- [Ask for a key](#ask-for-a-key)
- [Environments](#environments)
  - [Build in the test environment](#build-in-the-test-environment)
  - [See events in production](#see-events-in-production)
  - [Try the API without writing code](#try-the-api-without-writing-code)
- [Send the key with every request](#send-the-key-with-every-request)
- [Check that your key works](#check-that-your-key-works)
- [Keep your key secure](#keep-your-key-secure)
- [Rate limits](#rate-limits)
- [Next steps](#next-steps)

## Ask for a key

API keys are issued for an **integration**: one system that you connect to Journey Alerts, such as an app or a call centre. Journey Alerts sets each integration up for you, including what it is for. All of its keys can do the same.

| An integration for | Its keys can | Platforms |
|--------------------|--------------|-----------|
| The journey planner only | Plan journeys and look up stops | None |
| The journey planner and events | Also register journeys, and receive their events | `crm`, always. Journeys registered on it produce events, and nobody is messaged |
| The journey planner, events and messaging | Also have Journey Alerts message your users | `crm`, and the messaging platforms you use, such as `whatsapp` |

If you have a Journey Alerts login with access to API keys, you can then issue your own: sign in, open **Client API**, choose the test or the production environment, and issue a key for your integration. You can also extend, replace, revoke and delete its keys there. See [API keys for a production service](running-in-production.md#api-keys-for-a-production-service).

To have an integration set up, or if you do not have a login, write to api-support@journey-alerts.com with the following information:

| Information to provide | Reason |
|------------------------|--------|
| Your organisation | So that the key is set up for the right account |
| What the integration is | Its name tells your integrations apart. All of its keys see the same journeys, and the keys of your other integrations do not. See [Your journeys](02-key-concepts.md#your-journeys) |
| A contact email address | Journey Alerts writes to it when a webhook of the integration changes. Give a shared, role-based address, not a personal one |
| The environment you need: test, production, or both | Each environment has its own keys |
| What the integration is for | One of the three in the table above. If you keep your users informed yourself, from the events, you do not need messaging. See [Events and messages](02-key-concepts.md#events-and-messages). If you only want to plan journeys, see [Journey planner](../journey-planner/README.md) |
| If you want messaging, the messaging channels to use | Journey Alerts sends its messages on a channel that you provide. See [Platform and channel](02-key-concepts.md#platform-and-channel) |
| The approximate number of requests a minute that you expect at your busiest | Each key has a budget of requests for each minute. Journey Alerts can raise it to fit |

For each environment, you receive:

| Item | Example | Used for |
|------|---------|----------|
| An API key | Begins `ja_test_` (test) or `ja_live_` (production) | The `Authorization` header of every request |
| Your client id | `1234` | Information only. `apiClient` returns it |
| One or more platform and channel pairs, unless the integration is for the journey planner only | `crm` and a channel id, for events only. `whatsapp` and a channel id, for messaging | The `platform` and `channelId` arguments when you register a journey. A key can register journeys only on the pairs that its integration has |

Journey Alerts shows you the key once, and cannot recover it. If you lose it, replace it under **Client API**, or ask for a new one.

## Environments

| Property | Test | Production |
|----------|------|------------|
| Keys begin | `ja_test_` | `ja_live_` |
| GraphQL API | `https://staging-client-api.journey-alerts.com/graphql` | `https://client-api.journey-alerts.com/graphql` |
| Journey planner API | `https://planner.staging-client-api.journey-alerts.com/otp/{region}/gtfs/v1` | `https://planner.client-api.journey-alerts.com/otp/{region}/gtfs/v1` |
| Events API | `wss://events.staging-client-api.journey-alerts.com/event/realtime` | `wss://events.client-api.journey-alerts.com/event/realtime` |
| Journeys are monitored | No | Yes |
| Events are produced | No | Yes |
| Users are messaged | No | Only for journeys registered on a messaging platform. Never on the events-only platform, `crm` |

A test key does not work in production, and a production key does not work in test.

### Build in the test environment

Use the test environment to build your integration. In it, you can plan journeys, register them, read their status and manage them. Journeys registered in the test environment are not monitored, so they produce no events and nobody is messaged.

### See events in production

Use the production environment to see events. The test environment cannot show you a delay, a platform or a cancellation arriving, so the first real events you see are in production.

With an events-only key, you can do this safely at any time: register a real journey on the `crm` platform, for an identifier of your own, and watch its events arrive. Nobody is messaged. On a messaging platform, Journey Alerts messages the user of the journey, so give your own phone number or address.

To build and test your handling of events before then, use the sample events in [`examples/events/`](../examples/events) (see [Build notifications from events](building-notifications.md#sample-events)).

### Try the API without writing code

To see either environment at work without writing any code, run the [ticket desk demo](../examples/ticket-desk/README.md) with your key. It registers journeys from a page in your browser, shows their events as they arrive, and plays the sample events when there are no live ones.

## Send the key with every request

Put the key in the `Authorization` header, after the word `Bearer`:

```text
Authorization: Bearer YOUR_API_KEY
```

Write `Bearer` exactly as shown, with a capital B, followed by one space. The GraphQL API and the journey planner API both take the key in this way. The Events API is a WebSocket, and takes the same key differently: in a subprotocol when you connect, and again in each `subscribe` message. [Step 5](05-following-a-journey.md#3-connect-and-subscribe) shows how.

## Check that your key works

The `apiClient` query describes the key that you are using. It is the simplest request that the API accepts, which makes it a good first test.

The GraphQL API takes a `POST` request whose body is JSON with two members: `query`, the GraphQL operation as a string, and, when the operation has variables, `variables`.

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

For an integration that also has a messaging channel, `channels` lists that as well. With WhatsApp:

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
        },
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

When the integration has more than one pair, `channels` lists each of them, in no particular order. **Choose the pair by its `platform`**: `crm` for events only, or a messaging platform for a user who is to be messaged. For a planner-only key, `channels` is an empty list.

If Journey Alerts changes what your integration can do, the change reaches all of its keys within five minutes. You do not need new ones.

| Field | Meaning |
|-------|---------|
| `keyId` | The public id of your key. It is not a secret, and is safe to quote when you contact support |
| `clientId` | Your client id |
| `channels` | The platform and channel pairs that you may register journeys on |
| `eventsChannel` | Where your journeys' events are published. You use it in [step 5](05-following-a-journey.md#receive-events) |

If the key is missing or incorrect, the response has the HTTP status `401`:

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

## Keep your key secure

- **Keep the key on your servers.** Never put a key in a mobile app, a web page, or anything else that is sent to a user's device.
- **Keep the key out of source control**, tickets and chat. Load it from your secrets store or from an environment variable.
- **If a key may have been exposed, replace it and revoke it straight away**, in Client API if you have a login, or by contacting Journey Alerts support (api-support@journey-alerts.com).
- **A replacement key continues where the old one left off.** Keys of the same integration see the same journeys. See [Your journeys](02-key-concepts.md#your-journeys).

## Rate limits

Each key has a budget of requests per minute. If you exceed it, Journey Alerts refuses your requests until the next minute starts. The budget can be raised: ask your Journey Alerts account manager. The details are in [Errors and limits](../reference/errors-and-limits.md#rate-limits), and planning for higher volumes is described in [Run in production](running-in-production.md#higher-volumes-and-event-delivery-options).

## Next steps

- [Step 2: Key concepts](02-key-concepts.md): the terms and ideas that the rest of the guides use.
- [Journey planner](../journey-planner/README.md): the page to read next if you only want to plan journeys.
- [Errors and limits](../reference/errors-and-limits.md): the errors on each endpoint, and the limits on requests.
- [Run in production](running-in-production.md): keys for a service, and planning for higher volumes.
