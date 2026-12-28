import { useMutation, useQueryClient } from '@tanstack/react-query'
import type { FormEvent } from 'react'
import { Link, useNavigate } from 'react-router'
import { api } from '../../api'
import { Field } from '../../components/Field'
import { useOptions } from '../../queries'
import type { Ticket } from '../../types'

export function NewTicketPage() {
  const options = useOptions()
  const queryClient = useQueryClient()
  const navigate = useNavigate()
  const add = useMutation({
    mutationFn: (ticket: object) => api<Ticket>('/tickets', ticket),
    onSuccess: async (ticket) => {
      await queryClient.invalidateQueries({ queryKey: ['tickets'] })
      navigate('/', { state: { added: ticket.number } })
    },
  })

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const form = new FormData(event.currentTarget)
    add.mutate({
      contact_id: Number(form.get('contact')),
      subject: form.get('subject'),
      message: form.get('message'),
      priority: form.get('priority'),
      assignee_id: form.get('assignee') ? Number(form.get('assignee')) : null,
    })
  }

  if (options.isError) return <p role="alert">The form could not be loaded.</p>
  if (!options.data) return <p>Loading…</p>

  // `pattern` stops text that is only spaces, which the server would refuse.
  return (
    <>
      <header className="page-header">
        <h1>New ticket</h1>
      </header>
      <form className="panel form" onSubmit={submit}>
        <Field label="Customer">
          {(id) => (
            <select id={id} name="contact" required defaultValue="">
              <option value="" disabled>
                Choose who got in touch
              </option>
              {options.data.organizations.map((organization) => (
                <optgroup key={organization.id} label={organization.name}>
                  {organization.contacts.map((contact) => (
                    <option key={contact.id} value={contact.id}>
                      {contact.name}, {organization.name}
                    </option>
                  ))}
                </optgroup>
              ))}
            </select>
          )}
        </Field>
        <Field label="Subject">
          {(id) => <input id={id} name="subject" required maxLength={200} pattern=".*\S.*" />}
        </Field>
        <Field label="What the customer said">
          {(id) => (
            <textarea
              id={id}
              name="message"
              required
              maxLength={10000}
              rows={6}
              onChange={(e) =>
                e.target.setCustomValidity(e.target.value.trim() ? '' : 'Enter the message.')
              }
            />
          )}
        </Field>
        <div className="row">
          <Field label="Priority">
            {(id) => (
              <select id={id} name="priority" defaultValue="Normal">
                {options.data.priorities.map((priority) => (
                  <option key={priority}>{priority}</option>
                ))}
              </select>
            )}
          </Field>
          <Field label="Assignee">
            {(id) => (
              <select id={id} name="assignee" defaultValue="">
                <option value="">Unassigned</option>
                {options.data.team.map((member) => (
                  <option key={member.id} value={member.id}>
                    {member.name}
                  </option>
                ))}
              </select>
            )}
          </Field>
        </div>
        {add.isError && <p role="alert">{add.error.message}</p>}
        <div className="actions">
          <button type="submit" className="button" disabled={add.isPending}>
            Add ticket
          </button>
          <Link to="/">Cancel</Link>
        </div>
      </form>
    </>
  )
}
