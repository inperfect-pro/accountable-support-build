export type Priority = 'Low' | 'Normal' | 'High' | 'Urgent'
export type Status = 'New' | 'Open' | 'Waiting on customer' | 'Solved'

export interface Person {
  id: number
  name: string
}

export interface Contact extends Person {
  job_title: string
  email: string
}

export interface Organization extends Person {
  contacts: Contact[]
}

export interface Options {
  team: Person[]
  organizations: Organization[]
  priorities: Priority[]
  statuses: Status[]
}

export interface Ticket {
  number: number
  subject: string
  contact: Person
  organization: Person
  priority: Priority
  status: Status
  assignee: Person | null
  created_at: string
  first_replied_at: string | null
  solved_at: string | null
  first_reply_due_at: string
  solve_due_at: string
  rating: Rating | null
  /** The customer's satisfaction link, once the ticket is solved. */
  rating_token: string | null
}

export interface Rating {
  score: number
  comment: string | null
  created_at: string
}

/** What a customer's satisfaction link shows. */
export interface RatingPage {
  number: number
  subject: string
  contact_name: string
  solved: boolean
  rating: Rating | null
}

export type EventKind =
  | 'customer_message'
  | 'reply'
  | 'note'
  | 'status_change'
  | 'priority_change'
  | 'assignee_change'

/** A message, or a change. A customer's message has no author. */
export interface TicketEvent {
  id: number
  kind: EventKind
  author: Person | null
  body: string | null
  old_value: string | null
  new_value: string | null
  created_at: string
}

export interface TicketDetail extends Ticket {
  contact_email: string
  events: TicketEvent[]
}
