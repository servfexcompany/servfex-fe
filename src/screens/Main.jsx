import { useEffect, useMemo, useState } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import { Bell, CheckCircle, ChevronDown, Headset, Headphones, MapPin, Search, Shield, Truck, Wallet } from 'lucide-react'
import { BottomNav, DeskNav, LocationSheet, ServiceCard, SubPackageSheet, useAddHandler } from '../components/ui.jsx'
import { fullAddress, sectionEnabled } from '../lib/catalog.js'
import { formatWhen, money } from '../lib/format.js'
import { BOOKING_TABS, bookingTabById, bookingsForTab, defaultBookingsTab, statusMeta } from '../lib/status.js'
import { useApp } from '../state/AppProvider.jsx'

const WHY = [
  { icon: CheckCircle, title: 'Verified Professionals', desc: 'Every expert undergoes strict identity verification and background vetting.' },
  { icon: Wallet, title: 'Transparent Pricing', desc: 'Standard rates with zero hidden charges. Pay after job satisfaction.' },
  { icon: Truck, title: 'Live Tracking', desc: 'Track your specialist live on the map from dispatch to your door.' },
  { icon: Shield, title: 'Secure Booking', desc: 'Encrypted payments and contactless QR-based arrival verification.' },
  { icon: Headphones, title: 'Dedicated Support', desc: '24/7 in-app assistance for rescheduling, queries, and refunds.' },
]

export function MainScreen() {
  const app = useApp()
  const nav = useNavigate()
  const [params, setParams] = useSearchParams()
  const tab = params.get('tab') || 'home'
  const [sheet, setSheet] = useState(false)
  const [picker, setPicker] = useState(null)
  const add = useAddHandler()

  function setTab(next, extra = {}) {
    if (next === 'home') {
      setParams({})
      return
    }
    setParams({ tab: next, ...extra })
  }

  function gated(path) {
    if (app.user.isGuest) {
      app.requireAuth(path)
      nav(`/auth?next=${encodeURIComponent(path)}`)
      return
    }
    nav(path)
  }

  return (
    <div className="phone">
      <DeskNav
        tab={tab}
        onTab={setTab}
        cartCount={app.cart.length}
        locationLabel={app.location?.label}
        unreadCount={app.unreadCount}
        onLocation={() => setSheet(true)}
        onSearch={() => nav('/search')}
        onSupport={() => gated('/support')}
        onNotifications={() => gated('/notifications')}
      />
      {tab === 'home' && <HomeTab onSheet={() => setSheet(true)} onAdd={(svc) => add(svc, null, (s, p) => setPicker({ s, p }))} gated={gated} />}
      {tab === 'cart' && <CartTab />}
      {tab === 'bookings' && <BookingsTab gated={gated} initialView={params.get('view')} />}
      {tab === 'profile' && <ProfileTab gated={gated} setTab={setTab} />}

      {tab !== 'cart' && app.cart.length > 0 ? (
        <button className="cart-bar" onClick={() => setTab('cart')}>
          <div>
            <strong>{app.cart.map((i) => i.packageName || i.serviceName).join(', ')}</strong>
            <div className="muted">{app.cart.length} item(s) · {money(app.cartTotal)}</div>
          </div>
          <span className="linkish">View Cart</span>
        </button>
      ) : null}

      {tab === 'cart' && app.cart.length > 0 && !app.outOfServiceArea ? (
        <div className="checkout-bar">
          <div>
            <div className="muted">Total payable</div>
            <strong>{money(app.cartTotal)}</strong>
          </div>
          <button className="btn" style={{ width: 160 }} onClick={() => {
            if (app.user.isGuest) {
              app.requireAuth('/book')
              nav('/auth?next=/book')
            } else nav('/book')
          }}>Select slot</button>
        </div>
      ) : null}

      <BottomNav tab={tab} onTab={setTab} cartCount={app.cart.length} />
      {sheet ? <LocationSheet onClose={() => setSheet(false)} /> : null}
      {picker ? <SubPackageSheet service={picker.s} pkg={picker.p} onClose={() => setPicker(null)} /> : null}
      {app.toast ? (
        <div className="toast">
          <span>{app.toast.message}</span>
          {app.toast.action ? <button className="linkish" style={{ color: '#fff' }} onClick={() => { setTab(app.toast.action.tab); app.setToast(null) }}>{app.toast.action.label}</button> : null}
        </div>
      ) : null}
    </div>
  )
}

