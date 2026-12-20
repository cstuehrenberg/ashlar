const uuidPattern = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i
const sessionCookieName = 'ashlar_session_id'

export function getSessionId(): string {
  const cookie = document.cookie
    .split(';')
    .map((part) => part.trim())
    .find((part) => part.startsWith(`${sessionCookieName}=`))

  const token = cookie ? decodeURIComponent(cookie.slice(sessionCookieName.length + 1)) : ''
  const sessionId = token.split('.', 1)[0]
  if (!uuidPattern.test(sessionId)) {
    throw new Error('The anonymous session cookie is missing or invalid. Reload the page and try again.')
  }
  return sessionId
}

export async function apiRequest(
  path: string,
  init: RequestInit = {},
  payload?: Record<string, unknown>
): Promise<Response> {
  const method = (init.method ?? 'GET').toUpperCase()
  const headers = new Headers(init.headers)
  let body = init.body

  if (payload) {
    if (method === 'POST' || method === 'PATCH' || method === 'PUT') {
      payload.sessionId = getSessionId()
    }
    headers.set('Content-Type', 'application/json')
    body = JSON.stringify(payload)
  }

  return fetch(path, { ...init, method, headers, body, credentials: 'same-origin' })
}

export async function readApiError(response: Response, fallback: string): Promise<string> {
  const result: unknown = await response.json().catch(() => null)
  if (typeof result === 'object' && result !== null) {
    if ('message' in result && typeof result.message === 'string') return result.message
    if ('error' in result && typeof result.error === 'string') return result.error
  }
  return fallback
}
