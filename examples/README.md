# Examples

Programs you can run against the Journey Alerts Client API, and sample events to test with. Each program needs [Node.js](https://nodejs.org/) 22 or later and nothing else, and each reads your API key from its environment: none contains a key.

**On this page**

- [Available examples](#available-examples)
- [Choose an example](#choose-an-example)
- [Next steps](#next-steps)

## Available examples

| Example | Description | Documentation |
|---------|-------------|---------------|
| [`ticket-desk/`](ticket-desk/README.md) | A web application for your own machine that simulates a ticket retailer: search, sell a ticket, and watch the journey's events arrive, with each request and event shown in full. Works in every region, in the test environment and in production | [Ticket desk demo](ticket-desk/README.md) |
| [`register-and-follow.mjs`](register-and-follow.mjs) | Checks the key, plans a journey, registers it, reads its status, and receives its events | [Step 7: Run the complete example](../guides/07-complete-example.md) |
| [`webhook-receiver.mjs`](webhook-receiver.mjs) | Receives events at an address of your own, and checks that each is genuine | [Write the endpoint](../guides/receiving-events-by-webhook.md#write-the-endpoint) |
| [`events.mjs`](events.mjs) | Connects to the Events API, stays connected, and prints each event | [A complete client](../guides/05-following-a-journey.md#a-complete-client) |
| [`notifications.mjs`](notifications.mjs) | Turns an event into a sentence for a passenger. Runs on the sample events without a network connection | [Build notifications from events](../guides/building-notifications.md) |
| [`events/`](events) | Sample events: recordings of two real journeys, one delayed and one cancelled, with their identifiers replaced, and the events of one day of a regular journey | [Sample events](../guides/building-notifications.md#sample-events) |

## Choose an example

| Goal | Example |
|------|---------|
| See the whole API working, and inspect real requests, responses and events, before writing code | [Ticket desk demo](ticket-desk/README.md) |
| Read the shortest complete integration, in one file | [`register-and-follow.mjs`](register-and-follow.mjs) |
| Build the part of your system that receives events | [`events.mjs`](events.mjs) |
| Build and test the part that informs your users, without registering a journey | [`notifications.mjs`](notifications.mjs) with the [sample events](events) |

## Next steps

- [Integration guide](../guides/README.md): the step-by-step explanation behind these programs.
- [API reference](../reference/README.md): every operation, type, event and error.