function HomeTab({ onSheet, onAdd, gated }) {
  const app = useApp()
  const nav = useNavigate()
  const layout = app.layout
  const hints = layout?.searchHints || ['Sofa Cleaning']
  const [hint, setHint] = useState(0)
  const [slide, setSlide] = useState(0)
  const slides = (layout?.slides || []).filter((s) => s.isActive)

  useEffect(() => {
    const t = setInterval(() => setHint((n) => (n + 1) % hints.length), 2500)
    return () => clearInterval(t)
  }, [hints.length])

  useEffect(() => {
    if (slides.length < 2) return undefined
    const t = setInterval(() => setSlide((n) => (n + 1) % slides.length), 4000)
    return () => clearInterval(t)
  }, [slides.length])

  useEffect(() => {
    if (!app.toast) return undefined
    const t = setTimeout(() => app.setToast(null), 2800)
    return () => clearTimeout(t)
  }, [app.toast, app])

  const sections = (layout?.serviceSections || []).filter((s) => s.enabled !== false)
  const phone = app.coverage.nearestHubContact?.phone

  return (
    <div className="screen">
      {sectionEnabled(layout, 'SEC-HERO') ? (
        <div className="home-hero">
          <div className="hero-row">
            <div>
              <div className="delivering">DELIVERING TO</div>
              <button className="loc-btn" onClick={onSheet}>
                <MapPin size={16} /> {app.location?.label || 'Select location'} <ChevronDown size={16} />
              </button>
            </div>
            <div style={{ display: 'flex' }}>
              <button className="icon-btn" style={{ color: '#fff' }} onClick={() => gated('/support')}><Headset size={20} /></button>
              <button className="icon-btn" style={{ color: '#fff', position: 'relative' }} onClick={() => gated('/notifications')}>
                <Bell size={20} />
                {app.unreadCount > 0 ? <span className="badge" style={{ right: 6, background: '#ef4444' }} /> : null}
              </button>
            </div>
          </div>
          {sectionEnabled(layout, 'SEC-SEARCH-BAR') ? (
            <button className="searchbar" onClick={() => nav('/search')}>
              <Search size={18} /> Search for '{hints[hint]}'
            </button>
          ) : null}
        </div>
      ) : null}

      {!app.location ? (
        <div className="set-loc">
          <div>
            <strong>Set your delivery location</strong>
            <div>GPS helps us show doorstep services near you.</div>
          </div>
          <button className="btn" style={{ width: 88, minHeight: 36 }} onClick={onSheet}>Select</button>
        </div>
      ) : null}

      {sectionEnabled(layout, 'SEC-PROMO-PAGER') && slides[slide] ? (
        <>
          <div
            className="promo"
            onClick={() => {
              const s = slides[slide]
              if (s.targetCategoryId) nav(`/category/${s.targetCategoryId}`)
              else if (!s.imageUrl) nav('/search')
            }}
          >
            <div
              className="promo-slide"
              style={{
                backgroundColor: slides[slide].bgColor,
                backgroundImage: slides[slide].imageUrl ? `linear-gradient(transparent, rgba(0,0,0,.45)), url(${slides[slide].imageUrl})` : undefined,
              }}
            >
              {slides[slide].imageUrl ? null : (
                <>
                  <span className="tag" style={{ color: slides[slide].accentColor }}>{slides[slide].tag}</span>
                  <h3>{slides[slide].headline}</h3>
                  <div>{slides[slide].subtext}</div>
                </>
              )}
            </div>
          </div>
          <div className="dots">{slides.map((s, i) => <span key={s.id || i} className={`dot ${i === slide ? 'on' : ''}`} />)}</div>
        </>
      ) : null}

      {app.outOfServiceArea ? (
        <div className="oor">
          <strong>Not available in your location</strong>
          <p className="muted">{app.coverage.message}</p>
          {app.coverage.nearestHubContact ? (
            <div>{app.coverage.nearestHubContact.managerName} · {app.coverage.nearestHubContact.hubName}</div>
          ) : null}
          {phone ? <a className="linkish" href={`tel:${phone}`}>Call hub manager</a> : null}
        </div>
      ) : null}

      {sectionEnabled(layout, 'SEC-CATEGORIES') ? (
        <div className="section">
          <div className="h2">Categories</div>
          <div className="grid-4" style={{ marginTop: 12 }}>
            {app.categories.map((cat) => (
              <button key={cat.id} className="cat" onClick={() => nav(`/category/${cat.id}`)}>
                {cat.imageUrl ? <img src={cat.imageUrl} alt="" /> : <div className="ph" />}
                <span>{cat.name}</span>
              </button>
            ))}
          </div>
        </div>
      ) : null}

      {sections.map((section) => {
        const ids = section.serviceIds || []
        const list = (section.services?.length ? section.services : app.services.filter((s) => ids.includes(s.id) || ids.length === 0))
        const resolved = ids.length ? app.services.filter((s) => ids.includes(s.id)) : (section.services?.length ? section.services : app.services.filter((s) => s.isPopular))
        const preview = (resolved.length ? resolved : list).slice(0, 8)
        if (!preview.length && !app.catalogLoading) return null
        return (
          <div className="section" key={section.id}>
            <div style={{ display: 'flex', justifyContent: 'space-between' }}>
              <div>
                <div className="h2">{section.title || 'Popular Services'}</div>
                <div className="muted">{section.subtitle}</div>
              </div>
              {resolved.length > 8 ? <button className="linkish" onClick={() => nav(`/section/${section.id}`)}>View more</button> : null}
            </div>
            <div className="svc-grid">
            {preview.map((svc) => (
              <ServiceCard
                key={svc.id}
                service={svc}
                inCart={app.inCart(svc.id)}
                outOfArea={app.outOfServiceArea}
                onOpen={() => nav(`/service/${svc.id}`)}
                onAdd={() => onAdd(svc)}
                onCallHub={() => phone && (window.location.href = `tel:${phone}`)}
              />
            ))}
            </div>
          </div>
        )
      })}

      {sectionEnabled(layout, 'SEC-WHY-CHOOSE') ? (
        <div className="why">
          <div className="wrap">
          <div className="h1">Why Choose ServFex?</div>
          <div className="why-grid">
          {WHY.map((row) => {
            const Icon = row.icon
            return (
              <div className="why-row" key={row.title}>
                <div className="why-ico"><Icon size={18} /></div>
                <div>
                  <strong>{row.title}</strong>
                  <div className="muted">{row.desc}</div>
                </div>
              </div>
            )
          })}
          </div>
          </div>
        </div>
      ) : null}
    </div>
  )
}

