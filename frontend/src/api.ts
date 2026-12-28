/** Calls the backend's JSON API. Throws an Error with a message fit to show. */
export async function api<T>(path: string, body?: unknown, method?: string): Promise<T> {
  const response = await fetch(`/api${path}`, {
    method: method ?? (body === undefined ? 'GET' : 'POST'),
    headers: body === undefined ? undefined : { 'Content-Type': 'application/json' },
    body: body === undefined ? undefined : JSON.stringify(body),
  })
  if (!response.ok) {
    throw new Error(`The server could not do that (error ${response.status}).`)
  }
  return response.status === 204 ? (undefined as T) : ((await response.json()) as T)
}
