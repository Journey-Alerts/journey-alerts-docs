# Journey Alerts Platform API Integration Guide

## Introduction

This document outlines how third-party service providers can integrate with the Journey Alerts Platform to register customer journeys and receive real-time journey events. Our platform provides comprehensive APIs for journey planning, journey registration, and event monitoring to enable timely notifications and updates about customer journeys.

## Overview

The Journey Alerts Platform offers two primary interfaces:

1. **GraphQL API** - For journey planning and registration
2. **Events API** - For subscribing to real-time journey events

### Integration Approaches

The platform supports two primary integration approaches:

#### Standard Integration Flow

1. Request a plan containing itineraries using the GraphQL API
2. Ask your user to select an itinerary from the plan
3. Register the selected itinerary as a journey with customer details using the GraphQL API
4. Subscribe to events for the registered journey using the Events API
5. Receive real-time updates about the journey to deliver to your customers

This approach is ideal when you want to leverage the Journey Alerts Platform's planning capabilities to generate itineraries for your customers.

#### Direct Registration Flow

If your system already handles journey planning and you have specific journey details (for example, when a customer has already booked a ticket for a specific service):

1. Extract the specific leg details from your existing journey
2. For each leg, validate it with the Journey Alerts Platform to get the necessary leg/trip IDs
3. Combine the validated legs into a journey registration request
4. Register the journey with customer details
5. Subscribe to events for the registered journey
6. Receive real-time updates about the journey

This approach is ideal when you already know the precise journey details and don't need to explore multiple options.

[See the Integration Flow Diagram](integration-flow-diagram.md) for visual representations of both approaches.

## Authentication

All API access requires an API key which will be provided during the onboarding process. This key must be included in all requests to both APIs.

### API Key Usage

For GraphQL API requests:
```
Authorization: Bearer YOUR_API_KEY
```

For Events API subscriptions:
```
Authorization: Bearer YOUR_API_KEY
```

## GraphQL API

### Base URL

```
https://graphql.zpbt.uk/
```

### Journey Planning

The GraphQL API provides endpoints to retrieve plans containing itineraries for journeys between specified locations. Each plan contains multiple itineraries, and each itinerary consists of one or more legs.

#### Example Journey Planning Query

**Note: The format of journey planning queries and responses is not yet finalized and is subject to change.**

```graphql
# TBC - Format not finalized
query {
  plan(
    # Journey planning query details to be confirmed
  ) {
    # Response structure to be confirmed
  }
}
```

#### Response Structure

**Note: The format of journey planning responses is not yet finalized and is subject to change.**

```json
# TBC - Format not finalized
{
  "data": {
    "plan": {
      "planReference": "plan_reference_id",
      "itineraries": [
        {
          "itineraryReference": "itinerary_reference_id",
          "legs": [
            {
              "legReference": "leg_reference_id",
              "tripId": "trip_id"
              // Other leg details to be confirmed
            }
          ]
          // Other itinerary details to be confirmed
        }
      ]
      // Other plan details to be confirmed
    }
  }
}
```

The response includes reference IDs for the plan, itineraries, and legs, which are crucial for journey registration.

### Leg Validation (Direct Registration Flow)

If you're using the Direct Registration Flow, you'll need to validate individual legs to obtain the necessary leg and trip IDs for event generation.

#### Example Leg Validation Query

**Note: The format of leg validation queries and responses is not yet finalized and is subject to change.**

```graphql
# TBC - Format not finalized
query {
  validateLeg(
    origin: "Manchester Piccadilly",
    destination: "London Euston",
    departureTime: "2023-12-15T08:10:00Z",
    operator: "Avanti West Coast"
    # Additional parameters to be confirmed
  ) {
    legReference
    tripId
    # Additional response fields to be confirmed
  }
}
```

#### Response Structure

```json
# TBC - Format not finalized
{
  "data": {
    "validateLeg": {
      "legReference": "leg_reference_id",
      "tripId": "trip_id",
      "from": {
        "name": "Manchester Piccadilly"
      },
      "to": {
        "name": "London Euston"
      },
      "scheduledDeparture": "2023-12-15T08:10:00Z",
      "scheduledArrival": "2023-12-15T11:10:00Z"
      // Additional details to be confirmed
    }
  }
}
```

### Journey Registration

Once you have the necessary references (either from journey planning or leg validation), you can register a journey in the platform along with customer details for notifications.

#### Standard Flow Registration

