import { api, getToken } from './api.js'

function component(components, type) {
  const row = (components || []).find((item) => (item.types || []).includes(type))
  return String(row?.long_name || row?.short_name || '').trim()
}

export function partsFromComponents(components) {
  const locality = component(components, 'sublocality')
    || component(components, 'sublocality_level_1')
    || component(components, 'neighborhood')
    || component(components, 'locality')
  const city = component(components, 'locality')
    || component(components, 'administrative_area_level_2')
    || component(components, 'administrative_area_level_3')
  const state = component(components, 'administrative_area_level_1')
  const postalCode = component(components, 'postal_code')
  return { locality, city, state, postalCode }
}

function labelFromParts(parts, fallback) {
  if (parts.locality && parts.city && parts.locality !== parts.city) return `${parts.locality}, ${parts.city}`
  return parts.locality || parts.city || fallback
}

async function nominatimReverse(lat, lng) {
  const geo = await fetch(`https://nominatim.openstreetmap.org/reverse?format=jsonv2&lat=${lat}&lon=${lng}`, {
    headers: { Accept: 'application/json' },
  }).then((r) => r.json())
  const a = geo.address || {}
  const locality = a.suburb || a.neighbourhood || a.village || a.town || a.city_district || a.city || ''
  const city = a.city || a.town || a.state_district || a.state || ''
  return {
    label: locality && city && locality !== city ? `${locality}, ${city}` : (locality || city || geo.display_name || ''),
    city,
    state: a.state || '',
    postalCode: a.postcode || '',
    formatted: geo.display_name || '',
  }
}

async function nominatimSearch(query) {
  const res = await fetch(`https://nominatim.openstreetmap.org/search?format=jsonv2&limit=1&addressdetails=1&q=${encodeURIComponent(query)}`)
  const rows = await res.json()
  const row = rows?.[0]
  if (!row) return null
  const a = row.address || {}
  return {
    label: String(row.display_name || query).split(',').slice(0, 2).join(',').trim(),
    lat: Number(row.lat),
    lng: Number(row.lon),
    city: a.city || a.town || a.state_district || '',
    state: a.state || '',
    postalCode: a.postcode || '',
  }
}

export async function reversePlace(lat, lng) {
  const fallback = `GPS (${Number(lat).toFixed(2)}, ${Number(lng).toFixed(2)})`
  if (getToken()) {
    try {
      const res = await api.get(`/geo/reverse?lat=${encodeURIComponent(lat)}&lng=${encodeURIComponent(lng)}`)
      const data = res.data
      if (data?.formatted_address || data?.address_components) {
        const parts = partsFromComponents(data.address_components)
        return {
          label: labelFromParts(parts, data.formatted_address || fallback),
          city: parts.city,
          state: parts.state,
          postalCode: parts.postalCode,
          formatted: data.formatted_address || '',
        }
      }
    } catch {
      /* fall through to the public geocoder */
    }
  }
  try {
    const place = await nominatimReverse(lat, lng)
    return {
      label: place.label || fallback,
      city: place.city,
      state: place.state,
      postalCode: place.postalCode,
      formatted: place.formatted,
    }
  } catch {
    return { label: fallback, city: '', state: '', postalCode: '', formatted: '' }
  }
}

export async function searchPlace(query) {
  const q = String(query || '').trim()
  if (!q) return null
  if (getToken()) {
    try {
      const res = await api.get(`/geo/geocode?query=${encodeURIComponent(q)}`)
      const row = Array.isArray(res.data) ? res.data[0] : null
      if (row?.lat != null && row?.lng != null) {
        const parts = partsFromComponents(row.address_components)
        return {
          label: labelFromParts(parts, row.formatted_address || q),
          lat: Number(row.lat),
          lng: Number(row.lng),
          city: parts.city,
          state: parts.state,
          postalCode: parts.postalCode,
        }
      }
    } catch {
      /* fall through */
    }
  }
  return nominatimSearch(q)
}
