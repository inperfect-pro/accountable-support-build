import { useMutation, useQueryClient } from '@tanstack/react-query'
import { api } from '../../api'
import type { TicketDetail } from '../../types'

/** Sends something about one ticket, and shows the ticket the server answers with. */
export function useTicketAction<T>(number: number, path: string, method: 'POST' | 'PATCH') {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (body: T) => api<TicketDetail>(`/tickets/${number}${path}`, body, method),
    // One at a time, so an earlier answer never overwrites a later one.
    scope: { id: `ticket-${number}` },
    onSuccess: async (ticket) => {
      queryClient.setQueryData(['tickets', number], ticket)
      await queryClient.invalidateQueries({ queryKey: ['tickets'], exact: true })
    },
  })
}
