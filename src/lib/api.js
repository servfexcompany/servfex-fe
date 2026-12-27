const API_URL = (import.meta.env.VITE_API_URL || 'https://api.servfex.com/api/v1').replace(/\/$/, '')

const TOKEN_KEY = 'servfex_jwt_auth_token'
const REFRESH_KEY = 'servfex_jwt_refresh_token'

export function apiOrigin() {
  try {
    return new URL(API_URL).origin
  } catch {
    return 'https://api.servfex.com'
  }
}

export function getToken() {
  return localStorage.getItem(TOKEN_KEY)
}

export function getRefreshToken() {
  return localStorage.getItem(REFRESH_KEY)
}

export function setTokens(token, refreshToken) {
  if (token) localStorage.setItem(TOKEN_KEY, token)
  if (refreshToken) localStorage.setItem(REFRESH_KEY, refreshToken)
}

export function clearTokens() {
  localStorage.removeItem(TOKEN_KEY)
  localStorage.removeItem(REFRESH_KEY)
}

async function parseBody(res) {
  const text = await res.text()
  if (!text) return {}
  try {
    return JSON.parse(text)
  } catch {
    return { message: text }
  }
}

function errorFrom(res, body) {
  const err = new Error(body?.error?.message || body?.message || `Request failed (${res.status})`)
  err.code = body?.error?.code || null
  err.status = res.status
  err.body = body
  return err
}

let refreshing = null

async function refreshSession() {
  const refreshToken = getRefreshToken()
  if (!refreshToken) return false
  if (!refreshing) {
    refreshing = fetch(`${API_URL}/auth/refresh`, {
      method: 'POST',
      headers: { Accept: 'application/json', 'Content-Type': 'application/json' },
      body: JSON.stringify({ refreshToken }),
    })
      .then(async (res) => {
        const body = await parseBody(res)
        if (!res.ok) return false
        const data = body.data || body
        const token = data.accessToken || data.token
        if (!token) return false
        setTokens(token, data.refreshToken || refreshToken)
        return true
      })
      .catch(() => false)
      .finally(() => {
        refreshing = null
      })
  }
  return refreshing
}

export async function request(path, { method = 'GET', body, auth = false, retry = true } = {}) {
  const headers = {
    Accept: 'application/json',
    'X-Request-ID': crypto.randomUUID ? crypto.randomUUID() : String(Date.now()),
    'X-Client-Platform': 'WEB',
  }
  if (body !== undefined) headers['Content-Type'] = 'application/json'
  const token = getToken()
  if (token) headers.Authorization = `Bearer ${token}`

  const res = await fetch(`${API_URL}${path}`, {
    method,
    headers,
    body: body !== undefined ? JSON.stringify(body) : undefined,
  })
  const payload = await parseBody(res)

  if (res.status === 401 && retry && token && !path.includes('/auth/')) {
    const ok = await refreshSession()
    if (ok) return request(path, { method, body, auth, retry: false })
    clearTokens()
  }

  if (!res.ok || payload.success === false) {
    throw errorFrom(res, payload)
  }
  return payload
}

export const api = {
  get: (path) => request(path),
  post: (path, body = {}) => request(path, { method: 'POST', body }),
  put: (path, body = {}) => request(path, { method: 'PUT', body }),
  patch: (path, body = {}) => request(path, { method: 'PATCH', body }),
  delete: (path) => request(path, { method: 'DELETE' }),
}

export { API_URL }
