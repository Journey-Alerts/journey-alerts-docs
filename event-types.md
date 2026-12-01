# Event Types

Journey Alerts produces an event whenever something worth knowing happens to a
monitored journey: at set points before and during the journey, and when realtime
information changes. The `journeyEvents` subscription delivers them to you as they
happen.

## Subscribing

```graphql
subscription ($platform: String!, $channelId: String!) {
  journeyEvents(platform: $platform, channelId: $channelId) {
    id
    source
    detailType
    time
    platform
    channelId
    userId
    journeyId
    journeyStatus {
      journeyId
      tripId
      originDepartureTime
      originEstimatedDepartureTime
      originDepartureVariation
      originCancelled
      destinationEstimatedArrivalTime
      destinationArrivalVariation
      destinationCancelled
      liveLegData { additionalData { origin destination trip } }
      trigger { customData }
      _createTriggerEvent
    }
  }
}
```

- `platform` and `channelId` are required and must be one of your key's channels. You
  receive the events for journeys on that channel.
- Add `journeyId` to receive one journey's events (the part of the id before the `|`
  selects all its legs), or `userId` for one user's.
- Select the fields you want, as in any GraphQL operation. You only receive the fields
  you select.

### Connecting

The subscription runs over a WebSocket at the events address in the
[README](README.md#endpoints). It uses the AWS AppSync real-time protocol, so any
client library that supports AppSync subscriptions will work. The protocol is described
in full in
[AWS's documentation](https://docs.aws.amazon.com/appsync/latest/devguide/real-time-websocket-client.html);
in outline:

1. Open the WebSocket with the subprotocol `graphql-ws`, passing your key in the query
   string:

   ```
   wss://staging-client-api.journey-alerts.com/graphql/realtime?header={HEADER}&payload=e30=
   ```

   `{HEADER}` is the base64 encoding of this JSON, URL-encoded:

   ```json
   { "host": "staging-client-api.journey-alerts.com", "Authorization": "Bearer YOUR_API_KEY" }
   ```

2. Send `{"type":"connection_init"}` and wait for `{"type":"connection_ack"}`.

3. Start the subscription. `data` is a string containing the query and its variables:

   ```json
   {
     "id": "1",
     "type": "start",
     "payload": {
       "data": "{\"query\":\"subscription ($platform: String!, $channelId: String!) { journeyEvents(platform: $platform, channelId: $channelId) { id detailType time journeyId } }\",\"variables\":{\"platform\":\"whatsapp\",\"channelId\":\"YOUR_CHANNEL_ID\"}}",
       "extensions": {
         "authorization": { "host": "staging-client-api.journey-alerts.com", "Authorization": "Bearer YOUR_API_KEY" }
       }
     }
   }
   ```

   You receive `{"type":"start_ack","id":"1"}`, or `{"type":"error",…}` if the
   subscription is refused (for example, for a channel your key may not use).

4. Each event then arrives as:

   ```json
   { "type": "data", "id": "1", "payload": { "data": { "journeyEvents": { "id": "…", "detailType": "legdepart", "…": "…" } } } }
   ```

5. `{"type":"ka"}` messages are keep-alives. If none arrives within the time given in
   `connection_ack`, reconnect and subscribe again.

6. To stop, send `{"type":"stop","id":"1"}`.

A working example is in [Example Journey Flow](example-journey-flow.md#step-5-receive-events).

## The event

| Field | Description |
|-------|-------------|
| `id` | Unique to the event. Delivery is at least once: use it to discard duplicates |
| `detailType` | What happened. See the tables below |
| `source` | Which part of the platform produced the event. Informational |
| `time` | When the event was produced |
| `platform`, `channelId` | The journey's channel |
| `userId` | The user |
| `journeyId` | The leg (`{journey}|{leg}`), or the journey for events about a whole journey |
| `journeyStatus` | For an event about one leg: its [live status](data-models.md#journeystatus) at that moment |
| `journeyLegs` | For `journeycreate` and `journeyupdate`: the status of each leg of the journey |
| `journey`, `regularityDateTime`, `journeyStatuses`, `triggerReasons` | For a regular journey's checks. See below |

## Events at set points in a journey

Each carries the leg's status in `journeyStatus`. Times are approximate.

| `detailType` | When |
|--------------|------|
| `journeysummary` | Two hours before the journey's first departure |
| `journeydepart` | Thirty minutes before the journey's first departure |
| `legdepart` | Five minutes before a leg's expected departure |
| `legdeparted` | A few minutes after a leg departed |
| `journeydeparted_5` | Five minutes after the journey's first leg departed |
| `legupdate` | Every thirty minutes while a leg is under way |
| `legarriving` | Fifteen minutes before a leg's expected arrival |
| `legarrive` | Three minutes before a leg's expected arrival |
| `journeyarrive` | Just after a leg arrived |
| `journeyarrived_2` | Two minutes after the journey's last leg arrived |
| `journeyarrived_10` | Ten minutes after the journey's last leg arrived |

## Events when realtime information changes

Each carries the leg's updated status in `journeyStatus`.

| `detailType` | When |
|--------------|------|
| `legdepart_realtime` | Before departure: a delay, a platform, or another change to a leg that is next |
| `legdepart_realtime_cancellation` | Before departure: the leg's service is cancelled |
| `legupdate_realtime` | A change to the leg that is under way |
| `legupdate_realtime_cancellation` | The service is cancelled part-way |
| `realtime_update` | Any other realtime change |

To find what changed, compare with the previous status, or read the last entry of
`_updatedDiff`.

## Events about a whole journey

| `detailType` | When | Carries |
|--------------|------|---------|
| `journeycreate` | A journey has been registered | `journeyLegs` |
| `journeyupdate` | A journey's details or notification settings changed | `journeyLegs` |

## Events for regular journeys

A regular journey is checked ahead of each occasion the user travels.

| `detailType` | When | Carries |
|--------------|------|---------|
| `journeyhealthcheck` | Ahead of the journey's usual time, with the state of the services for that occasion | `journey` (the regular journey), `regularityDateTime` (the occasion) |
| `journeyhealthcheck_update` | Something significant changed after the check | The same, plus `journeyStatuses` (for each possible itinerary, the status of its legs) and `triggerReasons` |

## Delivery

- **At least once.** An event can occasionally arrive twice. Discard by `id`.
- **Only while connected.** Events produced while you are not subscribed are not
  replayed. After reconnecting, read `journeyStatus` to catch up.
- **Not every event is a notification.** `_createTriggerEvent` on the status says
  whether the change was one the user is told about.
- New values of `detailType` may be added. Ignore any you do not recognise.
