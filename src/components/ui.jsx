import { useEffect, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import {
  ArrowLeft, BadgePercent, Bell, CalendarDays, Check, ChevronDown, Headset, Home, MapPin, Phone, Plus,
  Search, ShoppingCart, Trash2, User, Wrench,
} from 'lucide-react'
import { listingImage, listingOriginal, listingPrice, listingTitle } from '../lib/catalog.js'
import { HomeSearch } from './HomeSearch.jsx'
import { money, percentOff, unitPriceText } from '../lib/format.js'
import { reversePlace, searchPlace } from '../lib/geo.js'
import { useApp } from '../state/AppProvider.jsx'

export function TopBar({ title, onBack, right }) {
  const nav = useNavigate()
  return (
    <div className="topbar">
      {onBack ? (
        <button className="icon-btn" onClick={onBack} aria-label="Back"><ArrowLeft size={20} /></button>
      ) : <span style={{ width: 8 }} />}
      <button className="logo-btn desk-only" onClick={() => nav('/')} aria-label="Servfex">
        <img src="/servfex-logo.png" alt="" />
        <span className="logo-word">Servfex</span>
      </button>
      <div className="title" style={{ flex: 1 }}>{title}</div>
      {right}
    </div>
  )
}

export function ServiceCard({ service, onOpen, onAdd, inCart, outOfArea, onCallHub }) {
  const img = listingImage(service)
  const original = listingOriginal(service)
  return (
    <div className="svc">
      <div className="svc-main">
        <h3>{listingTitle(service)}</h3>
        <div>
          <span className="price">{money(listingPrice(service))}</span>
          {original ? <span className="strike">{money(original)}</span> : null}
        </div>
        <button className="linkish view-details" onClick={onOpen}>View details</button>
      </div>
      <div className="svc-media">
        {img ? <img src={img} alt="" /> : <div className="ph" />}
        {outOfArea ? (
          <button className="add-btn on" onClick={onCallHub}>Request</button>
        ) : (
          <button className={`add-btn ${inCart ? 'on' : ''}`} onClick={onAdd}>{inCart ? 'Added' : 'Add'}</button>
        )}
      </div>
    </div>
  )
}

function WalletCoinIcon() {
  return (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <rect x="2.8" y="7.2" width="15.2" height="12.2" rx="2.4" stroke="currentColor" strokeWidth="1.8" />
      <path d="M2.8 10.4h15.2" stroke="currentColor" strokeWidth="1.8" />
      <circle cx="16.6" cy="14.6" r="3.4" fill="#fff" stroke="currentColor" strokeWidth="1.8" />
      <path d="M16.6 13.2v2.8M15.4 14.6h2.4" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
    </svg>
  )
}

export function DeskNav({ tab, onTab, cartCount, locationLabel, etaMinutes, unreadCount, onLocation, onWallet, onSupport, onNotifications, coinBalance, searchHints }) {
  const [menuOpen, setMenuOpen] = useState(false)
  const menuRef = useRef(null)
  const items = [
    { id: 'home', label: 'Home', icon: Home },
    { id: 'cart', label: 'Cart', icon: ShoppingCart, count: cartCount },
    { id: 'bookings', label: 'Bookings', icon: CalendarDays },
    { id: 'profile', label: 'Profile', icon: User },
  ]

  useEffect(() => {
    if (!menuOpen) return undefined
    const close = (event) => {
      if (!menuRef.current?.contains(event.target)) setMenuOpen(false)
    }
    const onKey = (event) => {
      if (event.key === 'Escape') setMenuOpen(false)
    }
    document.addEventListener('mousedown', close)
    document.addEventListener('keydown', onKey)
    return () => {
      document.removeEventListener('mousedown', close)
      document.removeEventListener('keydown', onKey)
    }
  }, [menuOpen])

  const go = (id) => {
    setMenuOpen(false)
    onTab(id)
  }

  return (
    <header className="desk-nav">
      <div className="desk-nav-inner">
        <button className="logo-btn" onClick={() => onTab('home')} aria-label="Servfex">
          <img src="/servfex-logo.png" alt="" />
          <span className="logo-word">Servfex</span>
        </button>
        <button className="loc-btn loc-stack" onClick={onLocation}>
          {etaMinutes ? (
            <strong className="eta-line">In <b>{etaMinutes} mins</b></strong>
          ) : null}
          <span className="loc-line">
            <span>{locationLabel || 'Select location'}</span>
            <ChevronDown size={14} />
          </span>
        </button>
        <HomeSearch hints={searchHints} />
        <div className="desk-actions">
        <button className={`wallet-chip${coinBalance != null ? ' has-count' : ''}`} onClick={onWallet} aria-label={coinBalance != null ? `Wallet, ${coinBalance} coins` : 'Wallet'}>
          <WalletCoinIcon />
          {coinBalance != null ? <span className="wallet-count">{Number(coinBalance).toLocaleString('en-IN')}</span> : null}
        </button>
        <div className="profile-menu" ref={menuRef}>
          <button
            className={`profile-btn ${menuOpen ? 'on' : ''}`}
            onClick={() => setMenuOpen((open) => !open)}
            aria-label="Account menu"
            aria-expanded={menuOpen}
          >
            <User size={20} />
            {(cartCount > 0 || unreadCount > 0) ? <span className="profile-dot" /> : null}
          </button>
          {menuOpen ? (
            <div className="profile-pop" role="menu">
              {items.map((item) => {
                const Icon = item.icon
                return (
                  <button
                    key={item.id}
                    role="menuitem"
                    className={`profile-item ${tab === item.id ? 'on' : ''}`}
                    onClick={() => go(item.id)}
                  >
                    <Icon size={18} />
                    <span>{item.label}</span>
                    {item.count > 0 ? <em>{item.count}</em> : null}
                  </button>
                )
              })}
              <div className="profile-split" />
              <button role="menuitem" className="profile-item" onClick={() => { setMenuOpen(false); onSupport() }}>
                <Headset size={18} />
                <span>Support</span>
              </button>
              <button role="menuitem" className="profile-item" onClick={() => { setMenuOpen(false); onNotifications() }}>
                <Bell size={18} />
                <span>Notifications</span>
                {unreadCount > 0 ? <em>{unreadCount}</em> : null}
              </button>
            </div>
          ) : null}
        </div>
        </div>
      </div>
    </header>
  )
}

function NavLineIcon({ paths }) {
  return (
    <svg className="nav-ico" viewBox="0 0 24 24" width="24" height="24" aria-hidden="true">
      {paths.map((d) => (
        <path key={d} d={d} fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
      ))}
    </svg>
  )
}

const NAV_ICONS = {
  home: [
    'M3.5,10.2C3.5,9.3 3.9,8.5 4.6,7.9L10.2,3.7C11.3,2.9 12.7,2.9 13.8,3.7L19.4,7.9C20.1,8.5 20.5,9.3 20.5,10.2V17.5C20.5,19.4 19.2,20.8 17.2,20.8H6.8C4.8,20.8 3.5,19.4 3.5,17.5Z',
    'M9.8,16.5H14.2',
  ],
  cart: [
    'M3,4H4.6C5.3,4 5.8,4.5 6,5.2L7.6,13.6C7.8,14.7 8.7,15.5 9.8,15.5H17.2C18.3,15.5 19.2,14.8 19.5,13.8L20.8,9.2C21.1,8.1 20.3,7 19.1,7H6.4',
    'M9.5,19.2A0.9,0.9 0 1,0 9.5,21A0.9,0.9 0 1,0 9.5,19.2Z',
    'M17.5,19.2A0.9,0.9 0 1,0 17.5,21A0.9,0.9 0 1,0 17.5,19.2Z',
  ],
  bookings: [
    'M7,3H17C18.7,3 20,4.3 20,6V20C20,20.8 19.1,21.2 18.5,20.7L17.2,19.7C16.7,19.3 16,19.3 15.5,19.7L14.6,20.4C14.1,20.8 13.4,20.8 12.9,20.4L12.8,20.3C12.3,19.9 11.7,19.9 11.2,20.3L11.1,20.4C10.6,20.8 9.9,20.8 9.4,20.4L8.5,19.7C8,19.3 7.3,19.3 6.8,19.7L5.5,20.7C4.9,21.2 4,20.8 4,20V6C4,4.3 5.3,3 7,3Z',
    'M8.5,8.5H15.5',
    'M8.5,12.5H15.5',
  ],
  profile: [
    'M12,3.5A4,4 0 1,0 12,11.5A4,4 0 1,0 12,3.5Z',
    'M5,19.2C5,16.6 7.1,14.8 9.8,14.8H14.2C16.9,14.8 19,16.6 19,19.2C19,20 18.4,20.5 17.6,20.5H6.4C5.6,20.5 5,20 5,19.2Z',
  ],
}

export function BottomNav({ tab, onTab, cartCount }) {
  const [hidden, setHidden] = useState(false)
  const hiddenRef = useRef(false)
  const lastY = useRef(0)
  const items = [
    { id: 'home', label: 'Home' },
    { id: 'cart', label: 'Cart' },
    { id: 'bookings', label: 'Bookings' },
    { id: 'profile', label: 'Profile' },
  ]

  useEffect(() => {
    hiddenRef.current = false
    setHidden(false)
    document.body.classList.remove('nav-hidden')
    lastY.current = window.scrollY
  }, [tab])

  useEffect(() => {
    lastY.current = window.scrollY
    let frame = 0
    const setNavHidden = (next) => {
      if (hiddenRef.current === next) return
      hiddenRef.current = next
      setHidden(next)
      document.body.classList.toggle('nav-hidden', next)
    }
    const onScroll = () => {
      if (frame) return
      frame = requestAnimationFrame(() => {
        frame = 0
        const y = window.scrollY || document.documentElement.scrollTop || 0
        const delta = y - lastY.current
        const mobile = window.matchMedia('(max-width: 959px)').matches
        if (!mobile || y < 28) setNavHidden(false)
        else if (delta > 8) setNavHidden(true)
        else if (delta < -8) setNavHidden(false)
        lastY.current = y
      })
    }
    window.addEventListener('scroll', onScroll, { passive: true })
    return () => {
      window.removeEventListener('scroll', onScroll)
      if (frame) cancelAnimationFrame(frame)
      document.body.classList.remove('nav-hidden')
    }
  }, [])

  return (
    <nav className={`bottom-nav${hidden ? ' is-hidden' : ''}`} aria-label="Main">
      <div className="bottom-nav-bar">
        {items.map((item) => (
          <button
            key={item.id}
            className={`nav-item ${tab === item.id ? 'on' : ''}`}
            onClick={() => onTab(item.id)}
            aria-label={item.id === 'cart' && cartCount > 0 ? `${item.label}, ${cartCount} items` : item.label}
            aria-current={tab === item.id ? 'page' : undefined}
          >
            <span className="nav-pill">
              <NavLineIcon paths={NAV_ICONS[item.id]} />
              {item.id === 'cart' && cartCount > 0 ? <span className="badge">{cartCount > 9 ? '9+' : cartCount}</span> : null}
            </span>
            <span className="nav-label">{item.label}</span>
          </button>
        ))}
      </div>
    </nav>
  )
}

export function LocationSheet({ onClose, onPicked }) {
  const { location, addresses, detectGps, setLocation, user } = useApp()
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [query, setQuery] = useState('')

  async function useGps() {
    setBusy(true)
    setError('')
    try {
      const next = await detectGps()
      onPicked?.(next)
      onClose()
    } catch (err) {
      setError(err.message)
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="sheet-back" onClick={onClose}>
      <div className="sheet" onClick={(e) => e.stopPropagation()}>
        <div className="h2">Select delivery location</div>
        <p className="muted">Doorstep certified service at your address</p>
        <button className="row-btn" onClick={useGps} disabled={busy}>
          <MapPin size={20} />
          <div>
            <strong>{busy ? 'Detecting your location…' : 'Use current location'}</strong>
            <div className="muted">Using GPS • Instant doorstep accuracy</div>
          </div>
        </button>
        {error ? <p style={{ color: 'var(--error)' }}>{error}</p> : null}
        <input className="field" style={{ marginTop: 12 }} placeholder="Search area, city, or pin code" value={query} onChange={(e) => setQuery(e.target.value)} />
        <button
          className="btn outline"
          style={{ marginTop: 8 }}
          disabled={!query.trim() || busy}
          onClick={async () => {
            setBusy(true)
            setError('')
            try {
              const place = await searchPlace(query)
              if (!place?.lat || !place?.lng) throw new Error('No matching place found')
              const next = {
                label: place.label || query,
                lat: place.lat,
                lng: place.lng,
                city: place.city || '',
                state: place.state || '',
                postalCode: place.postalCode || '',
                area: place.area || '',
                nearby: place.nearby || '',
                headerResolved: Boolean(place.area || place.nearby),
                addressId: null,
              }
              setLocation(next)
              onPicked?.(next)
              onClose()
            } catch (err) {
              setError(err.message || 'Could not find that place')
            } finally {
              setBusy(false)
            }
          }}
        >
          Use this location
        </button>
        <div className="muted" style={{ marginTop: 16, fontSize: 12, fontWeight: 700 }}>SAVED LOCATIONS</div>
        {!user.isGuest && addresses.length === 0 ? <p className="muted">No saved locations yet</p> : null}
        {addresses.slice(0, 2).map((addr) => (
          <button
            key={addr.id}
            className="row-btn"
            onClick={async () => {
              let lat = Number(addr.latitude)
              let lng = Number(addr.longitude)
              if (!lat || !lng) {
                setBusy(true)
                setError('')
                try {
                  const place = await searchPlace([addr.addressLine1, addr.city, addr.postalCode].filter(Boolean).join(', '))
                  lat = Number(place?.lat)
                  lng = Number(place?.lng)
                } catch (err) {
                  setError(err.message || 'This saved address has no map location')
                  setBusy(false)
                  return
                }
                setBusy(false)
              }
              if (!lat || !lng) {
                setError('This saved address has no map location')
                return
              }
              const next = {
                label: `${addr.label} • ${addr.city || addr.addressLine1}`,
                lat,
                lng,
                city: addr.city || '',
                state: addr.state || '',
                postalCode: addr.postalCode || '',
                addressId: addr.id,
              }
              setLocation(next)
              onPicked?.(next)
              onClose()
            }}
          >
            <Home size={18} />
            <div>
              <strong>{addr.label}</strong>
              <div className="muted">{[addr.addressLine1, addr.city].filter(Boolean).join(', ')}</div>
            </div>
          </button>
        ))}
        {location ? <p className="muted" style={{ marginTop: 12 }}>Current: {location.label}</p> : null}
      </div>
    </div>
  )
}

export function OptionPrice({ price, originalPrice, unitLabel }) {
  const off = percentOff(price, originalPrice)
  return (
    <div className="option-price">
      <div className="option-price-row">
        <span className="price">{money(price)}</span>
        {originalPrice ? <span className="strike">{money(originalPrice)}</span> : null}
      </div>
      <div className="option-unit">{unitPriceText(price, unitLabel)}</div>
      {off > 0 ? (
        <div className="option-off">
          <BadgePercent size={13} strokeWidth={2.2} />
          <span>{off}% off</span>
        </div>
      ) : null}
    </div>
  )
}

export function SubPackageSheet({ service, pkg, onClose }) {
  const { addToCart, inCart } = useApp()
  const options = pkg?.subPackages || []
  return (
    <div className="sheet-back" onClick={onClose}>
      <div className="sheet" onClick={(e) => e.stopPropagation()}>
        <div className="h2">{pkg?.title || service.name}</div>
        <p className="muted">Select requirements</p>
        {options.map((opt) => (
          <div key={opt.id} className="pkg">
            <div style={{ flex: 1 }}>
              <strong>{opt.title}</strong>
              <OptionPrice price={opt.price} originalPrice={opt.originalPrice} unitLabel={opt.pricePerUnitLabel} />
            </div>
            <button className={`add-btn ${inCart(service.id, opt.id) ? 'on' : ''}`} style={{ position: 'static', transform: 'none' }} onClick={() => addToCart(service, opt)}>
              {inCart(service.id, opt.id) ? 'Added' : 'Add'}
            </button>
          </div>
        ))}
      </div>
    </div>
  )
}

export function useAddHandler() {
  const app = useApp()
  return (service, pkg, openSheet) => {
    if (app.outOfServiceArea) {
      const phone = app.coverage.nearestHubContact?.phone
      if (phone) window.location.href = `tel:${phone}`
      return
    }
    const group = pkg?.subPackages?.length ? pkg : (service.packages || []).find((p) => p.subPackages?.length)
    if ((!pkg && group) || pkg?.subPackages?.length) {
      openSheet?.(service, pkg?.subPackages?.length ? pkg : group)
      return
    }
    app.toggleCart(service, pkg)
  }
}

export const Icons = { Bell, Headset, Search, ChevronDown, Trash2, Plus, Phone, Check, Wrench, MapPin }
