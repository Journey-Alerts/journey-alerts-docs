# Step 6: Manage journeys

After a journey is registered, you can find it again, pause or stop its notifications, change a regular journey, and remove it. Every operation on this page is on the **GraphQL API**.

**On this page**

- [Before you begin](#before-you-begin)
- [Operations and notification states](#operations-and-notification-states)
- [List a user's journeys](#list-a-users-journeys)
- [Stop and restart notifications](#stop-and-restart-notifications)
- [Pause a regular journey until a date](#pause-a-regular-journey-until-a-date)
- [Change a regular journey's days and time](#change-a-regular-journeys-days-and-time)
- [Change a one-off journey](#change-a-one-off-journey)
- [Remove a journey](#remove-a-journey)
- [Stop all notifications for a user](#stop-all-notifications-for-a-user)
- [Troubleshooting](#troubleshooting)
- [Next steps](#next-steps)

> [!NOTE]
> The examples on this page were recorded on 3 December 2026 and follow the 09:06 from Coventry to Birmingham New Street. Identifiers such as leg ids and `tripId` change with the timetable, so plan again for a departure that is still ahead before you send any of these requests. See [About the examples](README.md#about-the-examples).

## Before you begin

- A journey registered as described in [step 4](04-registering-a-journey.md), and the leg ids returned when it was registered. Wherever an operation on this page takes a `journeyId`, give a leg id: the whole value, with both parts ([Journey ids and leg ids](02-key-concepts.md#journey-ids-and-leg-ids)).
- For `userJourneys` and `updateUserOptOut`, the user's `userId`, which is on every journey you read.

## Operations and notification states

A journey's **notifications** are its events and, if you use Journey Alerts' messaging, the messages sent to its user ([Events and messages](02-key-concepts.md#events-and-messages)). Switching them off stops both.

| Task | Operation |
|------|-----------|
| [List a user's journeys](#list-a-users-journeys) | `userJourneys` |
| [Stop and restart a journey's notifications](#stop-and-restart-notifications) | `updateJourneyNotification` |
| [Pause a regular journey until a date](#pause-a-regular-journey-until-a-date) | `updateJourneyNotification` with `muteUntil` |
| [Change a regular journey's days and time](#change-a-regular-journeys-days-and-time) | `updateRegularJourney` |
| [Change a one-off journey](#change-a-one-off-journey), for example when a booking is amended | `deleteJourney`, then `createJourney` |
| [Remove a journey](#remove-a-journey) | `deleteJourney` |
| [Stop all notifications for a user](#stop-all-notifications-for-a-user) | `updateUserOptOut` |

The following diagram shows what each operation does to a journey's notifications:

```mermaid
stateDiagram-v2
    [*] --> On: createJourney or createRegularJourney
    On --> Off: updateJourneyNotification(notification: false)
    Off --> On: updateJourneyNotification(notification: true)
    On --> Paused: updateJourneyNotification(notification: false, muteUntil)
    Paused --> On: muteUntil passes, or notification: true
    On --> OptedOut: updateUserOptOut(optOut: true)
    OptedOut --> On: updateUserOptOut(optOut: false)
    On --> [*]: deleteJourney
    Off --> [*]: deleteJourney
    Paused --> [*]: deleteJourney
```

While a journey's notifications are off or paused, or its user has opted out, Journey Alerts stops following the journey. No events are produced for it, its status is not kept up to date, and, if you use Journey Alerts' messaging, its user receives no messages. All of these start again when notifications are switched back on.

## List a user's journeys

`userJourneys` returns the active legs of the journeys that you have registered for a user. Give it the user's `userId`, which is on every journey you read ([step 4](04-registering-a-journey.md#check-what-you-registered)).

```graphql
query ($userId: ID!) {
  userJourneys(userId: $userId) {
    journeyId
    legIndex
    active
    notification
    origin { name stopCode stopCodeType }
    destination { name stopCode stopCodeType }
    schedule { scheduledDepartureDateTime }
  }
}
```

```json
{ "userId": "aaaaaaaa-bbbb-4ccc-8ddd-eeeeeeeeeeee" }
```

This user has the two journeys registered in step 4:

```json
{
  "data": {
    "userJourneys": [
      {
        "journeyId": "22222222-3333-4444-8555-666666666666|77777777-8888-4999-8aaa-111111111111",
        "legIndex": 0,
        "active": true,
        "notification": true,
        "origin": {
          "name": "Coventry",
          "stopCode": "rail:COVNTRY",
          "stopCodeType": "GTFS"
        },
        "destination": {
          "name": "Birmingham International",
          "stopCode": "rail:BHAMINT",
          "stopCodeType": "GTFS"
        },
        "schedule": {
          "scheduledDepartureDateTime": "2026-12-03T09:06:00+00:00"
        }
      },
      {
        "journeyId": "11111111-2222-4333-8444-555555555555|66666666-7777-4888-8999-000000000000",
        "legIndex": 0,
        "active": true,
        "notification": true,
        "origin": {
          "name": "Coventry",
          "stopCode": "rail:COVNTRY",
          "stopCodeType": "GTFS"
        },
        "destination": {
          "name": "Birmingham New Street",
          "stopCode": "rail:BHAMNWS",
          "stopCodeType": "GTFS"
        },
        "schedule": {
          "scheduledDepartureDateTime": "2026-12-03T09:06:00+00:00"
        }
      }
    ]
  }
}
```

The legs are not returned in any particular order.

To narrow the list to one journey, add the `journeyId` argument, with the journey id: the part of any of its leg ids before the `|`. A whole leg id is also accepted, and also returns every leg of that journey. There is an example in [step 4](04-registering-a-journey.md#read-every-leg-of-a-multi-leg-journey).

## Stop and restart notifications

`updateJourneyNotification` switches a journey's notifications off and on. Give it the leg id of any one of the journey's legs. It applies to every leg of the journey.

```graphql
mutation ($id: ID!, $notification: Boolean!) {
  updateJourneyNotification(journeyId: $id, notification: $notification)
}
```

To stop the notifications:

```json
{ "id": "11111111-2222-4333-8444-555555555555|66666666-7777-4888-8999-000000000000", "notification": false }
```

```json
{
  "data": {
    "updateJourneyNotification": "11111111-2222-4333-8444-555555555555|66666666-7777-4888-8999-000000000000"
  }
}
```

The result is the leg id that you gave. Reading that leg with the `journey` query shows the change:

```json
{
  "data": {
    "journey": {
      "journeyId": "11111111-2222-4333-8444-555555555555|66666666-7777-4888-8999-000000000000",
      "notification": false,
      "muteUntil": null
    }
  }
}
```

To restart the notifications, send the same mutation with `"notification": true`.

## Pause a regular journey until a date

For a regular journey, you can pause notifications until a moment that you choose, for example while the user is on holiday. Add `muteUntil`, in seconds since 1 January 1970 UTC, and set `notification` to `false`.

```graphql
mutation ($id: ID!, $until: AWSTimestamp) {
  updateJourneyNotification(journeyId: $id, notification: false, muteUntil: $until)
}
```

To pause notifications until midnight at the start of Monday 4 January 2027:

```json
{ "id": "44444444-5555-4666-8777-888888888888|aaaaaaaa-1111-4222-8333-444444444444", "until": 1799020800 }
```

```json
{
  "data": {
    "updateJourneyNotification": "44444444-5555-4666-8777-888888888888|aaaaaaaa-1111-4222-8333-444444444444"
  }
}
```

Notifications start again automatically once that moment has passed. To restart them sooner, send `"notification": true`.

A paused journey reads back with `muteUntil` set and `notification` still `true`:

```json
{
  "data": {
    "journey": {
      "journeyId": "44444444-5555-4666-8777-888888888888|aaaaaaaa-1111-4222-8333-444444444444",
      "notification": true,
      "muteUntil": 1799020800
    }
  }
}
```

## Change a regular journey's days and time

`updateRegularJourney` changes the days and the time of day of one leg of a regular journey: the leg whose leg id you give. For a multi-leg journey, call it once for each leg.

```graphql
mutation ($id: ID!, $regularity: [Boolean!]!, $startTime: AWSTimestamp!) {
  updateRegularJourney(journeyId: $id, regularity: $regularity, startTime: $startTime)
}
```

To change the journey to Saturdays and Sundays at 10:15, starting on Saturday 12 December 2026:

```json
{
  "id": "44444444-5555-4666-8777-888888888888|aaaaaaaa-1111-4222-8333-444444444444",
  "regularity": [
    false,
    false,
    false,
    false,
    false,
    true,
    true
  ],
  "startTime": 1797070500
}
```

```json
{
  "data": {
    "updateRegularJourney": "44444444-5555-4666-8777-888888888888|aaaaaaaa-1111-4222-8333-444444444444"
  }
}
```

`regularity` is seven values, Monday first. `startTime` is the next time the leg departs, in seconds since 1 January 1970 UTC.

Nothing else about the journey changes. Your own values in its `customData` are kept as they were registered.

## Change a one-off journey

A registered one-off journey cannot be moved to a different service, a different time or different stops. To change it, remove it and register the new journey:

```mermaid
sequenceDiagram
    participant B as Your booking system
    participant Y as Your system
    participant G as GraphQL API

    B->>Y: Booking amended: a different train
    Y->>G: deleteJourney (a leg id of the old journey)
    G-->>Y: The leg ids removed
    Y->>G: createJourney (the new journey)
    G-->>Y: New leg ids
    Note over Y: Replace the leg ids you hold for the booking
```

1. Call `deleteJourney` with one of the old journey's leg ids, as described in [Remove a journey](#remove-a-journey).
2. Call `createJourney` for the new journey ([step 4](04-registering-a-journey.md#register-a-one-off-journey)), and check that the correct service is followed.
3. Replace the leg ids that you hold against the booking with the new ones. The new journey has a new journey id, so if you subscribe to the events of single journeys, subscribe to the new one.

When a booking is cancelled or refunded, complete step 1 only.

Follow the same steps when a service that you registered has since been retimed. Journey Alerts does not move the journey to the new time for you ([A journey registered well ahead](04-registering-a-journey.md#a-journey-registered-well-ahead)).

Remove the old journey before you register the new one. If the new registration then fails, your user has no journey for a moment, which is better than having two.

## Remove a journey

`deleteJourney` stops Journey Alerts monitoring a journey. Give it the leg id of any one of the journey's legs. All of its legs are removed.

```graphql
mutation ($id: ID!) {
  deleteJourney(journeyId: $id)
}
```

```json
{ "id": "11111111-2222-4333-8444-555555555555|66666666-7777-4888-8999-000000000000" }
```

The result is the leg ids of the legs that were removed:

```json
{
  "data": {
    "deleteJourney": [
      "11111111-2222-4333-8444-555555555555|66666666-7777-4888-8999-000000000000"
    ]
  }
}
```

No further events are produced for the journey, its user receives no further messages about it, and it no longer appears in `userJourneys`. You do not need to remove a one-off journey once it is over.

## Stop all notifications for a user

`updateUserOptOut` stops, or restarts, the notifications for **all** of a user's active journeys at once: their events and, if you use Journey Alerts' messaging, their messages. Use it when a user tells you that they no longer want updates about their journeys.

```graphql
mutation ($userId: ID!, $optOut: Boolean!) {
  updateUserOptOut(userId: $userId, optOut: $optOut)
}
```

```json
{ "userId": "aaaaaaaa-bbbb-4ccc-8ddd-eeeeeeeeeeee", "optOut": true }
```

```json
{
  "data": {
    "updateUserOptOut": true
  }
}
```

Each leg of each of the user's journeys then shows `optedOut` as `true`:

```json
{
  "data": {
    "journey": {
      "journeyId": "11111111-2222-4333-8444-555555555555|66666666-7777-4888-8999-000000000000",
      "optedOut": true
    }
  }
}
```

To opt the user back in, send `"optOut": false`.

> [!IMPORTANT]
> Because `updateUserOptOut` affects every journey the user has, it is refused with the error `NOT_FOUND` unless all of the user's active journeys were registered with your API keys.

## Troubleshooting

| Symptom | Cause | Resolution |
|---------|-------|------------|
| `errorType: "NOT_FOUND"` | There is no such journey or user among those registered with your API keys. A journey registered with somebody else's key cannot be seen or changed with yours | Check the id |
| `journey` returns `null` | There is no such journey among those registered with your API keys. The `journey` query returns `null` rather than an error | Check the id |
| `errorType: "RATE_LIMITED"` | You have used this minute's budget of requests | Wait for the next minute |
| `errorType: "UPSTREAM_UNAVAILABLE"` | Journey Alerts could not complete the request at that moment | Try again |

A `NOT_FOUND` error, in full, as returned for a `journeyStatus` query:

```json
{
  "data": null,
  "errors": [
    {
      "path": [
        "journeyStatus"
      ],
      "data": null,
      "errorType": "NOT_FOUND",
      "errorInfo": null,
      "locations": [
        {
          "line": 1,
          "column": 20,
          "sourceName": null
        }
      ],
      "message": "No journey with that id."
    }
  ]
}
```

## Next steps

- [Step 7: Run the complete example](07-complete-example.md): one program that checks the key, plans a journey, registers it, reads its status and listens for its events.
- [GraphQL API reference](../reference/graphql-api.md): every operation on this page, with its arguments and results.
- [Errors and limits](../reference/errors-and-limits.md): the errors on each endpoint, and the limits on requests.
