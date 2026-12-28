import { useQuery } from '@tanstack/react-query'
import { api } from './api'
import type { Options, Ticket } from './types'

export function useTickets() {
  return useQuery({ queryKey: ['tickets'], queryFn: () => api<Ticket[]>('/tickets') })
}

export function useOptions() {
  return useQuery({ queryKey: ['options'], queryFn: () => api<Options>('/options') })
}
