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
}
