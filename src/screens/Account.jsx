import { useEffect, useState } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import { TopBar } from '../components/ui.jsx'
import { api } from '../lib/api.js'
import { fullAddress } from '../lib/catalog.js'
import { reversePlace } from '../lib/geo.js'
import { formatStamp } from '../lib/format.js'
import { useApp } from '../state/AppProvider.jsx'

export function AddressesScreen() {
  const app = useApp()
  const nav = useNavigate()
  const [params] = useSearchParams()
  const returnToBook = params.get('next') === '/book'
  const [adding, setAdding] = useState(returnToBook && params.get('add') === '1')
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const [form, setForm] = useState({
    label: 'Home',
    addressLine1: '',
    addressLine2: '',
    landmark: '',
    city: '',
    state: '',
    postalCode: '',
    isDefault: true,
  })

  useEffect(() => { app.refreshAddresses() }, [])

  async function startAdd() {
    setError('')
    setAdding(true)
    const loc = app.location || {}
    if (!loc.lat || !loc.lng) return
    const place = await reversePlace(loc.lat, loc.lng)
    setForm((prev) => ({
      ...prev,
      city: prev.city || place.city || loc.city || '',
      state: prev.state || place.state || loc.state || '',
      postalCode: prev.postalCode || place.postalCode || loc.postalCode || '',
    }))
  }

  async function save() {
    const loc = app.location || {}
    setSaving(true)
    setError('')
    try {
      let city = form.city.trim()
      let state = form.state.trim()
      let postalCode = form.postalCode.trim()
      if ((!city || !state || !postalCode) && loc.lat && loc.lng) {
        const place = await reversePlace(loc.lat, loc.lng)
        city = city || place.city
        state = state || place.state
        postalCode = postalCode || place.postalCode
      }
      if (city.length < 2 || state.length < 2 || postalCode.length < 4) {
        throw new Error('Enter city, state, and pin code so this address can be saved')
      }
      if (!loc.lat || !loc.lng) throw new Error('Set your delivery location before saving an address')
      const res = await api.post('/customer/addresses', {
        label: form.label,
        addressLine1: form.addressLine1.trim(),
        addressLine2: form.addressLine2.trim(),
        landmark: form.landmark.trim() || undefined,
        city,
        state,
        postalCode,
        latitude: Number(loc.lat),
        longitude: Number(loc.lng),
        isDefault: Boolean(form.isDefault),
      })
      const saved = res.data?.address
      await app.refreshAddresses()
      if (saved?.id) {
        app.setLocation({
          label: `${saved.label || form.label} • ${saved.city || city}`,
          lat: Number(saved.latitude || loc.lat),
          lng: Number(saved.longitude || loc.lng),
          city: saved.city || city,
          state: saved.state || state,
          postalCode: saved.postalCode || postalCode,
          addressId: saved.id,
        })
      }
      if (returnToBook) {
        nav('/book')
        return
      }
      setAdding(false)
    } catch (err) {
      setError(err.message || 'Could not save this address')
    } finally {
      setSaving(false)
    }
  }

  if (adding) {
    return (
      <div className="phone">
        <TopBar title="Select Doorstep Location" onBack={() => setAdding(false)} />
        <div className="page">
          <div style={{ display: 'flex', gap: 8 }}>
            {['Home', 'Work', 'Other'].map((label) => (
              <button key={label} className={`chip ${form.label === label ? 'on' : ''}`} onClick={() => setForm({ ...form, label })}>{label}</button>
            ))}
          </div>
          <input className="field" style={{ marginTop: 8 }} placeholder="House / Flat / Door No. *" value={form.addressLine1} onChange={(e) => setForm({ ...form, addressLine1: e.target.value })} />
          <input className="field" style={{ marginTop: 8 }} placeholder="Apartment / Building / Street *" value={form.addressLine2} onChange={(e) => setForm({ ...form, addressLine2: e.target.value })} />
          <input className="field" style={{ marginTop: 8 }} placeholder="Landmark (Optional)" value={form.landmark} onChange={(e) => setForm({ ...form, landmark: e.target.value })} />
          <input className="field" style={{ marginTop: 8 }} placeholder="City *" value={form.city} onChange={(e) => setForm({ ...form, city: e.target.value })} />
          <input className="field" style={{ marginTop: 8 }} placeholder="State *" value={form.state} onChange={(e) => setForm({ ...form, state: e.target.value })} />
          <input className="field" style={{ marginTop: 8 }} placeholder="Pin code *" value={form.postalCode} onChange={(e) => setForm({ ...form, postalCode: e.target.value })} />
          {error ? <p style={{ color: 'var(--error)', marginTop: 8 }}>{error}</p> : null}
          <button className="btn" style={{ marginTop: 12 }} disabled={!form.addressLine1 || !form.addressLine2 || saving} onClick={save}>{saving ? 'Saving…' : 'Save Address'}</button>
        </div>
      </div>
    )
  }

  return (
    <div className="phone">
        <TopBar title="Saved Addresses" onBack={() => (returnToBook ? nav('/book') : nav(-1))} />
      <div className="page">
        <p className="muted">Manage your saved addresses</p>
        {!app.addresses.length ? <div className="empty">No Addresses Saved</div> : null}
        {app.addresses.map((addr) => (
          <div className="card" key={addr.id}>
            <strong>{addr.label}{addr.isDefault ? ' · Default' : ''}</strong>
            <div className="muted">{fullAddress(addr)}</div>
            <div style={{ display: 'flex', gap: 8, marginTop: 8 }}>
              <button className="btn outline" onClick={() => api.patch(`/customer/addresses/${addr.id}/default`, {}).then(app.refreshAddresses)}>Set as Default</button>
              <button className="btn danger" onClick={() => api.delete(`/customer/addresses/${addr.id}`).then(app.refreshAddresses)}>Delete</button>
            </div>
          </div>
        ))}
        <button className="btn" style={{ marginTop: 16 }} onClick={startAdd}>Add New Address</button>
      </div>
    </div>
  )
}

