# Examples

Things you can run. All of them need [Node.js](https://nodejs.org/) 22 or later and nothing else, and all of them take your API key from the environment: none has a key written into it.

| Example | What it is | Described in |
|---------|------------|--------------|
| [`ticket-desk/`](ticket-desk/README.md) | **A demo to run in your browser.** A pretend ticket retailer on your own machine: search, sell a ticket, and watch the journey's events arrive, with every request and event shown in full. Works in any region, in test and in production | [Ticket desk](ticket-desk/README.md) |
| [`register-and-follow.mjs`](register-and-follow.mjs) | One script that checks the key, plans a journey, registers it, reads its status and listens for its events | [Step 7: Complete example](../guides/07-complete-example.md) |
| [`events.mjs`](events.mjs) | A client for the Events API that stays connected and prints each event | [Step 5: A complete client](../guides/05-following-a-journey.md#a-complete-client) |
| [`notifications.mjs`](notifications.mjs) | Turns an event into a sentence for a passenger. Run it on the sample events below | [Building notifications from events](../guides/building-notifications.md) |
| [`events/`](events) | Sample events: recordings of real journeys, one that runs late and one that is cancelled, with their identifiers replaced | [About the sample events](../guides/building-notifications.md#about-the-sample-events) |

## Which to start with

| You want to | Use |
|-------------|-----|
| See the whole API working, and look at real requests, responses and events, before writing anything | The [ticket desk](ticket-desk/README.md) |
| Read the shortest complete integration, in one file | [`register-and-follow.mjs`](register-and-follow.mjs) |
| Build the part of your system that receives events | [`events.mjs`](events.mjs) |
| Build the part that tells your users, and test it without waiting for a journey | [`notifications.mjs`](notifications.mjs) and the sample events |
