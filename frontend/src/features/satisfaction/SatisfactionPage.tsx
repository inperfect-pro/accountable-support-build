import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useState, type FormEvent } from 'react'
import { useParams } from 'react-router'
import { api } from '../../api'
import { Field } from '../../components/Field'
import type { RatingPage } from '../../types'

const SCORES = [
  [1, 'Very poor'],
  [2, 'Poor'],
  [3, 'Okay'],
  [4, 'Good'],
  [5, 'Very good'],
] as const

/** The page a customer opens from their link. It has no team navigation. */
export function SatisfactionPage() {
  const { token } = useParams()
  const path = `/satisfaction/${encodeURIComponent(token!)}`
  const queryClient = useQueryClient()
  const page = useQuery({ queryKey: ['satisfaction', token], queryFn: () => api<RatingPage>(path) })
  const send = useMutation({
    mutationFn: (rating: { score: number; comment: string }) => api<RatingPage>(path, rating),
    onSuccess: (rated) => {
      queryClient.setQueryData(['satisfaction', token], rated)
      queryClient.invalidateQueries({ queryKey: ['tickets'] })
    },
    // It may have been rated in another tab since this one loaded.
    onError: () => page.refetch(),
  })
  const [score, setScore] = useState(0)
  const [comment, setComment] = useState('')

  function submit(event: FormEvent) {
    event.preventDefault()
    send.mutate({ score, comment })
  }

  function content() {
    if (page.isError && !page.data) {
      return <p role="alert">This link could not be opened. Check that you have the whole link.</p>
    }
    if (!page.data) return <p>Loading…</p>
    const { number, subject, contact_name, solved, rating } = page.data

    return (
      <>
        <p className="rating-ticket">
          <span className="mono">#{number}</span> <strong>{subject}</strong>
        </p>
        {rating ? (
          <p role="status" className="notice">
            Thank you. You rated our answer {rating.score} out of 5.
            {rating.comment && <q>{rating.comment}</q>}
          </p>
        ) : !solved ? (
          <p>This ticket is not solved yet. You can rate our answer once it is.</p>
        ) : (
          <form onSubmit={submit}>
            <fieldset>
              <legend>Hello {contact_name}, how was our answer?</legend>
              <div className="scores">
                {SCORES.map(([value, label]) => (
                  <label key={value}>
                    <input
                      type="radio"
                      name="score"
                      required
                      checked={score === value}
                      onChange={() => setScore(value)}
                    />
                    <span className="mono">{value}</span>
                    {label}
                  </label>
                ))}
              </div>
            </fieldset>
            <Field label="Comment (optional)">
              {(id) => (
                <textarea
                  id={id}
                  rows={4}
                  maxLength={2000}
                  value={comment}
                  onChange={(e) => setComment(e.target.value)}
                />
              )}
            </Field>
            {send.isError && <p role="alert">Your rating could not be sent. Please try again.</p>}
            <button type="submit" className="button" disabled={send.isPending}>
              Send rating
            </button>
          </form>
        )}
      </>
    )
  }

  return (
    <main className="rating-page">
      <div className="panel">
        <h1>Accountable Support</h1>
        {content()}
      </div>
    </main>
  )
}
