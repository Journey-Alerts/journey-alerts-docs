# Manage API keys

This page explains how to issue an API key in Client Tools, and how to extend, replace, revoke and delete one. It also explains how to see and pause the webhooks of an integration.

**On this page**

- [Before you begin](#before-you-begin)
- [Choose what to do with a key](#choose-what-to-do-with-a-key)
- [Issue a key](#issue-a-key)
- [Extend a key](#extend-a-key)
- [Replace a key](#replace-a-key)
- [Revoke a key](#revoke-a-key)
- [Delete a key](#delete-a-key)
- [See and pause webhooks](#see-and-pause-webhooks)
- [Best practices](#best-practices)
- [Troubleshooting](#troubleshooting)
- [Next steps](#next-steps)

## Before you begin

You need:

- a login with access to **Client API** ([Get a login](README.md#get-a-login))
- an integration that Journey Alerts has set up for you ([Ask for a key](../guides/01-getting-access.md#ask-for-a-key))

Then sign in, select **Client API**, and choose **Production** or **Test**. A key works only in the environment in which it was issued.

## Choose what to do with a key

| Action | Effect | When to use it |
|--------|--------|----------------|
| Extend | The key expires later, or never. The key itself does not change, so your systems do not have to either. A key that has expired works again | The key is about to expire, and nobody else can have seen it |
| Replace | You receive a new key that can do the same. Both work until you revoke the old one | You change your keys regularly, or a key may have been exposed |
| Revoke | The key stops working, for good | You have replaced the key, or no longer need it |
| Delete | A revoked key is no longer shown. Its usage still counts in the integration's totals | You no longer want to see the key |

All of an integration's keys can do the same. What they can do, and how many requests each can make in a minute, is set on the integration and shown at the top of it. To change either, ask Journey Alerts support (api-support@journey-alerts.com). A change reaches every key within five minutes.

## Issue a key

1. Open the integration that the key is for.
2. Select **Issue production key** or **Issue test key**.
3. Give the key a name that says what will use it, such as *Booking server*. The name is only for you.
4. Choose when it expires: in 30 days, in 90 days, in a year, or never.
5. Select **Issue key**.

   ![The form to issue a production key, with its name and expiry](images/issue-key.png)

6. Copy the key, and put it in your secrets store.
7. Select **I've saved it**.

   ![The new key, which is shown once, with a button to copy it](images/new-key.png)

> [!IMPORTANT]
> The key is shown once. Journey Alerts does not keep it and cannot show it to you again. If you lose it, [replace it](#replace-a-key).

The key works at once. To try it, see [Check that your key works](../guides/01-getting-access.md#check-that-your-key-works).

An integration can have up to 20 active keys in each environment.

## Extend a key

1. Find the key, and select **Extend**. The button is shown only for a key that has an expiry date.
2. Choose the new expiry. Only dates later than the present one are offered.
3. Select **Extend key**.

To extend a key that has expired, first choose **Revoked and expired** under **Keys**. It works again as soon as you extend it. A webhook that was paused because the key expired has to be [verified again](../guides/receiving-events-by-webhook.md#verify-the-webhook).

## Replace a key

Replacing a key does not interrupt your service, because both keys work until you revoke the old one.

1. Find the key, and select **Replace**.
2. Choose when the new key expires, select **Issue key**, and save the new key. It has the same name as the old one, and an id of its own.
3. Move your systems over to the new key.
4. If you use a webhook, verify it with the new key ([Replace an API key](../guides/receiving-events-by-webhook.md#replace-an-api-key)). If you do not, it is paused when you revoke the old key.
5. Check that the old key is no longer used: select **View usage** beside it, or look at **Last used**, which is accurate to within an hour.
6. [Revoke](#revoke-a-key) the old key.

If a key may have been exposed, do not wait for step 5. Revoke it as soon as your systems have the new one, or at once if you can accept an interruption.

## Revoke a key

1. Find the key, and select **Revoke**.
2. Read the warning. It says when the key was last used, and which webhooks will be paused.
3. Select **Revoke key**.

   ![The warning shown before a key is revoked, which names the webhooks that will be paused](images/revoke-key.png)

> [!WARNING]
> A revoked key cannot be made to work again.

The key stops working within five minutes. An Events API connection that it already has open can continue to receive events until that connection closes, which happens within 24 hours.

A revoked key stays in the list, under **Revoked and expired**, and you can still [see its usage](usage.md).

## Delete a key

Deleting removes a revoked key from the lists. A key that has not been revoked cannot be deleted.

1. Choose **Revoked and expired** under **Keys**.
2. Find the key, and select **Delete**.
3. Confirm.

The key no longer appears in Client Tools. What it did still counts in the integration's usage, where all deleted keys are shown as one row. You cannot undo this yourself: ask Journey Alerts support if you need to see a deleted key again.

## See and pause webhooks

The webhooks of an integration are listed below its keys. You set them up with the API, not in Client Tools ([Receive events by webhook](../guides/receiving-events-by-webhook.md)).

| Column | Meaning |
|--------|---------|
| **Webhook** | Its description, and the host name of its address. The rest of the address is not shown |
| **Status** | *Active*, *Not verified yet*, or *Paused*, with the reason |
| **Depends on** | The key that it was last verified with. The webhook is paused if that key is revoked or expires |
| **Last delivered** | When it last took an event |
| **Last failure** | When an event last could not be delivered |

To stop events being sent to a webhook, select **Pause** and confirm. Events that are produced while it is paused are not kept for it. To start it again, call `verifyWebhook` with the API ([Look after the webhook](../guides/receiving-events-by-webhook.md#look-after-the-webhook)).

## Best practices

- **Give each system a key of its own**, with a name that says what uses it. You can then replace or revoke one without disturbing the others, and see what each one does.
- **Keep test and production apart.** Build with a test key, and issue the production key when you need it.
- **Give keys an expiry date, and note it.** A key is refused from that moment, with the same response as a key that is not valid ([Authentication failures](../reference/errors-and-limits.md#authentication-failures)).
- **Never send a key by email or chat**, and never put one in a mobile app or a web page. See [Keep your key secure](../guides/01-getting-access.md#keep-your-key-secure).
- **Revoke keys that are not used.** **Last used** and **View usage** show which they are.

## Troubleshooting

| Symptom | Cause | Resolution |
|---------|-------|------------|
| A key is not in the list | The list shows active keys only, or the key is in the other environment | Choose **All** under **Keys**, and check **Production** and **Test** |
| There is no **Extend** button | The key does not expire, or has been revoked | Nothing to do if it does not expire. Otherwise, issue a new key |
| *An integration can have at most 20 active keys* | The integration has reached the limit | Revoke a key that is no longer used |
| A webhook was paused | The key it depends on was revoked or has expired, or its endpoint stopped taking events | See the reason beside its status, then [Look after the webhook](../guides/receiving-events-by-webhook.md#look-after-the-webhook) |
| **Last used** is *Not recorded* | The key has not been used since 31 December 2026, when recording began | Nothing to do |

## Next steps

- [See your usage](usage.md): what each key has been used for.
- [Step 1: Get access](../guides/01-getting-access.md#send-the-key-with-every-request): send a request with your key.
- [Run in production](../guides/running-in-production.md): what else to plan for before you go live.
