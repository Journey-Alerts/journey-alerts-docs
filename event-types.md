# Journey Alerts Platform Events API: Event Types

This document provides a high-level overview of the event types available through the Journey Alerts Platform Events API. The specific event schemas are still being finalized and will be added to this document in future updates.

## Connecting to the Events API

To receive events, connect to the Events API WebSocket endpoint:

```
wss://events.graphql.zpbt.uk/v1/ws
```

## Event Categories

The Events API provides real-time updates about registered journeys through several categories of events:

### Connection Events

These events relate to the WebSocket connection itself and subscription status:
- Connection established
- Connection closed

### Journey Planning Events

These events relate to the overall journey status:
- Journey registered
- Journey started
- Journey completed

### Pre-Journey Events

These events provide notifications before a journey or leg begins:
- Departure reminders at various intervals
- Important information before departure

### Service Status Events

These events provide updates about changes to service status:
- Platform changes
- Delays
- Cancellations
- Service disruptions

### In-Journey Events

These events provide updates during the journey:
- Leg departure
- Leg arrival
- Connection information

## Event Format

Events are delivered in a standardized JSON format, with the specific schema for each event type to be finalized. Generally, events will include:

- Event type identifier
- Journey ID
- Timestamp
- Relevant leg information
- Event-specific details

## Event Delivery Guarantees

The Events API provides at-least-once delivery guarantees for all event types. This means that in rare cases, you might receive duplicate events. Your application should be designed to handle duplicate events gracefully.

## Typical Event Sequence

For a typical journey, events will be delivered in a logical sequence tracking the progress of the journey through its lifecycle - from registration through pre-journey notifications, departure, in-journey updates, arrival, and completion.

The specific events, their triggers, and payload formats will be detailed in a future version of this documentation. 