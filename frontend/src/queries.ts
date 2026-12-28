import { useQuery } from '@tanstack/react-query'
import { api } from './api'
import type { Options, Ticket, TicketDetail } from './types'

export function useTickets() {
  return useQuery({ queryKey: ['tickets'], queryFn: () => api<Ticket[]>('/tickets') })
}

export function useOptions() {
  return useQuery({ queryKey: ['options'], queryFn: () => api<Options>('/options') })
}

export function useTicket(number: number) {
  return useQuery({
    queryKey: ['tickets', number],
    queryFn: () => api<TicketDetail>(`/tickets/${number}`),
    // A ticket that isn't there won't appear on a second try.
    retry: false,
  })
}
