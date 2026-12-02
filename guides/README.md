# Integration guide

This guide takes you from having no access to a working integration. Each step is a page of its own, with complete requests and responses that you can copy.

| Step | Page | What you will do |
|------|------|------------------|
| 1 | [Getting access](01-getting-access.md) | Get an API key and make your first request |
| 2 | [Key concepts](02-key-concepts.md) | Learn the handful of terms the rest of the guide uses |
| 3 | [Finding a journey](03-finding-a-journey.md) | Find stops, then plan a journey or read a departure board, with live information |
| 4 | [Registering a journey](04-registering-a-journey.md) | Register a one-off or a regular journey for a user |
| 5 | [Following a journey](05-following-a-journey.md) | Read live status and receive events |
| 6 | [Managing journeys](06-managing-journeys.md) | Pause, restart and stop a journey's notifications, and remove it |
| 7 | [Complete example](07-complete-example.md) | Run one script that does all of the above |

## The shape of an integration

```mermaid
sequenceDiagram
    participant U as Your user
    participant Y as Your system
    participant P as Journey planner API
    participant G as GraphQL API
    participant E as Events API

    Note over Y,P: Step 3. Find a journey
    U->>Y: Where and when they are travelling
    Y->>P: Plan a journey, or read a departure board
    P-->>Y: Services, with their stops and times
    Y->>U: Show the options
    U->>Y: Choose one

    Note over Y,G: Step 4. Register it
    Y->>G: createJourney
    G-->>Y: The journey's ids

    Note over U,E: Step 5. Follow it. Journey Alerts monitors the journey
    Y->>E: Subscribe to your events
    loop Until the journey is over
        E-->>Y: Events as things happen, with the live status
        Y->>U: Tell the user, in your own app or messages
    end
    Note over U: Optionally, Journey Alerts messages the user for you
    Y->>G: journeyStatus, whenever you want the latest

    Note over Y,G: Step 6. Manage it
    Y->>G: Pause, restart or stop notifications
```

You do not have to use every part. For example, if you already know which service the user is taking you can skip the journey planner, and if you use Journey Alerts' own messaging the user is kept informed without your system handling a single event. Messaging is optional: see [Events and messages](02-key-concepts.md#events-and-messages).

## Before you start

You need:

- an API key (step 1)
- a way to send HTTPS requests with a JSON body. Every example uses `curl`, and the complete example uses Node.js

No software from Journey Alerts has to be installed.

Next: [Getting access](01-getting-access.md)