```graphql
mutation {
  registerJourney(
    input: {
      planReference: "plan_reference_id",
      itineraryReference: "itinerary_reference_id",
      customerDetails: {
        identifier: "customer-123",
        phoneNumber: "+441234567890",  # Optional - for SMS/WhatsApp
        pushToken: "device-token-xyz", # Optional - for push notifications
        email: "user@example.com"      # Optional - for email notifications
      }
    }
  ) {
    journeyId
    status
    registeredAt
  }
}
```

#### Direct Registration Flow

```graphql
# TBC - Format not finalized
mutation {
  registerJourneyWithLegs(
    input: {
      legs: [
        {
          legReference: "leg_reference_id_1",
          tripId: "trip_id_1"
        },
        {
          legReference: "leg_reference_id_2",
          tripId: "trip_id_2"
        }
        # Additional legs as needed
      ],
      customerDetails: {
        identifier: "customer-123",
        phoneNumber: "+441234567890",  # Optional
        pushToken: "device-token-xyz", # Optional
        email: "user@example.com"      # Optional
      }
    }
  ) {
    journeyId
    status
    registeredAt
  }
}
```

#### Response Structure

```json
{
  "data": {
    "registerJourney": {
      "journeyId": "journey_id",
      "status": "ACTIVE",
      "registeredAt": "2023-01-15T14:30:00Z"
    }
  }
}
```

The returned `journeyId` is essential for subscribing to events via the Events API.

### Retrieving Journey Status

You can also query the current status of a registered journey and its legs:

```graphql
query {
  journey(journeyId: "journey_id") {
    journeyId
    status
    registeredAt
    legs {
      legReference
      tripId
      from {
        name
      }
      to {
        name
      }
      scheduledDeparture
      expectedDeparture
      scheduledArrival
      expectedArrival
      platform
      status
    }
  }
}
```

## Events API

The Events API allows you to receive real-time updates about registered journeys.

### Connection Details

```
WebSocket URL: wss://events.graphql.zpbt.uk/v1/ws
```

### Subscribing to Journey Events

To subscribe to events for a specific journey:

```json
{
  "type": "subscribe",
  "journeyId": "journey_id",
  "token": "YOUR_API_KEY"
}
```

### Event Types

The platform generates events for various journey milestones and status changes. The specific event types and their detailed structure will be provided in the [Event Types](event-types.md) documentation.

Events generally relate to:
- Journey registration and status changes
- Pre-journey notifications
- Service disruptions and changes
- Real-time updates for journey legs
- Completion notifications

### Event Format

Events are delivered in a standardized JSON format:

```json
{
  "type": "event",
  "journeyId": "journey_id",
  "eventType": "EVENT_TYPE",
  "timestamp": "2023-01-15T15:00:00Z",
  "leg": {
    "legReference": "leg_reference_id",
    "tripId": "trip_id"
    // Additional leg information relevant to the event
  }
  // Event-specific details
}
```

The specific schema for each event type is still being finalized.

### Alternative Event Delivery Methods

In addition to WebSockets, events may be available through:

1. **Webhook Delivery** - Events pushed to your specified endpoint
2. **AWS EventBridge** - Events delivered via AWS EventBridge partner event bus
3. **REST API** - Polling endpoint for retrieving recent events

Contact your account manager to configure these alternative delivery methods.

## Error Handling

### GraphQL API Errors

GraphQL errors are returned in the `errors` field of the response:

```json
{
  "data": null,
  "errors": [
    {
      "message": "Invalid coordinates provided",
      "locations": [{"line": 3, "column": 12}],
      "path": ["plan"]
    }
  ]
}
```

### Events API Errors

WebSocket connection errors:

```json
{
  "type": "error",
  "code": "UNAUTHORIZED",
  "message": "Invalid API key provided"
}
```

Subscription errors:

```json
{
  "type": "subscription_error",
  "journeyId": "journey_id",
  "code": "JOURNEY_NOT_FOUND",
  "message": "The specified journey could not be found"
}
```

## Best Practices

Coming Soon.

## Support

Coming Soon.

## Changelog

| Date | Version | Changes |
|------|---------|---------|
| 2023-12-01 | 1.0 | Initial release |

## Appendix

### Glossary

- **Plan**: A collection of possible itineraries for a journey between an origin and destination
- **Itinerary**: A specific route option within a plan, consisting of one or more legs
- **Leg**: A segment of an itinerary using a single mode of transport
- **Trip**: A specific vehicle journey that operates a leg
- **Journey**: A registered itinerary with associated customer details, consisting of multiple journey legs
- **Reference ID**: A unique identifier for a journey component
- **GTFS**: General Transit Feed Specification - A data format for public transportation schedules

### Related Resources

Coming Soon. 