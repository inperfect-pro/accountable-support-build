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

So far the app has the foundation (the ticket list, with search, filters and sortable columns, and a form to add a ticket) and a knowledge base of help articles that you can search, write and edit, each showing the tickets linked to it. Each ticket in the list shows the time left on its first reply and solving targets (SLA), marks one that is close (a fifth of its time or less) and flags one that is breached, and the list can be filtered to breached tickets. It starts with about 150 sample tickets, dated relative to the day the database is created. Changes are kept in `data/support.db`.

| Command | What it does |
|---|---|
| `npm run seed` | Puts the sample data back, after asking |
| `npm test` | Runs all the tests, including the end-to-end tests in Chrome |
| `npm run check:quick` | Runs the type checks and unit tests |

The end-to-end tests use ports 5181 and 8781 and a database of their own, so they can run while the app is running.
