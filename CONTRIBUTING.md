# Contributing to the documentation

This page sets out how the Journey Alerts Client API documentation is structured and written. Follow it for every change, so that each page reads, and is laid out, like every other.

**On this page**

- [Principles](#principles)
- [Page types](#page-types)
- [Page templates](#page-templates)
  - [Guide pages](#guide-pages)
  - [Reference pages](#reference-pages)
  - [Example pages](#example-pages)
- [Headings](#headings)
- [Tables](#tables)
- [Notes and warnings](#notes-and-warnings)
- [Code and examples](#code-and-examples)
  - [Worked examples](#worked-examples)
  - [The journey planner section](#the-journey-planner-section)
  - [The Client Tools section](#the-client-tools-section)
- [Language](#language)
- [Terminology](#terminology)
- [Links](#links)
- [What must never appear](#what-must-never-appear)
- [Customer PDF](#customer-pdf)
- [Checking a change](#checking-a-change)

## Principles

- **Document what the API does, as a developer sees it.** Describe requests, responses, events and behaviour. Do not describe how Journey Alerts is built or operated.
- **Show complete, working requests.** Every request a page describes has an example that can be sent as written, with its response.
- **State each fact once.** Explain a behaviour in one place and link to it from the others. The [API reference](reference/README.md) holds the definitive description of every operation, type and field; the guides explain how to use them.
- **Write for people and for software agents alike.** Use consistent structure and exact terms, so that a page can be read in order or searched for one fact.

## Page types

| Page type | Purpose | Location |
|-----------|---------|----------|
| Overview | Introduces a part of the documentation and lists its pages | `README.md`, `guides/README.md`, `journey-planner/README.md`, `client-tools/README.md`, `reference/README.md`, `examples/README.md` |
| Guide | Explains how to complete one stage of an integration, one planning task, or one task in Client Tools, step by step | `guides/`, `journey-planner/`, `client-tools/` |
| Reference | Describes every operation, type, field, event, error and limit of one API | `reference/`, `journey-planner/reference.md` |
| Example | Explains how to run and read one example program | `examples/` |
| Agent guide | Orients a software agent that is reading or using the repository | `AGENTS.md` |
| Changelog | Records changes to the API and to this documentation, by date. The API has no version number | `CHANGELOG.md` |

## Page templates

Every page begins with the same three parts: a title, a summary, and a list of its sections.

```markdown
# Title

One to three sentences: what the page covers, and what the reader can do after reading it.

**On this page**

- [First section](#first-section)
  - [A subsection](#a-subsection)
- [Second section](#second-section)
- [Next steps](#next-steps)
```

- The title is the only level 1 heading.
- **On this page** lists every level 2 heading, and the level 3 headings beneath them. It does not list level 4 headings.
- A page with fewer than three level 2 headings may leave out **On this page**.

### Guide pages

After the opening, a guide has these sections, in this order:

| Section | Required | Contents |
|---------|----------|----------|
| `## Before you begin` | When the page has prerequisites | A list of what the reader needs, with links |
| Task sections | Yes | One level 2 heading for each task, in the order the reader performs them |
| `## Troubleshooting` | When there are known problems | A table with the columns **Symptom**, **Cause** and **Resolution** |
| `## Next steps` | Yes | A list of links: the next page first, then related pages, each with a short description |

A guide whose examples use recorded requests and responses carries the note described in [Worked examples](#worked-examples), straight after **On this page**.

### Reference pages

After the opening, a reference page has an endpoint table where the API has endpoints, then one section for each group of operations, types, events or errors, and ends with `## See also`.

In [`graphql-types.md`](reference/graphql-types.md), each type's fields are in the first table of its section, whose first column is headed **Field** and holds each field's name in code formatting. Keep that table first.

Each operation is described in this order: a signature block, a one-sentence description, an **Arguments** table, a **Returns** line, any rules or errors specific to the operation, and an **Example** with its request, variables and response.

### Example pages

After the opening, an example page has these sections, in this order: `## What the example covers`, `## Before you begin`, `## Install and run`, sections on using the example, `## Configuration`, `## Security`, `## Code structure`, `## Troubleshooting` and `## Next steps`. Leave out a section that does not apply.

## Headings

- Use sentence case: capitalise only the first word and proper nouns. `## Receive events`, not `## Receive Events`.
- Name a task section with an imperative verb: `## Register a regular journey`, `## Find stops`.
- Name a concept or reference section with a noun phrase: `## Journey ids and leg ids`, `## Rate limits`.
- Do not write a heading as a question, as a fragment of a sentence, or in colloquial terms. Write `## Using a messaging platform`, not `## With a messaging platform`; `## Troubleshooting`, not `## If it goes wrong`.
- Use the standard names for standard sections: `Before you begin`, `Troubleshooting`, `Best practices`, `Next steps`, `See also`, `Configuration`, `Security`.
- Do not skip levels: a level 3 heading sits under a level 2 heading.
- In the API reference, the heading for an operation or a type is its bare name, without code formatting, so that its anchor is the name in lower case: `### createJourney` links as `#createjourney`. Elsewhere, format an operation, type, field or event name in a heading as code: ``### The `journeyId` argument``.
- Changing a heading changes its link anchor. Update every link to it in the same change.

## Tables

- Every column has a header. A header cell is never empty: name what the column holds, including the first column (**Field**, **Setting**, **Environment**, **Event**, **Option**).
- Every body cell has a value. Where a value is the same as the row above, repeat it.
- Use a table for facts that share the same attributes. Use prose for explanation, and a list for steps.
- Start each cell with a capital letter when it is prose. Do not end a cell with a full stop unless it holds more than one sentence.
- Write `\|` for a vertical bar inside a cell.

## Notes and warnings

Use the alert syntax that GitHub renders, and nothing else, for text set apart from the flow of a page:

```markdown
> [!NOTE]
> Information the reader should notice, even when skimming.
```

| Alert | Use it for |
|-------|-----------|
| `[!NOTE]` | Information that helps, but that the reader can act without |
| `[!TIP]` | A better or quicker way to do something |
| `[!IMPORTANT]` | Information the reader needs to succeed |
| `[!WARNING]` | An action with consequences that are hard to undo, such as messaging a real person |
| `[!CAUTION]` | A risk to security or data, such as exposing an API key |

Keep an alert to a few sentences. Do not put an alert inside a table or a list.

## Code and examples

- Give every code block a language: `graphql`, `json`, `bash`, `javascript` or `text`. Use `text` for program output.
- Write GraphQL operations with variables, not with values written into the operation, and show the variables in a `json` block after the operation.
- Show a response in full, or say which part is shown.
- Use `YOUR_API_KEY` and `YOUR_CHANNEL_ID` for values the reader supplies. Use the made-up identifiers already used across the documentation for journeys, legs, users and events.
- An example program in `examples/` is the source of truth for its code. A guide that shows the whole program places the marker `<!-- embed: examples/<file> -->` on the line before the code block, and the block must match the file exactly.

### Worked examples

The steps of the integration guide follow one journey throughout: the 09:06 from Coventry to Birmingham New Street on 3 December 2026. Its requests and responses were recorded on that day. A page with worked examples carries this note after **On this page**:

```markdown
> [!NOTE]
> The examples on this page were recorded on 3 December 2026 and follow the 09:06 from Coventry to Birmingham New Street. Identifiers such as leg ids and `tripId` change with the timetable, so plan again for a departure that is still ahead before you send any of these requests. See [About the examples](README.md#about-the-examples).
```

The pages of the [Journey planner](journey-planner/README.md) section need journeys with changes, delays and cancellations, so they have examples of their own, and each page has a note with the date of the recording.

### The journey planner section

The `journey-planner/` section must be complete on its own, for a reader who only plans journeys:

- Describe every planning task there in full. A page can link to the other sections for getting an API key, errors and limits, live alerts and registering a journey, and for nothing that is needed to plan.
- [Step 3](guides/03-finding-a-journey.md) of the integration guide covers only what is needed to register a journey, and links to this section for the rest. The two can repeat the main requests, so change both when one changes.
- Link to OpenTripPlanner's documentation for the version the planner runs. When that version changes, update the version and the links in [Use OpenTripPlanner's documentation](journey-planner/README.md#use-opentripplanners-documentation) and in the [planner reference](journey-planner/reference.md).

### The Client Tools section

The `client-tools/` section describes the website at `client-tools.journey-alerts.com`, as a client's own users see it:

- Describe only what those users can do. What Journey Alerts does for them, such as setting up an integration, is something they ask for.
- Write the name of a button, a column or a choice in bold, exactly as the page shows it.
- Screenshots are in `client-tools/images/`. They show an invented organisation, and are taken by a program that supplies all of the data. Never add one that was taken from a real account. Give each a description of what it shows, for readers who cannot see it.
- When the page changes, change the text and take the screenshots again in the same change.

## Language

- Write in British English: *organisation*, *licence* (noun), *cancelled*, *programme* (but *computer program*).
- Address the reader as *you*. Refer to the service as *Journey Alerts*, not *we* or *us*.
- Use the present tense and the active voice: *Journey Alerts sends an event*, not *an event will be sent*.
- Write complete sentences. Do not use contractions (*do not*, not *don't*), abbreviations such as *e.g.* and *i.e.*, or colloquial phrases (*a first look round*, *worth knowing*, *up to you*, *pretend*).
- Be exact. Name the field, operation or event. Give numbers, units and limits.
- Write dates as *3 December 2026* and clock times in 24-hour form, *09:06*.
- Keep paragraphs to one idea. Do not wrap lines by hand: write each paragraph on one line.

## Terminology

Use these terms, and only these, for these things.

| Term | Meaning | Do not write |
|------|---------|--------------|
| API key | The credential sent with every request | token, secret, access key |
| Test environment, production environment | The two environments. Test keys begin `ja_test_`, production keys `ja_live_` | staging, sandbox, live environment |
| Journey | Everything registered in one request: one or more legs | trip, booking |
| Leg | One part of a journey, made on one service | segment, hop |
| Journey id, leg id | The id of a journey, and the id of a leg, which is the journey id, a `\|` and a part of its own | journey reference |
| Service | One run of a train, bus or other vehicle, identified by its `tripId` | train (unless it is one), trip |
| One-off journey, regular journey | A journey made once, and a journey made on chosen days of the week | single journey, recurring journey |
| Event | A notice sent to your system, on the Events API or to a webhook | notification, message |
| Webhook | An HTTPS address of the reader's that Journey Alerts sends events to. The program that answers there is the *endpoint* | callback, hook |
| Message | Text that Journey Alerts sends to a user on a messaging platform | notification, alert |
| Set point | A fixed moment in a journey at which an event is produced, such as five minutes before departure | timed event, trigger |
| Events-only platform | The platform `crm`, on which journeys produce events and nobody is messaged | CRM platform |
| Platform, channel | The messaging platform and the channel on it that a journey is registered on | provider, account |
| Stop id | A stop's `gtfsId`, such as `rail:COVNTRY` | stop code (unless another code type is meant) |
| Journey planner API | The endpoint for finding stops and planning journeys | OTP, trip planner |
| Region | An area Journey Alerts covers, named by a code such as `GB` | country, market |

## Links

- Use relative links between pages, and link to a section by its anchor.
- Make the link text say where it goes: *see [Rate limits](reference/errors-and-limits.md#rate-limits)*, not *see [here](reference/errors-and-limits.md#rate-limits)*.
- Link to external sites only for public standards, such as Standard Webhooks, the journey planner's own documentation, the Journey Alerts website, `www.journey-alerts.com`, where a page introduces the product, and Client Tools, `client-tools.journey-alerts.com`.

## What must never appear

The documentation is public. Never include:

- real API keys, phone numbers, email addresses (other than `api-support@journey-alerts.com`), user ids, journey ids or other identifiers of real people or accounts
- names of internal systems or services, or of the infrastructure the API runs on
- descriptions of how a request is processed behind the API

## Customer PDF

A PDF of the customer documentation is kept at [`pdf/journey-alerts-client-api.pdf`](pdf/journey-alerts-client-api.pdf). It is the guides, the journey planner section, the Client Tools section, the reference, the example guides and the [changelog](CHANGELOG.md), in one file, for download and circulation. The changelog is the last part. The print HTML beside the PDF is its generated source.

The markdown pages are the source. Do not edit the PDF or the print HTML directly. Whenever one of those pages, or a screenshot, changes, the pre-commit hook rebuilds both files and adds them to the commit. `npm install` at the repository root installs the hook. To rebuild it yourself, run `npm run docs:build-pdf`.

## Checking a change

Before a change is merged, it is checked automatically against the API's schema: every operation, type and field must be in the reference, every GraphQL example and its variables must be valid, every JSON example must parse, every table must be well formed, every link must resolve, every embedded program must match its file, and nothing private may appear. Read each change yourself as well: the check is a safety net, not a review.
