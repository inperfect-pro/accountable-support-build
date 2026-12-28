import type { Options, Ticket } from '../../types'

export const options: Options = {
  team: [
    { id: 1, name: 'Amara Singh' },
    { id: 2, name: 'Jordan Blake' },
  ],
  organizations: [
    {
      id: 1,
      name: 'Harbor & Pine',
      contacts: [{ id: 1, name: 'Sam Carter', job_title: 'Owner', email: 'sam@harbor.example' }],
    },
    {
      id: 2,
      name: 'Lantern Hotels',
      contacts: [
        {
          id: 2,
          name: 'Elena Petrova',
          job_title: 'Head of Operations',
          email: 'elena@lantern.example',
        },
      ],
    },
    {
      id: 3,
      name: 'Northlight Dental',
      contacts: [
        {
          id: 3,
          name: 'Priya Nair',
          job_title: 'Practice Manager',
          email: 'priya@northlight.example',
        },
      ],
    },
  ],
  priorities: ['Low', 'Normal', 'High', 'Urgent'],
  statuses: ['New', 'Open', 'Waiting on customer', 'Solved'],
}

function ticket(number: number, changes: Partial<Ticket>): Ticket {
  const organization = options.organizations[number - 1001]
  return {
    number,
    subject: 'Subject',
    contact: organization.contacts[0],
    organization,
    priority: 'Normal',
    status: 'New',
    assignee: null,
    created_at: `2030-03-0${number - 1000}T09:00:00Z`,
    first_reply_due_at: `2030-03-0${number - 1000}T17:00:00Z`,
    solve_due_at: `2030-03-0${number - 999}T09:00:00Z`,
    first_replied_at: null,
    solved_at: null,
    rating: null,
    rating_token: null,
    ...changes,
  }
}

export const tickets: Ticket[] = [
  ticket(1001, {
    subject: 'Printer offline',
    priority: 'Low',
    status: 'Solved',
    assignee: options.team[0],
    first_replied_at: '2030-03-01T10:00:00Z',
    solved_at: '2030-03-01T12:00:00Z',
    rating: { score: 4, comment: 'All working now.', created_at: '2030-03-02T09:00:00Z' },
    rating_token: 'abc',
  }),
  ticket(1002, {
    subject: 'Cannot take bookings',
    priority: 'Urgent',
    status: 'Open',
    assignee: options.team[1],
  }),
  ticket(1003, { subject: 'Reminders sent twice' }),
]
