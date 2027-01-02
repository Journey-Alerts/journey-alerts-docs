# Client Tools

Client Tools is the Journey Alerts website for its clients. In it, you issue and manage your API keys, see the webhooks that you have set up, and see how each key and webhook is used. This page explains how to get a login and sign in, and what each part of **Client API** shows.

**On this page**

- [What you can do](#what-you-can-do)
- [Get a login](#get-a-login)
- [Sign in](#sign-in)
  - [Sign in for the first time](#sign-in-for-the-first-time)
  - [Reset a forgotten password](#reset-a-forgotten-password)
- [Find your way around](#find-your-way-around)
- [Troubleshooting](#troubleshooting)
- [Next steps](#next-steps)

> [!NOTE]
> The screenshots in this section show an invented organisation, Acme Travel. Its keys, figures and dates are made up.

## What you can do

| Task | Page |
|------|------|
| Issue an API key, and extend, replace, revoke or delete one | [Manage API keys](api-keys.md) |
| See which webhooks an integration has, and pause one | [Manage API keys](api-keys.md#see-and-pause-webhooks) |
| See how many requests each key makes, how many fail and why | [See your usage](usage.md) |
| See how many events each webhook takes, and why others are not delivered | [See your usage](usage.md#webhooks) |

You do not need Client Tools to use the API. Without a login, ask Journey Alerts support (api-support@journey-alerts.com) to issue and manage your keys for you.

Journey Alerts sets up your integrations, and decides with you what each one is for. To add an integration, or to change what one can do, write to Journey Alerts support.

## Get a login

Logins are by invitation. Write to api-support@journey-alerts.com with the following information:

| Information to provide | Reason |
|------------------------|--------|
| Your organisation | You see the integrations of your own organisation, and no others |
| The email address of each person who needs a login | Each person signs in with their own email address. Do not share a login: the name of the person who issues or revokes a key is recorded |
| That they need **Client API** | Access is given to each person separately |

Journey Alerts gives each person a temporary password.

> [!IMPORTANT]
> Everybody with access to **Client API** can manage every API key of your organisation, in test and in production. Ask for it only for people who need it, and tell Journey Alerts when somebody leaves.

## Sign in

Go to [client-tools.journey-alerts.com](https://client-tools.journey-alerts.com), enter your email address and password, and select **Sign in**.

<img src="images/sign-in.png" alt="The sign-in page, with boxes for an email address and a password" width="380">

### Sign in for the first time

1. Sign in with your email address and the temporary password.
2. Choose a password of your own when you are asked to. It must have at least eight characters, and include a capital letter, a small letter, a number and a symbol.

If the temporary password is not accepted, ask Journey Alerts for another.

### Reset a forgotten password

1. Select **Forgot your password?** on the sign-in page, and enter your email address.
2. Enter the code that is sent to that address, and a new password.

If you have never signed in, you do not have a password to reset. Ask Journey Alerts for a new temporary one.

## Find your way around

Select **Client API** in the menu on the left.

![The Client API page of Acme Travel, with its two integrations. Journey app is open, and lists two API keys and two webhooks](images/client-api.png)

| Part of the page | What it is for |
|------------------|----------------|
| **Client**, at the top right | The organisation you are looking at. If your login covers more than one, choose between them here |
| **API keys** and **Usage** | The two views of the page. See [Manage API keys](api-keys.md) and [See your usage](usage.md) |
| **Production** and **Test** | The two [environments](../guides/01-getting-access.md#environments). Each has keys, webhooks and usage of its own. The page opens on production |
| **Keys** | Which keys are listed: the active ones, those that are revoked or have expired, or all |
| Each integration | Select its name to open or close it. It shows what the integration's keys can be used for, its keys and its webhooks |
| The **i** buttons | An explanation of whatever is beside them |

An integration is listed only in the environments in which it has been set up.

## Troubleshooting

| Symptom | Cause | Resolution |
|---------|-------|------------|
| **Client API** is not in the menu | Your login does not have access to it | Ask Journey Alerts support |
| The page says that there are no integrations yet | None has been set up for your organisation in that environment | Choose the other environment. If there are none there either, ask Journey Alerts support to set one up |
| An integration is missing | It is set up in the other environment only, or belongs to another organisation | Choose the other environment, or another client at the top right |
| The reset code does not arrive | It was sent to another address, was filtered as spam, or you have not signed in before | Check the address and your spam folder. Otherwise, ask Journey Alerts for a temporary password |

## Next steps

- [Manage API keys](api-keys.md): issue your first key, and look after the ones you have.
- [See your usage](usage.md): what your keys and webhooks are doing.
- [Step 1: Get access](../guides/01-getting-access.md): send a request with your new key.
