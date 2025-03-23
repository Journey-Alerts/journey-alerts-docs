# Journey Alerts Platform Integration Flow Diagram

Below is a diagram showing the integration flow between a third-party system and the Journey Alerts Platform.

## Standard Integration Flow

This flow illustrates the typical integration where journey planning is handled by the Journey Alerts Platform.

```mermaid
flowchart TB
    subgraph "Third Party System"
        TP_A[Customer Journey Request]
        TP_B[Send Query for Journey Options]
        TP_G[Select Itinerary]
        TP_H[Send Registration Request]
        TP_M[Subscribe to Events]
        TP_Q[Receive Event]
        TP_R[Notify Customer]
        
        TP_A --> TP_B
        TP_G --> TP_H
        TP_Q --> TP_R
    end
    
    subgraph "Journey Alerts Platform"
        JA_D[Journey Planning]
        JA_F[Return Plan]
        JA_J[Journey Registration]
        JA_L[Create Journey]
        JA_N[Events API]
        JA_O[Monitor Journey]
        JA_P[Generate Events]
        
        JA_D --> JA_F
        JA_J --> JA_L
        JA_L --> JA_O
        JA_O --> JA_P
        JA_P --> JA_N
    end
    
    %% Cross-subgraph connections
    TP_B -->|GraphQL Query| JA_D
    JA_F -->|Itineraries with Reference IDs| TP_G
    TP_H -->|GraphQL Mutation| JA_J
    JA_L -->|Journey ID & Status| TP_M
    TP_M -->|WebSocket Connection| JA_N
    JA_N -->|Events| TP_Q

    %% Styling
    style TP_A fill:#d4f1f9,stroke:#333,stroke-width:1px
    style TP_B fill:#d4f1f9,stroke:#333,stroke-width:1px
    style TP_G fill:#d4f1f9,stroke:#333,stroke-width:1px
    style TP_H fill:#d4f1f9,stroke:#333,stroke-width:1px
    style TP_M fill:#d4f1f9,stroke:#333,stroke-width:1px
    style TP_Q fill:#d4f1f9,stroke:#333,stroke-width:1px
    style TP_R fill:#d4f1f9,stroke:#333,stroke-width:1px
    
    style JA_D fill:#ffe6cc,stroke:#333,stroke-width:1px
    style JA_F fill:#ffe6cc,stroke:#333,stroke-width:1px
    style JA_J fill:#ffe6cc,stroke:#333,stroke-width:1px
    style JA_L fill:#ffe6cc,stroke:#333,stroke-width:1px
    style JA_N fill:#ffe6cc,stroke:#333,stroke-width:1px
    style JA_O fill:#ffe6cc,stroke:#333,stroke-width:1px
    style JA_P fill:#ffe6cc,stroke:#333,stroke-width:1px
```

## Direct Registration Flow

This alternative flow illustrates the integration path where journey planning is handled by the third-party system, and only leg validation and journey registration are needed from the Journey Alerts Platform.

```mermaid
flowchart TB
    subgraph "Third Party System"
        TP_A[Customer Journey Request]
        TP_B[Plan Journey Internally]
        TP_C[Extract Leg Details]
        TP_D[Send Leg Validation Requests]
        TP_H[Construct Journey]
        TP_I[Send Registration Request]
        TP_M[Subscribe to Events]
        TP_Q[Receive Event]
        TP_R[Notify Customer]
        
        TP_A --> TP_B
        TP_B --> TP_C
        TP_C --> TP_D
        TP_H --> TP_I
        TP_Q --> TP_R
    end
    
    subgraph "Journey Alerts Platform"
        JA_E[Leg Validation]
        JA_G[Return Validated Legs]
        JA_J[Journey Registration]
        JA_L[Create Journey]
        JA_N[Events API]
        JA_O[Monitor Journey]
        JA_P[Generate Events]
        
        JA_E --> JA_G
        JA_J --> JA_L
        JA_L --> JA_O
        JA_O --> JA_P
        JA_P --> JA_N
    end
    
    %% Cross-subgraph connections
    TP_D -->|GraphQL Queries| JA_E
    JA_G -->|Leg References & Trip IDs| TP_H
    TP_I -->|GraphQL Mutation| JA_J
    JA_L -->|Journey ID & Status| TP_M
    TP_M -->|WebSocket Connection| JA_N
    JA_N -->|Events| TP_Q

    %% Styling
    style TP_A fill:#d4f1f9,stroke:#333,stroke-width:1px
    style TP_B fill:#d4f1f9,stroke:#333,stroke-width:1px
    style TP_C fill:#d4f1f9,stroke:#333,stroke-width:1px
    style TP_D fill:#d4f1f9,stroke:#333,stroke-width:1px
    style TP_H fill:#d4f1f9,stroke:#333,stroke-width:1px
    style TP_I fill:#d4f1f9,stroke:#333,stroke-width:1px
    style TP_M fill:#d4f1f9,stroke:#333,stroke-width:1px
    style TP_Q fill:#d4f1f9,stroke:#333,stroke-width:1px
    style TP_R fill:#d4f1f9,stroke:#333,stroke-width:1px
    
    style JA_E fill:#ffe6cc,stroke:#333,stroke-width:1px
    style JA_G fill:#ffe6cc,stroke:#333,stroke-width:1px
    style JA_J fill:#ffe6cc,stroke:#333,stroke-width:1px
    style JA_L fill:#ffe6cc,stroke:#333,stroke-width:1px
    style JA_N fill:#ffe6cc,stroke:#333,stroke-width:1px
    style JA_O fill:#ffe6cc,stroke:#333,stroke-width:1px
    style JA_P fill:#ffe6cc,stroke:#333,stroke-width:1px
```

## Notes

* **Standard Flow**: The third-party system sends a journey query to the Journey Alerts Platform, which returns a plan containing itineraries. The third party selects an itinerary, registers it as a journey, and receives events about the journey.

* **Direct Registration Flow**: The third-party system already has journey details and only needs to validate each leg with the Journey Alerts Platform to get the necessary IDs before registering the journey.

* Both flows converge at the event subscription and notification stages, where the third-party system receives real-time updates about the journey.

*This diagram is in Mermaid format and can be rendered using tools like the [Mermaid Live Editor](https://mermaid.live/).* 