# Journey Alerts Client API

Documentation for developers integrating with the Journey Alerts platform.

With an API key you can:

- plan journeys with realtime information, in Great Britain, France and Germany
- register a journey for one of your users, so that Journey Alerts monitors it and
  keeps the user informed on your messaging channel
- read a journey's live status
- mute or delete a journey, and opt a user out
- receive the journey's events as they happen

**Status: beta.** The test environment is live. Production is not yet available.
Regular journeys (the same journey on chosen days of the week) are documented but not
yet switched on.

## Endpoints

| | Test | Production |
|---|---|---|
| GraphQL API | `https://staging-client-api.journey-alerts.com/graphql` | `https://client-api.journey-alerts.com/graphql` (not yet available) |
| Events (WebSocket) | `wss://events.staging-client-api.journey-alerts.com/event/realtime` | `wss://events.client-api.journey-alerts.com/event/realtime` (not yet available) |
| Journey planner | `https://planner.staging-client-api.journey-alerts.com/otp/{region}/gtfs/v1` | `https://planner.client-api.journey-alerts.com/otp/{region}/gtfs/v1` (not yet available) |

Every request carries your API key:

```
Authorization: Bearer YOUR_API_KEY
```

Check that a key works:

```bash
curl https://staging-client-api.journey-alerts.com/graphql \
  -H "Authorization: Bearer $API_KEY" \
  -H "Content-Type: application/json" \
  -d '{"query":"{ apiClient { keyId clientId channels { platform channelId } eventsChannel } }"}'
```

## Documentation

- [API Integration Guide](api-integration-guide.md): authentication, concepts and every operation
- [Integration Flow Diagram](integration-flow-diagram.md): the three ways to integrate, at a glance
- [Example Journey Flow](example-journey-flow.md): a worked example from plan to events
- [Data Models](data-models.md): the fields of every type
- [Event Types](event-types.md): the events, and how to receive them

The GraphQL schema itself can be read from the API by introspection, with any GraphQL
tool, using your key.

## Support

For help with an integration, or to request an API key, contact
api-support@journey-alerts.com.

Last updated: December 2026