function CartTab() {
  const app = useApp()
  const nav = useNavigate()
  if (!app.cart.length) {
    return (
      <div className="screen empty">
        <div className="h2">{app.outOfServiceArea ? 'Outside service area' : 'Your cart is empty'}</div>
        <p>Add a service from Home to book it from here.</p>
        <button className="btn" onClick={() => nav('/')}>Browse services</button>
      </div>
    )
  }
  return (
    <div className="screen page">
      <div className="h1" style={{ marginBottom: 8 }}>Cart</div>
      <div className="cart-layout">
      <div>
      {app.cart.map((item) => (
        <div className="card" key={`${item.serviceId}|${item.packageId}`} style={{ display: 'flex', gap: 10 }}>
          {item.imageUrl ? <img src={item.imageUrl} alt="" style={{ width: 72, height: 72, borderRadius: 12, objectFit: 'cover' }} /> : <div className="ph" style={{ width: 72, height: 72, borderRadius: 12, background: '#eee' }} />}
          <div style={{ flex: 1 }}>
            <strong>{item.serviceName}</strong>
            <div className="muted">{item.packageName} × {item.quantity}</div>
            <div className="muted">{item.durationText}</div>
          </div>
          <div>
            <strong>{money(item.unitPrice * item.quantity)}</strong>
            <button className="icon-btn" onClick={() => app.persistCart(app.cart.filter((row) => !(row.serviceId === item.serviceId && row.packageId === item.packageId)))}>✕</button>
          </div>
        </div>
      ))}
      </div>
      <div className="card">
        <strong>Price summary</strong>
        <div style={{ display: 'flex', justifyContent: 'space-between', marginTop: 8 }}><span>Item total</span><span>{money(app.cartTotal)}</span></div>
        <div style={{ display: 'flex', justifyContent: 'space-between', marginTop: 8 }}><strong>Total payable</strong><strong>{money(app.cartTotal)}</strong></div>
      </div>
      </div>
    </div>
  )
}