export function NotificationsScreen() {
  const app = useApp()
  const nav = useNavigate()
  useEffect(() => { app.refreshNotifications() }, [])
  return (
    <div className="phone">
      <TopBar
        title="Notifications"
        onBack={() => nav(-1)}
        right={<button className="linkish" onClick={() => api.patch('/notifications/read-all', {}).then(app.refreshNotifications)}>Mark all read</button>}
      />
      <div className="page">
        {!app.notifications.length ? <div className="empty">No notifications yet</div> : null}
        {app.notifications.map((n) => (
          <button
            key={n.id}
            className="card"
            style={{ width: '100%', textAlign: 'left' }}
            onClick={async () => {
              await api.patch(`/notifications/${n.id}/read`, {})
              app.refreshNotifications()
              if (n.serviceId) nav(`/service/${n.serviceId}`)
            }}
          >
            <strong>{n.title}</strong>
            {n.senderName ? <div className="linkish">{n.senderName}</div> : null}
            <div className="muted">{n.message}</div>
            <div className="muted">{formatStamp(n.sentAt)}</div>
          </button>
        ))}
      </div>
    </div>
  )
}

export function SupportScreen() {
  const app = useApp()
  const nav = useNavigate()
  const [data, setData] = useState(null)
  const [bookingId, setBookingId] = useState('')
  const [issue, setIssue] = useState('')
  const [mode, setMode] = useState('home')
  const [error, setError] = useState('')
  const hubPhone = data?.contact?.hubPhone || app.coverage?.nearestHubContact?.hubPhone || ''

  useEffect(() => {
    if (app.user.isGuest) return
    const lat = app.location?.lat
    const lng = app.location?.lng
    api.get(`/customer/support?lat=${lat || ''}&lng=${lng || ''}`)
      .then((res) => { setData(res.data); setError('') })
      .catch((err) => setError(err.message || 'Could not load support'))
  }, [app.user.isGuest, app.location])

  if (app.user.isGuest) {
    return (
      <div className="phone">
        <TopBar title="Help & Support" onBack={() => nav(-1)} />
        <div className="page empty">
          <p>Sign in to connect with our support team or create a support ticket.</p>
          <button className="btn" onClick={() => { app.requireAuth('/support'); nav('/auth?next=/support') }}>Sign in</button>
        </div>
      </div>
    )
  }

  return (
    <div className="phone">
      <TopBar title="Help & Support" onBack={() => nav(-1)} />
      <div className="page">
        {mode === 'home' ? (
          <>
            <p className="muted">Connect with our support team or create a ticket for an order.</p>
            {error ? <p style={{ color: 'var(--error)' }}>{error}</p> : null}
            {hubPhone ? (
              <a className="btn" href={`tel:${hubPhone}`} style={{ display: 'grid', placeItems: 'center', textDecoration: 'none' }}>Connect with our support team</a>
            ) : (
              <p className="muted">The hub support number is not available yet.</p>
            )}
            <button className="btn outline" style={{ marginTop: 8 }} onClick={() => setMode('pick')}>Create a ticket</button>
            {(data?.openTickets || []).map((t) => (
              <button key={t.ticketId || t.bookingId} className="row-btn" onClick={() => nav(`/chat/${t.bookingId}`)}>
                Open ticket · {t.bookingNumber || t.bookingId}
              </button>
            ))}
          </>
        ) : null}
        {mode === 'pick' ? (
          <>
            <div className="h2">Choose order</div>
            {(data?.eligibleBookings || []).map((b) => (
              <button key={b.id} className="row-btn" onClick={() => { setBookingId(b.id); setMode('issue') }}>
                {b.bookingNumber || b.serviceName || b.id}
              </button>
            ))}
          </>
        ) : null}
        {mode === 'issue' ? (
          <>
            <div className="h2">What's the issue?</div>
            <textarea className="field" value={issue} onChange={(e) => setIssue(e.target.value)} />
            <button
              className="btn"
              style={{ marginTop: 8 }}
              disabled={issue.trim().length < 5}
              onClick={async () => {
                const res = await api.post('/customer/support/tickets', { bookingId, issue: issue.trim() })
                nav(`/chat/${res.data?.bookingId || bookingId}`)
              }}
            >
              Send ticket
            </button>
          </>
        ) : null}
      </div>
    </div>
  )
}
