# Running in production

What to plan for once your integration works: keys for a service, receiving events without losing any, volume, and coverage.

## Keys for a service

A key is issued against an email address, and every key issued against the same address sees the same journeys and has the same events channel ([Your journeys](02-key-concepts.md#your-journeys)).

For a system that several people look after, **ask for your keys to be issued against a shared, role-based address**, such as the mailbox of the team that runs the integration, not a person's own address. Then:

- everyone on the team works with the same journeys
- nothing changes when somebody joins or leaves
- a key can be replaced without losing sight of the journeys the old one registered

To rotate a key, ask for a new one against the same address, move your systems over to it, then ask for the old one to be revoked. Both work in the meantime.

A revoked key stops working within a few minutes. An Events API connection that it already has open can carry on receiving events until that connection closes, which is within 24 hours.

## Receiving events without losing any

The Events API is a live stream. It does not store events for you, and it does not retry. Holding on to events is the job of your own system.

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

Run a small process whose only job is to stay connected and hand each event to a queue of your own. Do the real work, such as sending notifications, from that queue. A slow or failing notification then never holds up the connection, and a restart of your workers loses nothing.

Starting from [`examples/events.mjs`](../examples/events.mjs), that means replacing what is done with each event:

```javascript
// Called for every event that arrives. `queue` is your own: a message queue,
// a database table, whatever your system already uses.
async function handle(event) {
  await queue.send({ id: event.id, body: JSON.stringify(event) });
}
```

Leave the decisions to the workers that read the queue. In particular, ignore repeats there, by event `id`, where the record of what has been handled can be shared.

### Run more than one subscriber if you need to

Every connection that subscribes to a channel receives every event on it. Events are not shared out between connections.

So two subscribers, in different places, give you cover if one fails: each receives everything, and your workers ignore the second copy of each event by its `id`. They do not split the work between them.

### Catch up after a gap

If every subscriber was disconnected for a time, the events produced meanwhile were not delivered. They are not lost: each leg's status keeps its history. For each journey that was under way, read `journeyStatus` and replay the entries you have not handled ([Catching up on missed events](05-following-a-journey.md#catching-up-on-missed-events)).

To know which journeys to check, keep your own record of the journeys you have registered and when each one runs. A journey needs checking if the gap fell between two hours before its first departure and a little after its last arrival.

Reading one journey's status costs 1 from your key's budget, so catching up a few hundred journeys fits within a default budget in a few minutes ([Rate limits](../reference/errors-and-limits.md#rate-limits)).

### There are no webhooks

Journey Alerts does not call an address of yours with events. Events are delivered over the WebSocket connection that you open, or to an event bus as described next.

## Higher volumes

Two things can be arranged through your Journey Alerts account manager.

| | What it is | When to ask |
|---|---|---|
| **A larger budget** | Each key has a budget of requests for each minute: 120 unless a different figure was agreed. It can be raised | When your peak rate of registrations will not fit. A registration costs 3, so the default allows 40 a minute. Say what peak you expect, for example the busiest minute of ticket sales |
| **Delivery to an event bus** | Instead of a WebSocket, your events are delivered to an event bus in your own AWS account, through [Amazon EventBridge's partner integrations](https://aws.amazon.com/eventbridge/integrations/). You then route them to queues and functions with rules of your own | When you want delivery that does not depend on a connection you keep open, or you already run on AWS |

How requests are counted is in [Rate limits](../reference/errors-and-limits.md#rate-limits).

## Coverage

Which regions are covered, which kinds of transport within them, and how much live information each has, all vary, and they grow over time. Ask your account manager what is covered for the services you sell.

Whatever the coverage, check each journey after you register it: read `journeyStatus` and confirm that `tripId` is set ([Checking that the right service is followed](04-registering-a-journey.md#checking-that-the-right-service-is-followed)). A leg with no `tripId` has no service to follow, and will produce no events.

## Before you go live

- [ ] Keys are issued against a role-based address, and are held in your secrets store
- [ ] The subscriber reconnects when the connection closes and when the keep-alives stop ([Keeping the connection alive](../reference/events-api.md#keeping-the-connection-alive))
- [ ] Events go to a queue of your own before anything else is done with them
- [ ] Repeated events are ignored, by `id`
- [ ] After every registration, `tripId` and the departure time in `journeyStatus` are checked
- [ ] Journeys registered more than a few days ahead are confirmed with the planner again before travel ([A journey registered well ahead](04-registering-a-journey.md#a-journey-registered-well-ahead))
- [ ] A cancellation is passed on at once, whichever event brings it, including `realtime_update`
- [ ] A changed or refunded booking removes the journey ([Changing a one-off journey](06-managing-journeys.md#changing-a-one-off-journey))
- [ ] Your reader ignores event types and fields it does not recognise
- [ ] Your expected peak fits your key's budget
- [ ] You have asked your account manager how long journeys and their events are kept, and who is the data controller for the user identifiers you send as `userChannelId`
