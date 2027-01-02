# See your usage

This page explains the **Usage** view of Client Tools: how many requests your keys make, how many fail and why, how long they take, and what happens to the events that are sent to you.

**On this page**

- [Open the usage view](#open-the-usage-view)
- [Summary figures](#summary-figures)
- [Charts](#charts)
- [API keys](#api-keys)
- [Webhooks](#webhooks)
- [Types of request](#types-of-request)
- [What is counted](#what-is-counted)
- [Use the figures](#use-the-figures)
- [Next steps](#next-steps)

## Open the usage view

1. Sign in, select **Client API**, and then select **Usage**.
2. Choose **Production** or **Test**.
3. Choose the **Integration**.
4. Choose one **API key**, or leave **All keys**. Revoked and expired keys are in the list too.
5. Choose the last 7, 30 or 90 days. Today is included.

To go straight to the usage of one key, select **View usage** beside it in the list of keys.

![The usage of the integration Journey app over 30 days, with six summary figures and a chart of requests each day. The details of one day are shown](images/usage.png)

## Summary figures

| Figure | Meaning |
|--------|---------|
| **Requests** | Requests that reached the API with a key that works |
| **Failed** | Requests that were answered with an error, and the share of all requests that they are |
| **Typical response time** | Half of the requests were answered faster than this, and half slower. It does not include the time taken to travel over the internet |
| **Journeys registered** | Journeys that were registered successfully |
| **Events** | Events produced for journeys that were registered with these keys. Each is counted once, whether or not your system was connected to receive it |
| **Delivered to webhooks** | Events that your webhooks took, and how many they did not. An event that is sent to two webhooks counts twice |

**Events** and **Delivered to webhooks** describe the same events, sent in two ways. Do not add them together.

The test environment produces no events. See [Environments](../guides/01-getting-access.md#environments).

## Charts

There are charts of the requests, the failed requests, the events and the events sent to webhooks on each day. A chart is left out when it has nothing to show.

Each colour is a type of request, a reason for failure or a type of event. Point at a bar to see what each colour stands for, and its number on that day.

## API keys

When you look at all keys, **By API key** has a row for each key that was used or has a webhook. Select a key's name to see its usage alone.

![The tables of API keys and of webhooks. The webhook Live alerts is open, and shows the types of event it was sent](images/usage-webhooks.png)

| Column | Meaning |
|--------|---------|
| **Requests**, **Failed**, **Journeys registered** | As in the [summary figures](#summary-figures), for that key |
| **Webhooks** | How many webhooks depend on the key now, because they were last verified with it |
| **Delivered to webhooks**, **Not delivered** | The events that were sent to webhooks while they depended on the key. Webhooks that you have since deleted are included |

Keys that have been deleted are added together in one row, so that the rows add up to the total.

## Webhooks

**Webhooks** has a row for each webhook of the integration, whether or not it was sent anything. When you have chosen one key, it has those that depend on that key. Select a webhook's name to see the types of event that it was sent.

| Column | Meaning |
|--------|---------|
| **API key** | The key that the webhook depends on |
| **Delivered** | Events that your endpoint took |
| **After trying again** | How many of the delivered events needed more than one attempt |
| **Not delivered** | Events that your endpoint did not take within 60 seconds. They are kept for 24 hours, and you can ask for them again ([Handle events that were not delivered](../guides/receiving-events-by-webhook.md#handle-events-that-were-not-delivered)). One that is sent again is counted again |
| **Why not** | What went wrong on the last attempt, and how often |
| **Typical time to answer** | Half of the events were answered faster than this. An endpoint has 10 seconds to answer |

| Reason | Cause |
|--------|-------|
| *Answered with an error* | Your endpoint answered with a status that is not `2xx`. The status is in brackets |
| *No answer within 10 seconds* | Your endpoint took too long. Store the event and answer before you do anything else with it |
| *Couldn't connect* | There was no answer at the address, or the connection was closed |
| *Certificate not valid* | The certificate has expired, is for another name, or is not from a recognised authority |
| *Address not allowed* | The address leads to a private network |
| *Paused before it was sent* | The webhook was paused while the event was waiting |

Webhooks that have been deleted are added together in one row.

## Types of request

**By type of request** shows each operation that was used, with its name in the API, how many requests there were, how many failed, and how long they took. *Slowest 5%* means that one request in twenty took longer than the time shown.

## What is counted

| Rule | Detail |
|------|--------|
| Keys that do not work | A request with a key that is wrong, revoked or expired is refused, and is not counted |
| Requests that are not valid GraphQL | On the GraphQL API, a request that does not match the schema is refused before it is counted |
| Delay | Figures are usually up to date within a minute |
| Days | Days begin and end at midnight in the United Kingdom |
| First day | Recording began on 31 December 2026 |

## Use the figures

| You want to | Look at |
|-------------|---------|
| Find out what uses a key before you revoke it | The usage of that key: its types of request, and the last day it was used |
| Notice that something has begun to fail | **Failed requests each day**, and the reasons. The reasons are the [error codes](../reference/errors-and-limits.md#error-codes) |
| Check whether your requests fit your budget | *Over the rate limit* in **Failed requests each day**. If it appears, spread your requests out, or ask for a larger budget ([Rate limits](../reference/errors-and-limits.md#rate-limits)) |
| Check that your webhook is healthy | **Not delivered** and **After trying again**. Both are normally close to zero |
| See whether a revoked key was still in use | The usage of the revoked key, up to the day it was revoked |

## Next steps

- [Manage API keys](api-keys.md): replace or revoke a key.
- [Errors and limits](../reference/errors-and-limits.md): what each error means, and how requests are counted against your budget.
- [Receive events by webhook](../guides/receiving-events-by-webhook.md#troubleshooting): what to do when events are not delivered.
