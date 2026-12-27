import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import {
  ArrowLeft, Bell, CalendarDays, Check, ChevronDown, Headset, Home, MapPin, Phone, Plus,
  Search, ShoppingCart, Trash2, User, Wrench,
} from 'lucide-react'
import { listingImage, listingOriginal, listingPrice, listingTitle } from '../lib/catalog.js'
import { money } from '../lib/format.js'
import { reversePlace, searchPlace } from '../lib/geo.js'
import { useApp } from '../state/AppProvider.jsx'

export function TopBar({ title, onBack, right }) {
  const nav = useNavigate()
  return (
    <div className="topbar">
      {onBack ? (
        <button className="icon-btn" onClick={onBack} aria-label="Back"><ArrowLeft size={20} /></button>
      ) : <span style={{ width: 8 }} />}
      <button className="logo-btn desk-only" onClick={() => nav('/')} style={{ color: 'var(--navy)', marginRight: 8 }}>Serv<span>Fex</span></button>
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
        <button className="linkish" onClick={onOpen}>View details</button>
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

export function DeskNav({ tab, onTab, cartCount, locationLabel, unreadCount, onLocation, onSearch, onSupport, onNotifications }) {
  const items = [
    { id: 'home', label: 'Home' },
    { id: 'cart', label: cartCount ? `Cart (${cartCount})` : 'Cart' },
    { id: 'bookings', label: 'Bookings' },
    { id: 'profile', label: 'Profile' },
  ]
  return (
    <header className="desk-nav">
      <div className="desk-nav-inner">
        <button className="logo-btn" onClick={() => onTab('home')}>Serv<span>Fex</span></button>
        <button className="loc-btn" onClick={onLocation}>
          <MapPin size={16} /> <span>{locationLabel || 'Select location'}</span> <ChevronDown size={16} />
        </button>
        <button className="searchbar" onClick={onSearch}>
          <Search size={18} /> Search services
        </button>
        <nav className="desk-links">
          {items.map((item) => (
            <button key={item.id} className={`desk-link ${tab === item.id ? 'on' : ''}`} onClick={() => onTab(item.id)}>
              {item.label}
            </button>
          ))}
        </nav>
        <div style={{ display: 'flex' }}>
          <button className="icon-btn" style={{ color: '#fff' }} onClick={onSupport} aria-label="Support"><Headset size={20} /></button>
          <button className="icon-btn" style={{ color: '#fff', position: 'relative' }} onClick={onNotifications} aria-label="Notifications">
            <Bell size={20} />
            {unreadCount > 0 ? <span className="badge" style={{ right: 6, background: '#ef4444' }} /> : null}
          </button>
        </div>
      </div>
    </header>
  )
}

export function BottomNav({ tab, onTab, cartCount }) {
  const items = [
    { id: 'home', label: 'Home', icon: Home },
    { id: 'cart', label: 'Cart', icon: ShoppingCart },
    { id: 'bookings', label: 'Bookings', icon: CalendarDays },
    { id: 'profile', label: 'Profile', icon: User },
  ]
  return (
    <nav className="bottom-nav">
      {items.map((item) => {
        const Icon = item.icon
        return (
          <button key={item.id} className={`nav-item ${tab === item.id ? 'on' : ''}`} onClick={() => onTab(item.id)}>
            <span className="nav-pill"><Icon size={20} /></span>
            {item.label}
            {item.id === 'cart' && cartCount > 0 ? <span className="badge">{cartCount > 9 ? '9+' : cartCount}</span> : null}
          </button>
        )
      })}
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
              <div>
                <span className="price">{money(opt.price)}</span>
                {opt.originalPrice ? <span className="strike">{money(opt.originalPrice)}</span> : null}
              </div>
              <div className="muted">{[opt.pricePerUnitLabel, opt.duration].filter(Boolean).join(' • ')}</div>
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
