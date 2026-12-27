import { useEffect, useState } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import { api } from '../lib/api.js'
import { digits10, fileToDataUri } from '../lib/format.js'
import { useApp } from '../state/AppProvider.jsx'

async function googleIdToken() {
  const apiKey = import.meta.env.VITE_FIREBASE_API_KEY
  if (!apiKey) throw new Error('Google sign-in is not configured')
  const { getApps, initializeApp } = await import('firebase/app')
  const { getAuth, GoogleAuthProvider, signInWithPopup } = await import('firebase/auth')
  const app = getApps()[0] || initializeApp({
    apiKey,
    authDomain: import.meta.env.VITE_FIREBASE_AUTH_DOMAIN,
    projectId: import.meta.env.VITE_FIREBASE_PROJECT_ID,
    appId: import.meta.env.VITE_FIREBASE_APP_ID,
  })
  const cred = await signInWithPopup(getAuth(app), new GoogleAuthProvider())
  return cred.user.getIdToken()
}

export function AuthScreen() {
  const nav = useNavigate()
  const [params] = useSearchParams()
  const { applyAuth, consumePendingPath } = useApp()
  const bookingGate = (params.get('next') || '').includes('/book')
  const [step, setStep] = useState('welcome')
  const [phone, setPhone] = useState('')
  const [email, setEmail] = useState('')
  const [otp, setOtp] = useState('')
  const [channel, setChannel] = useState('phone')
  const [cooldown, setCooldown] = useState(0)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [onboarding, setOnboarding] = useState(null)
  const [name, setName] = useState('')
  const [photo, setPhoto] = useState('')
  const [profilePhone, setProfilePhone] = useState('')
  const [mobileOtp, setMobileOtp] = useState('')
  const [needMobileOtp, setNeedMobileOtp] = useState(false)

  useEffect(() => {
    if (!cooldown) return undefined
    const t = setInterval(() => setCooldown((n) => Math.max(0, n - 1)), 1000)
    return () => clearInterval(t)
  }, [cooldown])

  function done() {
    const next = consumePendingPath()
    nav(next && next !== '/auth' ? next : '/', { replace: true })
  }

  async function sendOtp(kind) {
    setBusy(true)
    setError('')
    try {
      const body = kind === 'email' ? { email: email.trim() } : { phone: digits10(phone), mobile: digits10(phone) }
      const res = await api.post('/auth/customer/send-otp', body)
      setChannel(kind)
      setCooldown(Number(res.data?.cooldownSeconds || 30))
      setStep('otp')
    } catch (err) {
      setError(err.message)
    } finally {
      setBusy(false)
    }
  }

  async function verify() {
    setBusy(true)
    setError('')
    try {
      const body = channel === 'email'
        ? { email: email.trim(), otp }
        : { phone: digits10(phone), mobile: digits10(phone), otp }
      const res = await api.post('/auth/customer/verify-otp', body)
      const data = res.data || {}
      if (data.isNewUser) {
        setOnboarding(data)
        setName(data.profile?.name || '')
        setProfilePhone(digits10(data.profile?.phone || phone))
        setStep('profile')
      } else {
        applyAuth(data)
        done()
      }
    } catch (err) {
      setError(err.message)
    } finally {
      setBusy(false)
    }
  }

  async function google() {
    setBusy(true)
    setError('')
    try {
      const idToken = await googleIdToken()
      const res = await api.post('/auth/google', { idToken, role: 'CUSTOMER' })
      const data = res.data || {}
      if (data.isNewUser) {
        setOnboarding(data)
        setName(data.profile?.name || '')
        setEmail(data.profile?.email || '')
        setStep('profile')
      } else {
        applyAuth(data)
        done()
      }
    } catch (err) {
      setError(err.message)
    } finally {
      setBusy(false)
    }
  }

  async function completeProfile() {
    setBusy(true)
    setError('')
    try {
      if (!onboarding?.profile?.phoneVerified && digits10(profilePhone).length === 10 && !needMobileOtp) {
        await api.post('/auth/customer/send-otp', { phone: digits10(profilePhone), mobile: digits10(profilePhone) })
        setNeedMobileOtp(true)
        setBusy(false)
        return
      }
      const res = await api.post('/auth/customer/complete-profile', {
        onboardingToken: onboarding.onboardingToken,
        name: name.trim(),
        phone: digits10(profilePhone),
        mobile: digits10(profilePhone),
        otp: needMobileOtp ? mobileOtp : undefined,
        profilePhotoUrl: photo || undefined,
      })
      applyAuth(res.data || {})
      done()
    } catch (err) {
      setError(err.message)
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="auth-shell">
      <div className="screen no-nav auth-card">
      <div style={{ display: 'flex', justifyContent: 'space-between' }}>
        <button className="linkish" onClick={() => nav(-1)}>Back</button>
        <button className="linkish" onClick={() => nav('/', { replace: true })}>Skip</button>
      </div>

      {step === 'welcome' && (
        <div style={{ marginTop: 24 }}>
          {bookingGate ? <div className="card" style={{ background: 'var(--purple-soft)' }}>Sign in to complete your booking</div> : null}
          <div className="h1" style={{ marginTop: 12 }}>{bookingGate ? 'Log in or sign up to complete your booking' : 'Welcome to ServFex'}</div>
          <p className="muted">Enter your mobile number to continue</p>
          <div style={{ display: 'flex', gap: 8 }}>
            <input className="field" style={{ width: 72 }} value="+91" readOnly />
            <input className="field" inputMode="numeric" placeholder="Mobile number" value={phone} onChange={(e) => setPhone(digits10(e.target.value))} />
          </div>
          <button className="btn" style={{ marginTop: 12 }} disabled={digits10(phone).length !== 10 || busy} onClick={() => sendOtp('phone')}>Continue</button>
          <p className="muted" style={{ textAlign: 'center' }}>or</p>
          <button className="btn outline" onClick={google} disabled={busy}>Continue with Google</button>
          <button className="btn outline" style={{ marginTop: 8 }} onClick={() => setStep('email')}>Continue with Email</button>
        </div>
      )}

      {step === 'email' && (
        <div style={{ marginTop: 24 }}>
          <div className="h1">What's your email?</div>
          <p className="muted">We'll send a verification code to this address.</p>
          <input className="field" placeholder="name@example.com" value={email} onChange={(e) => setEmail(e.target.value)} />
          <button className="btn" style={{ marginTop: 12 }} disabled={!email.includes('@') || busy} onClick={() => sendOtp('email')}>Continue</button>
        </div>
      )}

      {step === 'otp' && (
        <div style={{ marginTop: 24 }}>
          <div className="h1">Enter the code</div>
          <p className="muted">Sent to {channel === 'email' ? email : `+91 ${digits10(phone)}`}</p>
          <input className="field" inputMode="numeric" maxLength={6} value={otp} onChange={(e) => setOtp(e.target.value.replace(/\D/g, '').slice(0, 6))} />
          <button className="btn" style={{ marginTop: 12 }} disabled={otp.length !== 6 || busy} onClick={verify}>Continue</button>
          <button className="linkish" style={{ marginTop: 12 }} disabled={cooldown > 0} onClick={() => sendOtp(channel)}>
            {cooldown > 0 ? `Resend code in ${cooldown}s` : 'Resend code'}
          </button>
        </div>
      )}

      {step === 'profile' && (
        <div style={{ marginTop: 24 }}>
          <div className="h1">Complete your profile</div>
          <label className="row-btn" style={{ justifyContent: 'center' }}>
            {photo ? <img src={photo} alt="" style={{ width: 88, height: 88, borderRadius: 99, objectFit: 'cover' }} /> : <div className="logo-sq" style={{ width: 88, height: 88 }} />}
            <input type="file" accept="image/*" hidden onChange={async (e) => {
              const file = e.target.files?.[0]
              if (file) setPhoto(await fileToDataUri(file))
            }} />
          </label>
          <input className="field" placeholder="Full name" value={name} onChange={(e) => setName(e.target.value)} />
          <input className="field" style={{ marginTop: 8 }} placeholder="Mobile number" value={profilePhone} onChange={(e) => setProfilePhone(digits10(e.target.value))} />
          {needMobileOtp ? <input className="field" style={{ marginTop: 8 }} placeholder="Mobile OTP" value={mobileOtp} onChange={(e) => setMobileOtp(e.target.value.replace(/\D/g, '').slice(0, 6))} /> : null}
          <button className="btn" style={{ marginTop: 12 }} disabled={!name.trim() || digits10(profilePhone).length !== 10 || busy} onClick={completeProfile}>
            {needMobileOtp ? 'Verify & continue' : 'Continue'}
          </button>
        </div>
      )}

      {error ? <p style={{ color: 'var(--error)', marginTop: 12 }}>{error}</p> : null}
      </div>
    </div>
  )
}
