# Run in production

This page describes what to plan for once your integration works: API keys for a production service, reliable event delivery, higher volumes and coverage. It ends with a checklist to complete before you go live.

**On this page**

- [API keys for a production service](#api-keys-for-a-production-service)
- [Reliable event delivery](#reliable-event-delivery)
  - [Keep the subscriber small](#keep-the-subscriber-small)
  - [Run more than one subscriber](#run-more-than-one-subscriber)
  - [Catch up after a gap](#catch-up-after-a-gap)
  - [Webhooks](#webhooks)
- [See how your keys are used](#see-how-your-keys-are-used)
- [Higher volumes and event delivery options](#higher-volumes-and-event-delivery-options)
- [Coverage](#coverage)
- [Go-live checklist](#go-live-checklist)
- [Next steps](#next-steps)

## API keys for a production service

Each API key belongs to an integration, and all of an integration's keys can do the same, see the same journeys and have the same events channel ([Your journeys](02-key-concepts.md#your-journeys)). What they can do is set on the integration, not on each key. Use one integration for each system that you connect, and give each part of the system that needs a key one of its own, with a name that says what uses it. You can then replace or revoke one without disturbing the others.

If you have a Journey Alerts login with access to API keys, you manage your keys yourself, under **Client API**. Otherwise, ask Journey Alerts support (api-support@journey-alerts.com).

| Action | Effect | When to use it |
|--------|--------|----------------|
| Extend | The key expires later, or never. The key itself does not change, so your systems do not have to either. A key that has expired works again | The key is about to expire, and nobody else can have seen it |
| Replace | You receive a new key that can do the same. Both work until you revoke the old one | You change your keys regularly, or a key may have been exposed |
| Revoke | The key stops working, for good | You have replaced the key, or no longer need it |
| Delete | A revoked key is no longer shown. Its usage still counts in the integration's totals | You no longer want to see the key |

A key that has an expiry date is refused from that moment, with the same response as a key that is not valid ([Authentication failures](../reference/errors-and-limits.md#authentication-failures)). Keep a note of the date, and extend or replace the key before it.

To change what your keys can do, for example to add a messaging platform or raise the budget, ask Journey Alerts to change the integration. The change reaches every key within five minutes, and the keys themselves stay the same.

To rotate a key, replace it, move your systems over to the new one, and then revoke the old one. If you use a webhook, verify it with the new key before the old one is revoked, or it is paused ([Replace an API key](receiving-events-by-webhook.md#replace-an-api-key)).

A revoked key stops working within a few minutes. An Events API connection that the key already has open can continue to receive events until that connection closes, which happens within 24 hours.

## Reliable event delivery

The Events API is a live stream. It does not store events for you, and it does not retry delivery. Keeping events is the responsibility of your own system.

The following diagram shows the arrangement that this section describes.

```mermaid
flowchart LR
    JA[Events API] -- WebSocket --> S1[Subscriber]
    JA -- WebSocket --> S2[Second subscriber,<br/>optional]
    S1 --> Q[(Your queue)]
    S2 --> Q
    Q --> W[Your workers:<br/>ignore repeats by event id,<br/>then send notifications]
    G[GraphQL API<br/>journeyStatus] -. "catch up after a gap" .-> W
```

### Keep the subscriber small

Run a small process whose only task is to stay connected and pass each event to a queue of your own. Do the processing, such as sending notifications, from that queue. A slow or failing notification then never holds up the connection, and restarting your workers loses nothing.

If you start from [`examples/events.mjs`](../examples/events.mjs), replace the code that handles each event with code that passes the event to your queue:

```javascript
// Called for every event that arrives. `queue` is your own: a message queue,
// a database table, whatever your system already uses.
async function handle(event) {
  await queue.send({ id: event.id, body: JSON.stringify(event) });
}
```

Leave the decisions to the workers that read the queue. In particular, ignore repeated events there, by event `id`, because the workers can share the record of which events have been handled.

### Run more than one subscriber

Every connection that subscribes to a channel receives every event on that channel. Events are not distributed between connections.

Two subscribers in different locations therefore give you cover if one fails: each receives every event, and your workers ignore the second copy of each event by its `id`. The subscribers do not divide the work between them.

### Catch up after a gap

If every subscriber was disconnected for a time, the events produced during that time were not delivered. They are not lost, because each leg's status keeps its history. For each journey that was in progress, read `journeyStatus` and replay the history entries that you have not handled ([Catch up on missed events](05-following-a-journey.md#catch-up-on-missed-events)).

To know which journeys to check, keep your own record of the journeys that you have registered and when each one runs. A journey needs checking if the gap fell within the period from two hours before its first departure to shortly after its last arrival.

Reading one journey's status costs 1 from your key's budget, so you can catch up a few hundred journeys within a default budget in a few minutes ([Rate limits](../reference/errors-and-limits.md#rate-limits)).

### Webhooks

Instead of holding a connection open, you can have events sent to an HTTPS address of yours. An event that your endpoint does not take is sent again for 60 seconds, and then kept for 24 hours for you to ask for. This suits a system that already runs a web service, and one that cannot keep a process connected. See [Receive events by webhook](receiving-events-by-webhook.md).

You can use a webhook and the Events API together. Each receives every event, so ignore the second copy by its `id`.

## See how your keys are used

If you have a Journey Alerts login with access to API keys, open **Client API** and choose **Usage**. For an integration, or for one of its keys, it shows each day's requests by type, how many failed and why, how long they took, the journeys registered and the events produced. It also shows each webhook: how many events it took, by type, how many it did not take, and why. A webhook is counted for the key that it was last verified with. Keys that have been revoked are included. Those that have been deleted are counted together, without their names.

Use it to see which system a key belongs to before you revoke it, to notice requests that have begun to fail, and to compare your busiest days with your budget. Requests refused because the key was not valid are not counted. Recording began on 31 December 2026.

## Higher volumes and event delivery options

Your Journey Alerts account manager can arrange either of the following options.

| Option | Description | When to ask |
|--------|-------------|-------------|
| A larger budget | Each API key has a budget of requests for each minute: 120 unless a different figure was agreed. The budget can be raised | When your peak rate of registrations does not fit within the budget. A registration costs 3, so the default budget allows 40 registrations a minute. Say what peak you expect, for example the busiest minute of ticket sales |
| Delivery to an event bus | Instead of over a WebSocket connection, your events are delivered to an event bus in your own AWS account, through [Amazon EventBridge's partner integrations](https://aws.amazon.com/eventbridge/integrations/). You then route them to queues and functions with rules of your own | When you want delivery that does not depend on a connection that you keep open, or when you already run on AWS |

For how requests are counted, see [Rate limits](../reference/errors-and-limits.md#rate-limits).

## Coverage

The regions that are covered, the kinds of transport within them, and the amount of live information available for each all vary, and they grow over time. Ask your account manager what is covered for the services that you sell.

Whatever the coverage, check each journey after you register it: read `journeyStatus` and confirm that `tripId` is set ([Check that the right service is followed](04-registering-a-journey.md#check-that-the-right-service-is-followed)). A leg with no `tripId` has no service to follow, and produces no events.

## Go-live checklist

Before you go live, confirm each of the following:

- [ ] API keys are held in your secrets store, and you know when each one expires
- [ ] The subscriber reconnects when the connection closes and when the keep-alives stop ([Keep the connection alive](../reference/events-api.md#keep-the-connection-alive))
- [ ] Events go to a queue of your own before anything else is done with them
- [ ] If you use a webhook, its endpoint checks the signature and timestamp of every request, and responds before it does any other work
- [ ] Repeated events are ignored, by `id`
- [ ] After every registration, `tripId` and the departure time in `journeyStatus` are checked
- [ ] Journeys registered more than a few days ahead are confirmed with the journey planner API again before travel ([A journey registered well ahead](04-registering-a-journey.md#a-journey-registered-well-ahead))
- [ ] A cancellation is passed on at once, whichever event brings it, including `realtime_update`
- [ ] A changed or refunded booking removes the journey ([Change a one-off journey](06-managing-journeys.md#change-a-one-off-journey))
- [ ] Your code that reads events ignores event types and fields that it does not recognise
- [ ] Your expected peak fits your key's budget
- [ ] You have asked your account manager how long journeys and their events are kept, and who is the data controller for the user identifiers you send as `userChannelId`

## Next steps

- [API reference](../reference/README.md): look up every operation, type, event, error and limit of the API.
- [Examples](../examples/README.md): run the example programs, including the event subscriber in `examples/events.mjs`.
- [Errors and limits](../reference/errors-and-limits.md): check the rate limits and size limits that apply to your expected volume.
