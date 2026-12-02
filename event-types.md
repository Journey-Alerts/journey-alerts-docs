# Event Types

Journey Alerts produces an event whenever something worth knowing happens to a
monitored journey: at set points before and during the journey, and when realtime
information changes. The events endpoint delivers the events of your journeys to you
as they happen.

## Subscribing

Events are published on channels. Yours are beneath your **events channel**, which
`apiClient` gives you:

```graphql
{ apiClient { eventsChannel } }
```

```json
{ "data": { "apiClient": { "eventsChannel": "/journeys/0b0f8a52-6c1e-4f43-9a55-3d6f0c1f7a01" } } }
```

Subscribe to one of:

| Channel | You receive |
|---------|-------------|
| `{eventsChannel}/*` | The events of every journey registered with your API keys |
| `{eventsChannel}/{journey}` | One journey's events. `{journey}` is the part of a leg's id before the `|`, which all the legs of a journey share |

These are the only channels a key may subscribe to. You receive events only for
journeys registered with your API keys (see
[Your journeys](api-integration-guide.md#your-journeys)). Every key you hold has the
same events channel.

### Connecting

The events endpoint is a WebSocket, at the events address in the
[README](README.md#endpoints). It is an AWS AppSync Events API, so any client library
for AppSync Events that can send a custom authorization token will work. The protocol
is described in full in
[AWS's documentation](https://docs.aws.amazon.com/appsync/latest/eventapi/event-api-websocket-protocol.html);
in outline:

1. Open the WebSocket with two subprotocols: `aws-appsync-event-ws`, and
   `header-{HEADER}` carrying your key.

   ```
   wss://events.staging-client-api.journey-alerts.com/event/realtime
   ```

   `{HEADER}` is this JSON, base64url-encoded (`-` and `_` in place of `+` and `/`, no
   `=` padding):

   ```json
   { "host": "events.staging-client-api.journey-alerts.com", "Authorization": "Bearer YOUR_API_KEY" }
   ```

2. Send `{"type":"connection_init"}` and wait for `{"type":"connection_ack"}`.

3. Subscribe to a channel, giving the same authorization again. `id` is yours to
   choose, and must be different for each subscription on the connection:

   ```json
   {
     "type": "subscribe",
     "id": "1",
     "channel": "/journeys/0b0f8a52-6c1e-4f43-9a55-3d6f0c1f7a01/*",
     "authorization": { "host": "events.staging-client-api.journey-alerts.com", "Authorization": "Bearer YOUR_API_KEY" }
   }
   ```

   You receive `{"type":"subscribe_success","id":"1"}`, or
   `{"type":"subscribe_error","id":"1","errors":[…]}` if the subscription is refused
   (for example, for a channel that is not yours).

4. Each event then arrives as a message whose `event` is a string containing the event
   as JSON:

   ```json
   { "type": "data", "id": "1", "event": "{\"id\":\"…\",\"source\":\"…\",\"detail-type\":\"legdepart\",\"time\":\"…\",\"detail\":{…}}" }
   ```

5. `{"type":"ka"}` messages are keep-alives, sent once a minute. If none arrives
   within the time given in `connection_ack`, the connection is dead: reconnect and
   subscribe again. Do watch for this. Some networks (VPNs, proxies, mobile
   connections) drop a quiet connection without telling either end, and the missing
   keep-alive is then the only sign. You can use a shorter limit of your own, such as
   two and a half minutes.

6. To stop, send `{"type":"unsubscribe","id":"1"}`.

A connection can carry several subscriptions. It lasts at most 24 hours, after which
you reconnect. Subscribing is all a key can do on this endpoint: it cannot publish.

A working example is in [Example Journey Flow](example-journey-flow.md#step-5-receive-events).

## The event

```json
{
  "id": "f1c2d3e4-…",
  "source": "com.journey-alerts.nowandnext.realtime",
  "detail-type": "legdepart_realtime",
  "time": "2026-12-02T08:41:07Z",
  "detail": {
    "journeyId": "11111111-2222-4333-8444-555555555555|66666666-7777-4888-8999-000000000000",
    "userId": "aaaaaaaa-bbbb-4ccc-8ddd-eeeeeeeeeeee",
    "originDepartureTime": "2026-12-02T09:06:00+00:00",
    "originEstimatedDepartureTime": "2026-12-02T09:18:00+00:00",
    "originDepartureVariation": 12,
    "originCancelled": false,
    "liveLegData": { "additionalData": { "origin": { "platform": "COVNTRY:3" }, "destination": {}, "trip": {} } },
    "trigger": { "journeyId": "11111111-…|66666666-…", "platform": "webchat", "channelId": "my-web-chat", "customData": { "bookingRef": "ABC123", "…": "…" } },
    "_createTriggerEvent": true,
    "…": "…"
  }
}
```

| Field | Description |
|-------|-------------|
| `id` | Unique to the event. Delivery is at least once: use it to discard duplicates |
| `detail-type` | What happened. See the tables below |
| `source` | Which part of the platform produced the event. Informational |
| `time` | When the event was produced |
| `detail` | What the event is about. Its shape depends on the kind of event |

`detail` is one of:

| Kind of event | `detail` |
|---------------|----------|
| About one leg | The leg's [live status](data-models.md#journeystatus) at that moment. `journeyId` is the leg's id, and `trigger` is the leg as it was registered, with its `userId`, `platform`, `channelId` and `customData` |
| `journeycreate`, `journeyupdate` | `journeyId` (the part before the `\|`), `userId`, and `journeyLegs`: the status of each leg of the journey |
| A regular journey's checks | `trigger` (the regular journey), `regularityDateTime` (the occasion), and for an update `journeyStatuses` and `triggerReasons`. See below |

The fields are the ones in [Data Models](data-models.md), with one difference from the
GraphQL API: free-form fields such as `customData` and the parts of `liveLegData` are
JSON objects here, not strings containing JSON.

## Events at set points in a journey

For each, `detail` is the leg's status. Times are approximate.

| `detail-type` | When |
|---------------|------|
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

For each, `detail` is the leg's updated status.

| `detail-type` | When |
|---------------|------|
| `legdepart_realtime` | Before departure: a delay, a platform, or another change to a leg that is next |
| `legdepart_realtime_cancellation` | Before departure: the leg's service is cancelled |
| `legupdate_realtime` | A change to the leg that is under way |
| `legupdate_realtime_cancellation` | The service is cancelled part-way |
| `realtime_update` | Any other realtime change |

To find what changed, compare with the previous status, or read the last entry of
`_updatedDiff`.

## Events about a whole journey

| `detail-type` | When | `detail` carries |
|---------------|------|-----------------|
| `journeycreate` | A journey has been registered | `journeyLegs` |
| `journeyupdate` | A journey's details or notification settings changed | `journeyLegs` |

## Events for regular journeys

Regular journeys are [not switched on yet](api-integration-guide.md#regular-journeys),
so these do not occur yet.

A regular journey is checked ahead of each occasion the user travels.

| `detail-type` | When | `detail` carries |
|---------------|------|------------------|
| `journeyhealthcheck` | Ahead of the journey's usual time, with the state of the services for that occasion | `trigger` (the regular journey), `regularityDateTime` (the occasion) |
| `journeyhealthcheck_update` | Something significant changed after the check | The same, plus `journeyStatuses` (for each possible itinerary, the status of its legs) and `triggerReasons` |

## Delivery

- **At least once.** An event can occasionally arrive twice. Discard by `id`.
- **Only while connected.** Events produced while you are not subscribed are not
  replayed. After reconnecting, read `journeyStatus` on the GraphQL API to catch up.
- **Order is not guaranteed.** Events for a journey nearly always arrive in the order
  they were produced, but two close together can swap. `time`, and `_updated` on a
  status, say which is later.
- **Not every event is a notification.** `_createTriggerEvent` on the status says
  whether the change was one the user is told about.
- New values of `detail-type`, and new fields, may be added. Ignore any you do not
  recognise.
