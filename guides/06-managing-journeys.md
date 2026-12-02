# Step 6: Managing journeys

After a journey is registered you can find it again, pause or stop its notifications, change a regular journey, and remove it. Every operation on this page is on the **GraphQL API**.

| To | Use |
|----|-----|
| [List a user's journeys](#list-a-users-journeys) | `userJourneys` |
| [Stop and restart a journey's notifications](#stop-and-restart-notifications) | `updateJourneyNotification` |
| [Pause a regular journey until a date](#pause-a-regular-journey-until-a-date) | `updateJourneyNotification` with `muteUntil` |
| [Change a regular journey's days and time](#change-a-regular-journeys-days-and-time) | `updateRegularJourney` |
| [Remove a journey](#remove-a-journey) | `deleteJourney` |
| [Stop all messages to a user](#stop-all-messages-to-a-user) | `updateUserOptOut` |

What each one does to the user's notifications:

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

While a journey's notifications are off or paused, or its user has opted out, Journey Alerts stops following it. The user gets no messages, no events are produced for it, and its status is not kept up to date. All three start again when notifications are switched back on.

## List a user's journeys

`userJourneys` returns the active legs of the journeys you have registered for a user. Give it the user's `userId`, which is on every journey you read ([step 4](04-registering-a-journey.md#checking-what-you-registered)).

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

To narrow the list to one journey, add the `journeyId` argument. The part of the id before the `|` is enough.

## Stop and restart notifications

`updateJourneyNotification` switches a journey's messages off and on. It applies to every leg of the journey.

```graphql
mutation ($id: ID!, $notification: Boolean!) {
  updateJourneyNotification(journeyId: $id, notification: $notification)
}
```

To stop them:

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

The result is the id you gave. Reading the journey shows the change:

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

To restart them, send the same mutation with `"notification": true`.

## Pause a regular journey until a date

For a regular journey, notifications can be paused until a moment you choose, for example while the user is on holiday. Add `muteUntil`, in seconds since 1 January 1970 UTC, and set `notification` to `false`.

```graphql
mutation ($id: ID!, $until: AWSTimestamp) {
  updateJourneyNotification(journeyId: $id, notification: false, muteUntil: $until)
}
```

Pausing until midnight at the start of Monday 4 January 2027:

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

Notifications start again by themselves once that moment has passed. To restart them sooner, send `"notification": true`.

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

`updateRegularJourney` changes the days and the time of day of one leg of a regular journey. For a journey with several legs, call it once for each leg.

```graphql
mutation ($id: ID!, $regularity: [Boolean!]!, $startTime: AWSTimestamp!) {
  updateRegularJourney(journeyId: $id, regularity: $regularity, startTime: $startTime)
}
```

Changing the journey to Saturdays and Sundays at 10:15, starting on Saturday 12 December 2026:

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

`regularity` is seven values, Monday first. `startTime` is the next time the leg will depart, in seconds since 1 January 1970 UTC.

## Remove a journey

`deleteJourney` stops Journey Alerts monitoring a journey. Give it the id of any of the journey's legs. All of its legs are removed.

```graphql
mutation ($id: ID!) {
  deleteJourney(journeyId: $id)
}
```

```json
{ "id": "11111111-2222-4333-8444-555555555555|66666666-7777-4888-8999-000000000000" }
```

The result is the ids of the legs that were removed:

```json
{
  "data": {
    "deleteJourney": [
      "11111111-2222-4333-8444-555555555555|66666666-7777-4888-8999-000000000000"
    ]
  }
}
```

The user gets no further messages about the journey, and it no longer appears in `userJourneys`. There is no need to remove a one-off journey once it is over.

## Stop all messages to a user

`updateUserOptOut` stops, or restarts, the messages for **all** of a user's active journeys at once. Use it when a user tells you they no longer want to hear from Journey Alerts.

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

Each of the user's journeys then shows `optedOut` as `true`:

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

> Because this affects every journey the user has, it is refused, with the error `NOT_FOUND`, unless all of the user's active journeys were registered with your API keys.

## If it goes wrong

| What you see | What it means |
|--------------|---------------|
| `errorType: "NOT_FOUND"` | There is no such journey or user among those registered with your API keys. Check the id. A journey registered by somebody else's key cannot be seen or changed by yours |
| `journey` returns `null` | The same, for the `journey` query, which answers `null` rather than an error |
| `errorType: "RATE_LIMITED"` | You have used this minute's budget. Wait for the next minute |
| `errorType: "UPSTREAM_UNAVAILABLE"` | Journey Alerts could not complete the request just now. Try again |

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

Next: [Complete example](07-complete-example.md)
