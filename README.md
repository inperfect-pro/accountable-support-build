# Accountable Support

The starting point for the optional Claude Code Projects lesson at the end of Week 2 Day 4. Accountable Support is a ticket system for the support team behind [Accountable](https://github.com/ed-donner/accountable).

Make your own copy with **Use this template** rather than a fork. The steps are in [course/instructions.md](course/instructions.md).

## Running the app

Install these first:

- [Node.js](https://nodejs.org/) 24 or later
- [uv](https://docs.astral.sh/uv/getting-started/installation/), which fetches Python 3.12 itself
- [Google Chrome](https://www.google.com/chrome/), only for the end-to-end tests

Then, in this folder:

```
npm run dev
```

The first run downloads what it needs. Open http://localhost:5180. The API runs on port 8780.

So far the app has the foundation (the ticket list, with search, filters and sortable columns, and a form to add a ticket), ticket detail, a knowledge base, customer satisfaction ratings and a dashboard. Opening a ticket shows its conversation and history, where you can reply, add an internal note, record the customer's answer, and change the status, priority or assignee. The knowledge base holds help articles that you can search, write and edit, each showing the tickets linked to it. A ticket has a panel where you can search the articles and link or unlink them. A solved ticket with no rating shows a "Rating link" in the list and on the ticket, which opens the page where the customer rates the answer from 1 to 5 and can leave a comment. No email is sent. The dashboard shows ticket volume by week, median reply and solve times by priority, SLA breaches and satisfaction over time. The ticket list and each ticket show the time left on the first reply and solving targets (SLA), mark one that is close (a fifth of its time or less) and flag one that is breached, and the list can be filtered to breached tickets. It starts with about 150 sample tickets, dated relative to the day the database is created. Changes are kept in `data/support.db`.

| Command | What it does |
|---|---|
| `npm run seed` | Puts the sample data back, after asking |
| `npm test` | Runs all the tests, including the end-to-end tests in Chrome |
| `npm run check:quick` | Runs the type checks and unit tests |

The end-to-end tests use ports 5181 and 8781 and a database of their own, so they can run while the app is running.
