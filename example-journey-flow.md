# Journey Alerts Platform Example Journey Flow

This document provides practical examples of using the Journey Alerts Platform APIs to plan, register, and receive updates about journeys. Two integration approaches are illustrated: the Standard Flow and the Direct Registration Flow.

## Standard Flow Example

The Standard Flow leverages the Journey Alerts Platform's journey planning capabilities.

### Step 1: Plan a Journey

Send a GraphQL query to get journey options between two locations:

```graphql
# TBC - Format not finalized
query {
  plan(
    from: {
      name: "Manchester Piccadilly"
    },
    to: {
      name: "London Euston"
    },
    departureTime: "2023-12-15T08:00:00Z"
  ) {
    planReference
    itineraries {
      itineraryReference
      duration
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
        scheduledArrival
        operator
      }
    }
  }
}
```

Example response:

```json
# TBC - Format not finalized
{
  "data": {
    "plan": {
      "planReference": "plan-123456",
      "itineraries": [
        {
          "itineraryReference": "itinerary-789012",
          "duration": 135,
          "legs": [
            {
              "legReference": "leg-345678",
              "tripId": "trip-901234",
              "from": {
                "name": "Manchester Piccadilly"
              },
              "to": {
                "name": "London Euston"
              },
              "scheduledDeparture": "2023-12-15T08:10:00Z",
              "scheduledArrival": "2023-12-15T10:25:00Z",
              "operator": "Avanti West Coast"
            }
          ]
        },
        // Additional itineraries...
      ]
    }
  }
}
```

### Step 2: Register the Journey

Once a user selects an itinerary, register it as a journey:

```graphql
mutation {
  registerJourney(
    input: {
      planReference: "plan-123456",
      itineraryReference: "itinerary-789012",
      customerDetails: {
        identifier: "customer-123",
        phoneNumber: "+441234567890"
      }
    }
  ) {
    journeyId
    status
    registeredAt
  }
}
```

Example response:

```json
{
  "data": {
    "registerJourney": {
      "journeyId": "journey-567890",
      "status": "ACTIVE",
      "registeredAt": "2023-12-10T15:30:00Z"
    }
  }
}
```

### Step 3: Connect to the Events API

Connect to the Events API WebSocket endpoint to receive real-time updates:

```javascript
const socket = new WebSocket('wss://events.graphql.zpbt.uk/v1/ws');

socket.onopen = () => {
  // Subscribe to journey events
  socket.send(JSON.stringify({
    type: 'subscribe',
    journeyId: 'journey-567890',
    token: 'YOUR_API_KEY'
  }));
};

socket.onmessage = (event) => {
  const data = JSON.parse(event.data);
  
  if (data.type === 'event') {
    // Process journey event
    console.log('Journey update:', data);
    
    // Notify the customer based on the event type
    if (data.eventType === 'DEPARTURE_IMMINENT') {
      notifyCustomer('Your train is departing soon!');
    } else if (data.eventType === 'PLATFORM_CHANGE') {
      notifyCustomer(`Platform changed to ${data.leg.platform}`);
    }
    // Handle other event types...
  }
};

socket.onerror = (error) => {
  console.error('WebSocket error:', error);
};

socket.onclose = () => {
  console.log('WebSocket connection closed');
};
```

### Step 4: Example Events

The specific format of events is not yet finalized, but here's an example of what you might receive:

```json
# TBC - Format not finalized
{
  "type": "event",
  "journeyId": "journey-567890",
  "eventType": "DEPARTURE_IMMINENT",
  "timestamp": "2023-12-15T08:00:00Z",
  "leg": {
    "legReference": "leg-345678",
    "tripId": "trip-901234",
    "from": {
      "name": "Manchester Piccadilly"
    },
    "to": {
      "name": "London Euston"
    },
    "scheduledDeparture": "2023-12-15T08:10:00Z",
    "expectedDeparture": "2023-12-15T08:15:00Z",
    "platform": "6"
  }
}
```

### Step 5: Query Journey Status

You can also check the current status of a journey:

```graphql
query {
  journey(journeyId: "journey-567890") {
    journeyId
    status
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

Example response:

```json
{
  "data": {
    "journey": {
      "journeyId": "journey-567890",
      "status": "ACTIVE",
      "legs": [
        {
          "legReference": "leg-345678",
          "tripId": "trip-901234",
          "from": {
            "name": "Manchester Piccadilly"
          },
          "to": {
            "name": "London Euston"
          },
          "scheduledDeparture": "2023-12-15T08:10:00Z",
          "expectedDeparture": "2023-12-15T08:15:00Z",
          "scheduledArrival": "2023-12-15T10:25:00Z",
          "expectedArrival": "2023-12-15T10:30:00Z",
          "platform": "6",
          "status": "SCHEDULED"
        }
      ]
    }
  }
}
```

## Direct Registration Flow Example

The Direct Registration Flow is useful when you already have journey details in your system.

### Step 1: Validate Legs

For each leg in your journey, validate it with the Journey Alerts Platform to get the necessary leg and trip IDs:

```graphql
# TBC - Format not finalized
query {
  validateLeg(
    origin: "Manchester Piccadilly",
    destination: "London Euston",
    departureTime: "2023-12-15T08:10:00Z",
    operator: "Avanti West Coast"
    # Additional parameters as needed
  ) {
    legReference
    tripId
    from {
      name
    }
    to {
      name
    }
    scheduledDeparture
    scheduledArrival
  }
}
```

Example response:

```json
# TBC - Format not finalized
{
  "data": {
    "validateLeg": {
      "legReference": "leg-345678",
      "tripId": "trip-901234",
      "from": {
        "name": "Manchester Piccadilly"
      },
      "to": {
        "name": "London Euston"
      },
      "scheduledDeparture": "2023-12-15T08:10:00Z",
      "scheduledArrival": "2023-12-15T10:25:00Z"
    }
  }
}
```

For a multi-leg journey, repeat this process for each leg.

### Step 2: Register the Journey with Validated Legs

Once all legs are validated, register the journey:

```graphql
# TBC - Format not finalized
mutation {
  registerJourneyWithLegs(
    input: {
      legs: [
        {
          legReference: "leg-345678",
          tripId: "trip-901234"
        },
        {
          legReference: "leg-567890",
          tripId: "trip-123456"
        }
      ],
      customerDetails: {
        identifier: "customer-123",
        phoneNumber: "+441234567890"
      }
    }
  ) {
    journeyId
    status
    registeredAt
  }
}
```

Example response:

```json
{
  "data": {
    "registerJourneyWithLegs": {
      "journeyId": "journey-567890",
      "status": "ACTIVE",
      "registeredAt": "2023-12-10T15:30:00Z"
    }
  }
}
```

### Step 3-5: Event Handling and Status Queries

The remaining steps for connecting to the Events API, receiving updates, and querying journey status are identical to the Standard Flow approach. Once a journey is registered, the event subscription and handling process is the same regardless of which registration method was used.

## Practical Implementation Tips

1. **Error Handling**: Always implement robust error handling for both API requests and WebSocket connections.

2. **Reconnection Logic**: For the Events API, implement reconnection logic in case of connection failures.

3. **Event Processing**: Process events in order of their timestamp to ensure consistency.

4. **Caching**: Consider caching journey plans to improve performance and reduce API calls.

5. **Testing**: Test your integration against various scenarios, including edge cases like connection failures, delayed trains, and cancellations.

**Note**: The specific formats of queries, mutations, and events are not yet finalized and are subject to change. This example is provided as a guideline for integration planning. 