function BookingsTab({ gated, initialView }) {
  const app = useApp()
  const nav = useNavigate()
  const requestedView = BOOKING_TABS.some((tab) => tab.id === initialView) ? initialView : ''
  const [sub, setSub] = useState(requestedView || 'upcoming')
  const [userPicked, setUserPicked] = useState(Boolean(requestedView))
  useEffect(() => {
    if (!app.user.isGuest) app.refreshBookings()
  }, [app.user.isGuest])
  useEffect(() => {
    if (requestedView) {
      setSub(requestedView)
      setUserPicked(true)
    }
  }, [requestedView])
  useEffect(() => {
    if (userPicked || app.bookingsLoading || app.bookingsError) return
    setSub(defaultBookingsTab(app.bookings, ''))
  }, [userPicked, app.bookings, app.bookingsLoading, app.bookingsError])
  if (app.user.isGuest) {
    return (
      <div className="screen empty guest-actions">
        <div className="h2">Manage Your Bookings</div>
        <p>Track active appointments and past receipts after you sign in.</p>
        <button className="btn" onClick={() => gated('/?tab=bookings')}>Log In / Register</button>
      </div>
    )
  }
  const tab = bookingTabById(sub)
  const rows = bookingsForTab(app.bookings, tab.id)
  const completedCount = bookingsForTab(app.bookings, 'completed').length
  return (
    <div className="screen">
      <div className="page" style={{ background: '#fff' }}>
        <div className="h1">My Bookings</div>
        <p className="muted">Track active appointments and past receipts</p>
      </div>
      <div className="tabs">
        {BOOKING_TABS.map((t) => (
          <button
            key={t.id}
            className={`tab ${sub === t.id ? 'on' : ''}`}
            onClick={() => {
              setUserPicked(true)
              setSub(t.id)
            }}
          >
            {t.label} ({bookingsForTab(app.bookings, t.id).length})
          </button>
        ))}
      </div>
      <div className="page">
        {app.bookingsLoading ? <div className="empty">Loading bookings…</div> : null}
        {app.bookingsError ? <div className="empty">{app.bookingsError}</div> : null}
        {!app.bookingsLoading && !app.bookingsError && !rows.length ? (
          <div className="empty">
            <div>No {tab.label} Bookings</div>
            {tab.id === 'upcoming' && completedCount ? (
              <button className="btn" style={{ marginTop: 12, width: 'auto' }} onClick={() => { setUserPicked(true); setSub('completed') }}>
                View completed bookings
              </button>
            ) : null}
          </div>
        ) : null}
        <div className="book-grid">
        {rows.map((b) => (
          <button key={b.id} className="card" style={{ width: '100%', textAlign: 'left' }} onClick={() => nav(`/booking/${b.id}`)}>
            <div style={{ display: 'flex', justifyContent: 'space-between' }}>
              <span className="muted">#{b.bookingNumber}</span>
              <span className="chip">{statusMeta(b.status).text}</span>
            </div>
            <div className="title" style={{ marginTop: 8 }}>{b.serviceName}</div>
            {b.packageName ? <div className="muted">{b.packageName}</div> : null}
            {b.vendorName ? <div className="muted">Provided by {b.vendorName}</div> : null}
            <div className="muted">{formatWhen(b.scheduledDate, b.scheduledTimeSlot)}</div>
            <div style={{ display: 'flex', justifyContent: 'space-between', marginTop: 10 }}>
              <strong>{money(b.totalAmount)}</strong>
              {statusMeta(b.status).track ? <span className="linkish">Track</span> : null}
            </div>
          </button>
        ))}
        </div>
      </div>
    </div>
  )
}

