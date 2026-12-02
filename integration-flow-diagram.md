# Integration Flow Diagram

Two ways to integrate. They differ only in where the journey comes from.

## Plan with Journey Alerts

You use the journey planner to offer your user itineraries, then register the one they
choose.

```mermaid
sequenceDiagram
    participant U as Your user
    participant Y as Your system
    participant P as Journey planner
    participant A as GraphQL API
    participant E as Events endpoint

    U->>Y: Where and when they want to travel
    Y->>P: planConnection query
    P-->>Y: Itineraries, each made of legs
    Y->>U: Show the options
    U->>Y: Choose one
    Y->>A: createJourney with the chosen legs
    A-->>Y: The id of each leg
    Note over A,U: Journey Alerts monitors the journey and messages the user on your channel
    Y->>E: Subscribe to your events channel (optional)
    E-->>Y: Events as they happen
    Y->>A: journeyStatus (optional, at any time)
    A-->>Y: Live status of each leg
```

## Register a journey you already know

Your system already knows the services, for example from a ticket booking. You resolve
the stops, optionally match each leg to its service in the planner, and register.

```mermaid
sequenceDiagram
    participant Y as Your system
    participant P as Journey planner
    participant A as GraphQL API
    participant E as Events endpoint

    Y->>A: locations (if you need to resolve your stop codes)
    A-->>Y: The stops
    opt To tie each leg to its exact service
        Y->>P: planConnection or stop departures at the booked time
        P-->>Y: The matching leg, with its id and trip
    end
    Y->>A: createJourney
    A-->>Y: The id of each leg
    Note over A: Journey Alerts monitors the journey and messages the user on your channel
    Y->>E: Subscribe to your events channel (optional)
    E-->>Y: Events as they happen
```

## Managing a journey

At any point after registering:

```mermaid
flowchart LR
    R[Registered journey] --> N[updateJourneyNotification<br/>notifications off, paused or on]
    R --> G[updateRegularJourney<br/>days and time of a regular journey<br/>not yet available]
    R --> D[deleteJourney<br/>stop monitoring]
    R --> O[updateUserOptOut<br/>all of a user's journeys]
```

See the [API Integration Guide](api-integration-guide.md) for each operation and the
[Example Journey Flow](example-journey-flow.md) for a worked example.
