import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { TopBar } from '../components/ui.jsx'
import { api } from '../lib/api.js'
import { fullAddress } from '../lib/catalog.js'
import { formatStamp } from '../lib/format.js'
import { useApp } from '../state/AppProvider.jsx'

export function AddressesScreen() {
  const app = useApp()
  const nav = useNavigate()
  const [adding, setAdding] = useState(false)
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

  async function save() {
    const loc = app.location || {}
    await api.post('/customer/addresses', {
      ...form,
      latitude: loc.lat,
      longitude: loc.lng,
      city: form.city || loc.label || '',
    })
    await app.refreshAddresses()
    setAdding(false)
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
          <input className="field" style={{ marginTop: 8 }} placeholder="City" value={form.city} onChange={(e) => setForm({ ...form, city: e.target.value })} />
          <button className="btn" style={{ marginTop: 12 }} disabled={!form.addressLine1 || !form.addressLine2} onClick={save}>Save Address</button>
        </div>
      </div>
    )
  }

  return (
    <div className="phone">
      <TopBar title="Saved Addresses" onBack={() => nav(-1)} />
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
        <button className="btn" style={{ marginTop: 16 }} onClick={() => setAdding(true)}>Add New Address</button>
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

  useEffect(() => {
    if (app.user.isGuest) return
    const lat = app.location?.lat
    const lng = app.location?.lng
    api.get(`/customer/support?lat=${lat || ''}&lng=${lng || ''}`).then((res) => setData(res.data)).catch(() => {})
  }, [app.user.isGuest, app.location])

  if (app.user.isGuest) {
    return (
      <div className="phone">
        <TopBar title="Help & Support" onBack={() => nav(-1)} />
        <div className="page empty">
          <p>Sign in to call your Business Operations Manager or create a support ticket.</p>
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
            <p className="muted">Call your hub manager or create a ticket for an order.</p>
            {data?.contact?.phone ? <a className="btn" href={`tel:${data.contact.phone}`} style={{ display: 'grid', placeItems: 'center', textDecoration: 'none' }}>Call BOM</a> : null}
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
