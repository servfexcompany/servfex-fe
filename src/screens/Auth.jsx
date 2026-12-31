import { useEffect, useState } from 'react'
import { ArrowLeft } from 'lucide-react'
import { Lottie } from 'lottie-react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import InputOTP from '@/components/ui/input-otp'
import otpVerify from '../assets/otp-verify.json'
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

export function AuthScreen({ nextPath, onBack, onSkip } = {}) {
  const nav = useNavigate()
  const [params] = useSearchParams()
  const { applyAuth, consumePendingPath, showToast } = useApp()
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
    const next = nextPath || consumePendingPath()
    if (nextPath) consumePendingPath()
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
      if (res.data?.welcomeBonus?.credited) {
        sessionStorage.setItem('servfex_welcome_coins', String(res.data.welcomeBonus.coins))
        showToast(`${res.data.welcomeBonus.coins} welcome coins added`)
      }
      done()
    } catch (err) {
      setError(err.message)
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="auth-shell auth-login-shell">
      <div className="screen no-nav auth-card auth-login">
      <div className="auth-top">
        <button className="auth-back" onClick={() => (onBack ? onBack() : nav(-1))} aria-label="Back">
          <ArrowLeft size={20} />
        </button>
        <button className="auth-skip" onClick={() => (onSkip ? onSkip() : nav('/', { replace: true }))}>Skip</button>
      </div>

      <div className="auth-body">
      {step === 'otp' || needMobileOtp ? (
        <Lottie className="auth-otp-anim" src={otpVerify} loop autoplay />
      ) : (
        <img className="auth-logo" src="/servfex-logo.png" alt="Servfex" />
      )}

      {step === 'welcome' && (
        <div>
          {bookingGate ? <div className="card" style={{ background: 'var(--purple-soft)' }}>Sign in to complete your booking</div> : null}
          <div className="h1">{bookingGate ? 'Log in or sign up to complete your booking' : <>Welcome to <span className="auth-brand">Servfex</span></>}</div>
          <p className="muted">Enter your mobile number to continue</p>
          <div className="auth-phone">
            <input className="field" value="+91" readOnly />
            <input className="field" inputMode="numeric" placeholder="Mobile number" value={phone} onChange={(e) => setPhone(digits10(e.target.value))} />
          </div>
          <button className="btn" disabled={digits10(phone).length !== 10 || busy} onClick={() => sendOtp('phone')}>Continue</button>
          <p className="muted auth-or">or</p>
          <button className="btn outline" onClick={google} disabled={busy}>Continue with Google</button>
          <button className="btn outline" onClick={() => setStep('email')}>Continue with Email</button>
        </div>
      )}

      {step === 'email' && (
        <div>
          <div className="h1">What's your email?</div>
          <p className="muted">We'll send a verification code to this address.</p>
          <input className="field" placeholder="name@example.com" value={email} onChange={(e) => setEmail(e.target.value)} />
          <button className="btn" disabled={!email.includes('@') || busy} onClick={() => sendOtp('email')}>Continue</button>
        </div>
      )}

      {step === 'otp' && (
        <div>
          <div className="h1">Enter the code</div>
          <p className="muted">Sent to <strong className="auth-sent">{channel === 'email' ? email : `+91 ${digits10(phone)}`}</strong></p>
          <InputOTP length={6} value={otp} onChange={setOtp} autoFocus />
          <button className="btn" disabled={otp.length !== 6 || busy} onClick={verify}>Continue</button>
          <button className="linkish" disabled={cooldown > 0} onClick={() => sendOtp(channel)}>
            {cooldown > 0 ? `Resend code in ${cooldown}s` : 'Resend code'}
          </button>
        </div>
      )}

      {step === 'profile' && (
        <div>
          <div className="h1">Complete your profile</div>
          <label className="row-btn" style={{ justifyContent: 'center' }}>
            {photo ? <img src={photo} alt="" style={{ width: 88, height: 88, borderRadius: 99, objectFit: 'cover' }} /> : <div className="logo-sq" style={{ width: 88, height: 88 }} />}
            <input type="file" accept="image/*" hidden onChange={async (e) => {
              const file = e.target.files?.[0]
              if (file) setPhoto(await fileToDataUri(file))
            }} />
          </label>
          <input className="field" placeholder="Full name" value={name} onChange={(e) => setName(e.target.value)} />
          <input className="field" placeholder="Mobile number" value={profilePhone} onChange={(e) => setProfilePhone(digits10(e.target.value))} />
          {needMobileOtp ? <InputOTP length={6} value={mobileOtp} onChange={setMobileOtp} autoFocus /> : null}
          <button className="btn" disabled={!name.trim() || digits10(profilePhone).length !== 10 || busy} onClick={completeProfile}>
            {needMobileOtp ? 'Verify & continue' : 'Continue'}
          </button>
        </div>
      )}

      {error ? <p className="auth-error">{error}</p> : null}
      </div>
      </div>
    </div>
  )
}
