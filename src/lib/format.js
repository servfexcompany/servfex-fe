export function money(value) {
  const n = Number(value)
  if (!Number.isFinite(n)) return '₹0'
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: 0,
  }).format(n)
}

export function percentOff(price, originalPrice) {
  const sell = Number(price)
  const orig = Number(originalPrice)
  if (!Number.isFinite(sell) || !Number.isFinite(orig) || !(orig > sell) || sell <= 0) return 0
  return Math.round(((orig - sell) / orig) * 100)
}

export function unitPriceText(price, unitLabel) {
  const raw = String(unitLabel || '').trim()
  const unit = raw.replace(/^\/+/, '').replace(/^per\s+/i, '').trim() || '1'
  return `${money(price)}/${unit}`
}

export function parseMoney(obj, ...keys) {
  if (obj == null) return 0
  for (const key of keys) {
    const raw = obj[key]
    if (raw == null || raw === '') continue
    const n = Number(raw)
    if (Number.isFinite(n)) return n
  }
  return 0
}

export function httpUrl(...candidates) {
  for (const candidate of candidates) {
    const value = String(candidate || '').trim()
    if (value.startsWith('http://') || value.startsWith('https://')) return value
  }
  return ''
}

export function locQuery(location) {
  if (!location || !Number.isFinite(location.lat) || !Number.isFinite(location.lng)) return ''
  return `latitude=${location.lat.toFixed(6)}&longitude=${location.lng.toFixed(6)}`
}

export function withLoc(path, location) {
  const q = locQuery(location)
  if (!q) return path
  return path.includes('?') ? `${path}&${q}` : `${path}?${q}`
}

export function digits10(value) {
  return String(value || '').replace(/\D/g, '').slice(-10)
}

function istYmd(value = new Date()) {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Kolkata',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(value)
}

export function formatWhen(date, slot) {
  if (!date && !slot) return ''
  const d = date ? new Date(`${date}T12:00:00+05:30`) : null
  let label = date || ''
  if (d && !Number.isNaN(d.getTime())) {
    const today = istYmd()
    const tomorrow = istYmd(new Date(new Date(`${today}T12:00:00+05:30`).getTime() + 86400000))
    if (date === today) label = 'Today'
    else if (date === tomorrow) label = 'Tomorrow'
    else {
      label = d.toLocaleDateString('en-IN', { weekday: 'short', day: 'numeric', month: 'short', timeZone: 'Asia/Kolkata' })
    }
  }
  return [label, slot].filter(Boolean).join(' • ')
}

export function formatClock(iso) {
  if (!iso) return ''
  const d = new Date(iso)
  if (Number.isNaN(d.getTime())) return iso
  return d.toLocaleTimeString('en-IN', { hour: 'numeric', minute: '2-digit', hour12: true })
}

export function formatStamp(iso) {
  if (!iso) return ''
  const d = new Date(iso)
  if (Number.isNaN(d.getTime())) return iso
  return d.toLocaleString('en-IN', {
    day: '2-digit',
    month: 'short',
    hour: 'numeric',
    minute: '2-digit',
    hour12: true,
  })
}

export function upcomingDates(count = 7) {
  const out = []
  const now = new Date()
  const ist = new Date(now.toLocaleString('en-US', { timeZone: 'Asia/Kolkata' }))
  for (let i = 0; i < count; i += 1) {
    const d = new Date(ist)
    d.setDate(ist.getDate() + i)
    const yyyy = d.getFullYear()
    const mm = String(d.getMonth() + 1).padStart(2, '0')
    const dd = String(d.getDate()).padStart(2, '0')
    out.push({
      date: `${yyyy}-${mm}-${dd}`,
      weekday: d.toLocaleDateString('en-IN', { weekday: 'short' }),
      day: d.getDate(),
    })
  }
  return out
}

export function uuid() {
  if (crypto?.randomUUID) return crypto.randomUUID()
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (c) => {
    const r = (Math.random() * 16) | 0
    const v = c === 'x' ? r : (r & 0x3) | 0x8
    return v.toString(16)
  })
}

export function parseChatBody(raw) {
  const body = String(raw || '').trim()
  if (body.startsWith('{')) {
    try {
      const obj = JSON.parse(body)
      if (obj.t === 'img') return { kind: 'IMAGE', text: 'Photo', imageUrl: obj.u || '' }
      if (obj.t === 'url') return { kind: 'LINK', text: obj.u || 'Link', linkUrl: obj.u || '' }
      if (obj.t === 'loc') {
        return {
          kind: 'LOCATION',
          text: obj.l || 'Current location',
          latitude: obj.lat,
          longitude: obj.lng,
        }
      }
    } catch {
      /* plain text */
    }
  }
  return { kind: 'TEXT', text: body }
}

export function fileToDataUri(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = () => resolve(String(reader.result || ''))
    reader.onerror = reject
    reader.readAsDataURL(file)
  })
}
