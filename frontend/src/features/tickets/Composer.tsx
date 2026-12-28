import { useState, type FormEvent } from 'react'
import { Field } from '../../components/Field'
import type { TicketDetail } from '../../types'
import { useTicketAction } from './useTicketAction'

const KINDS = [
  { kind: 'reply', label: 'Reply', send: 'Send reply' },
  { kind: 'note', label: 'Internal note', send: 'Add note' },
  { kind: 'customer_message', label: 'Customer’s answer', send: 'Record answer' },
] as const

type Kind = (typeof KINDS)[number]['kind']

export function Composer({ ticket }: { ticket: TicketDetail }) {
  const [kind, setKind] = useState<Kind>('reply')
  const [body, setBody] = useState('')
  const add = useTicketAction<{ kind: Kind; body: string }>(ticket.number, '/messages', 'POST')
  const chosen = KINDS.find((k) => k.kind === kind)!
  // The team writes as the assignee, so there has to be one.
  const needsAssignee = kind !== 'customer_message' && !ticket.assignee

  function submit(event: FormEvent) {
    event.preventDefault()
    add.mutate({ kind, body }, { onSuccess: () => setBody('') })
  }

  return (
    <form className="panel composer" onSubmit={submit}>
      <fieldset className="choices" aria-label="What to add">
        {KINDS.map((option) => (
          <label key={option.kind}>
            <input
              type="radio"
              name="kind"
              checked={kind === option.kind}
              onChange={() => setKind(option.kind)}
            />
            {option.label}
          </label>
        ))}
      </fieldset>
      <Field label="Message">
        {(id) => (
          <textarea
            id={id}
            rows={5}
            required
            maxLength={10000}
            value={body}
            disabled={add.isPending}
            onChange={(e) => setBody(e.target.value)}
          />
        )}
      </Field>
      {needsAssignee && <p>Choose an assignee to write as before adding this.</p>}
      {add.isError && <p role="alert">{add.error.message}</p>}
      <div className="actions">
        <button
          type="submit"
          className="button"
          disabled={add.isPending || needsAssignee || !body.trim()}
        >
          {chosen.send}
        </button>
        {ticket.assignee && kind !== 'customer_message' && (
          <span className="secondary">Writing as {ticket.assignee.name}</span>
        )}
      </div>
    </form>
  )
}
