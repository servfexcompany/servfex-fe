import { useState } from 'react'
import { MapPin, Wrench } from 'lucide-react'
import { useNavigate } from 'react-router-dom'
import { searchPlace as lookupPlace } from '../lib/geo.js'
import { useApp } from '../state/AppProvider.jsx'

export function SplashScreen() {
  return (
    <div className="splash">
      <img className="brand-logo" src="/servfex-logo.png" alt="Servfex" />
      <p className="muted" style={{ letterSpacing: 1.2, fontWeight: 700, fontSize: 12 }}>PROFESSIONAL SERVICES. SIMPLIFIED.</p>
    </div>
  )
}

const PAGES = [
  { title: 'Verified Professionals', desc: 'Background-checked, highly trained service experts dedicated to five-star quality and utmost care.' },
  { title: 'Transparent Pricing', desc: 'Fixed, upfront estimates with zero hidden surprises. Review itemized quotes and pay securely.' },
  { title: 'Live Tracking & Arrival QR', desc: <>Follow your assigned professional live on map and verify arrival securely with your personal <span className="brand-word">Servfex</span> QR code.</> },
]

export function OnboardingScreen() {
  const { completeOnboarding } = useApp()
  const nav = useNavigate()
  const [i, setI] = useState(0)
  const last = i === PAGES.length - 1
  function finish() {
    completeOnboarding()
    nav('/', { replace: true })
  }
  return (
    <div className="auth-shell">
      <div className="screen no-nav auth-card">
      <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
        {!last ? <button className="linkish" onClick={finish}>Skip</button> : <span />}
      </div>
      <div style={{ marginTop: 48, textAlign: 'center' }}>
        <div className="logo-sq" style={{ margin: '0 auto 20px', background: 'var(--platinum)', color: 'var(--charcoal)' }}><Wrench /></div>
        <div className="h1">{PAGES[i].title}</div>
        <p className="muted" style={{ marginTop: 12, lineHeight: 1.6 }}>{PAGES[i].desc}</p>
      </div>
      <div className="dots" style={{ marginTop: 28 }}>
        {PAGES.map((_, idx) => <span key={idx} className={`dot ${idx === i ? 'on' : ''}`} style={idx === i ? { background: '#0a0a0a' } : undefined} />)}
      </div>
      <button className="btn" style={{ marginTop: 28 }} onClick={() => (last ? finish() : setI(i + 1))}>
        {last ? 'Get Started' : 'Next'}
      </button>
      </div>
    </div>
  )
}

export function LocationGate() {
  const { detectGps, setLocation } = useApp()
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [manual, setManual] = useState(false)
  const [query, setQuery] = useState('')
  async function allow() {
    setBusy(true)
    setError('')
    try {
      await detectGps()
    } catch (err) {
      setError(err.message)
      setManual(true)
    } finally {
      setBusy(false)
    }
  }
  async function searchPlace() {
    setBusy(true)
    setError('')
    try {
      const place = await lookupPlace(query)
      if (!place?.lat || !place?.lng) throw new Error('No matching place found')
      setLocation({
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
      })
    } catch (err) {
      setError(err.message || 'Could not find that place')
    } finally {
      setBusy(false)
    }
  }
  return (
    <div className="auth-shell">
    <div className="gate auth-card">
      <div className="logo-sq"><MapPin size={34} /></div>
      <div className="h1">Enable location access</div>
      <p className="muted" style={{ maxWidth: 360, lineHeight: 1.6 }}>
        <span className="brand-word">Servfex</span> uses your location to show doorstep services available near you.
      </p>
      {error ? <p style={{ color: 'var(--error)' }}>{error}</p> : null}
      <button className="btn" style={{ maxWidth: 320, marginTop: 12 }} onClick={allow} disabled={busy}>
        {busy ? 'Detecting your location…' : 'Allow location access'}
      </button>
      <button className="linkish" style={{ marginTop: 14 }} onClick={() => setManual(true)}>Select location instead</button>
      {manual ? (
        <div style={{ width: 'min(360px, 100%)', marginTop: 12 }}>
          <input className="field" placeholder="Search area, city, or pin code" value={query} onChange={(e) => setQuery(e.target.value)} />
          <button className="btn outline" style={{ marginTop: 8 }} disabled={!query.trim() || busy} onClick={searchPlace}>Use this location</button>
        </div>
      ) : null}
    </div>
    </div>
  )
}