function ProfileTab({ gated, setTab }) {
  const app = useApp()
  const nav = useNavigate()
  const [confirm, setConfirm] = useState(false)
  useEffect(() => {
    if (!app.user.isGuest) app.refreshBookings()
  }, [app.user.isGuest])
  if (app.user.isGuest) {
    return (
      <div className="screen empty guest-actions">
        <div className="h2">Welcome to ServFex</div>
        <p>Log in to manage addresses, bookings, and support.</p>
        <button className="btn" onClick={() => gated('/?tab=profile')}>Log In / Register</button>
        <button className="btn outline" style={{ marginTop: 8 }} onClick={() => nav('/support')}>Help & Support</button>
      </div>
    )
  }
  return (
    <div className="screen page">
      <div className="profile-grid">
      <div>
      <div className="card" style={{ display: 'flex', gap: 12, alignItems: 'center' }}>
        {app.user.profilePhotoUrl ? <img src={app.user.profilePhotoUrl} alt="" style={{ width: 64, height: 64, borderRadius: 99, objectFit: 'cover' }} /> : <div className="logo-sq" style={{ width: 64, height: 64, margin: 0 }} />}
        <div>
          <div className="h2">{app.user.name}</div>
          <div className="muted">{app.user.phone}</div>
          <div className="muted">{app.user.email}</div>
        </div>
      </div>
      <button className="btn danger" style={{ marginTop: 16 }} onClick={() => setConfirm(true)}>Sign Out</button>
      </div>
      <div>
      <div className="card">
        <div className="muted">Account & Preferences</div>
        <button className="row-btn" onClick={() => gated('/addresses')}>Saved Addresses</button>
        <button className="row-btn" onClick={() => setTab('bookings', { view: 'completed' })}>Booking History</button>
        {app.bookingsLoading ? <div className="muted" style={{ padding: '8px 0' }}>Loading booking history…</div> : null}
        {app.bookingsError ? <div className="muted" style={{ padding: '8px 0', color: 'var(--error)' }}>{app.bookingsError}</div> : null}
        {!app.bookingsLoading && !app.bookingsError && !app.bookings.length ? <div className="muted" style={{ padding: '8px 0' }}>No bookings yet</div> : null}
        {app.bookings.slice(0, 5).map((b) => (
          <button key={b.id} className="row-btn" onClick={() => nav(`/booking/${b.id}`)}>
            <strong>{b.serviceName}</strong>
            <div className="muted">#{b.bookingNumber} · {statusMeta(b.status).text}</div>
          </button>
        ))}
        <button className="row-btn" onClick={() => gated('/notifications')}>Notifications</button>
      </div>
      <div className="card">
        <div className="muted">Support & Legal</div>
        <button className="row-btn" onClick={() => nav('/support')}>Help & Support</button>
      </div>
      </div>
      </div>
      {confirm ? (
        <div className="sheet-back" onClick={() => setConfirm(false)}>
          <div className="sheet" onClick={(e) => e.stopPropagation()}>
            <p>Are you sure you want to sign out of ServFex?</p>
            <button className="btn outline" onClick={() => setConfirm(false)}>Cancel</button>
            <button className="btn danger" style={{ marginTop: 8 }} onClick={() => { app.logout(); setConfirm(false) }}>Sign Out</button>
          </div>
        </div>
      ) : null}
    </div>
  )
}
