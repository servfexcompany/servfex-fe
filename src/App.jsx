import { useEffect, useRef, useState } from 'react'
import { Navigate, Route, Routes, useLocation } from 'react-router-dom'
import { useApp } from './state/AppProvider.jsx'
import { AuthScreen } from './screens/Auth.jsx'
import { LocationGate, OnboardingScreen, SplashScreen } from './screens/Gate.jsx'
import { MainScreen } from './screens/Main.jsx'
import { CategoryScreen, SearchScreen, SectionScreen, ServiceScreen } from './screens/Catalog.jsx'
import { BookingDetailsScreen, BookingFlowScreen, ChatScreen, WaitingScreen } from './screens/Order.jsx'
import { AddressesScreen, NotificationsScreen, SupportScreen } from './screens/Account.jsx'
import { WalletScreen } from './screens/Wallet.jsx'
import { NewYearLanding } from './screens/NewYearLanding.jsx'

const hostedStatic = import.meta.env.PROD

function landingRequested() {
  if (hostedStatic) return true
  const path = window.location.pathname
  if (path === '/happy-new-year') return true
  return path === '/' && sessionStorage.getItem('servfex_ny_landing') !== 'seen'
}

function Guard({ children, auth = false }) {
  const app = useApp()
  const loc = useLocation()
  useEffect(() => {
    if (auth && app.user.isGuest) app.requireAuth(loc.pathname + loc.search)
  }, [auth, app, loc.pathname, loc.search])
  if (auth && app.user.isGuest) {
    return <Navigate to={`/auth?next=${encodeURIComponent(loc.pathname)}`} replace />
  }
  return children
}

export default function App() {
  const app = useApp()
  const [landingOpen, setLandingOpen] = useState(landingRequested)
  const [splashOpen, setSplashOpen] = useState(() => !landingRequested())
  const [splashExit, setSplashExit] = useState(false)
  const [splashKey, setSplashKey] = useState(0)
  const hiddenAt = useRef(0)
  const homeReady = !app.booting && app.onboardingDone && app.locationGranted && Boolean(app.location)

  useEffect(() => {
    if (!app.toast) return undefined
    const t = setTimeout(() => app.setToast(null), 2800)
    return () => clearTimeout(t)
  }, [app.toast])

  useEffect(() => {
    function reopen() {
      setSplashExit(false)
      setSplashKey((n) => n + 1)
      setSplashOpen(true)
    }
    function onVisibility() {
      if (document.visibilityState === 'hidden') {
        hiddenAt.current = Date.now()
        return
      }
      if (hiddenAt.current && Date.now() - hiddenAt.current > 700) reopen()
      hiddenAt.current = 0
    }
    function onPageShow(event) {
      if (event.persisted) reopen()
    }
    document.addEventListener('visibilitychange', onVisibility)
    window.addEventListener('pageshow', onPageShow)
    return () => {
      document.removeEventListener('visibilitychange', onVisibility)
      window.removeEventListener('pageshow', onPageShow)
    }
  }, [])

  const showApp = !landingOpen && (!splashOpen || (splashExit && homeReady))

  function enterApp() {
    if (hostedStatic) return
    sessionStorage.setItem('servfex_ny_landing', 'seen')
    setLandingOpen(false)
    setSplashOpen(true)
    if (window.location.pathname === '/happy-new-year') {
      window.history.replaceState(null, '', '/')
    }
  }

  if (landingOpen) {
    return <NewYearLanding onContinue={enterApp} />
  }

  return (
    <>
      {showApp && !app.onboardingDone ? <div className="phone"><OnboardingScreen /></div> : null}
      {showApp && app.onboardingDone && (!app.locationGranted || !app.location) ? <div className="phone"><LocationGate /></div> : null}
      {showApp && homeReady ? (
    <Routes>
      <Route path="/" element={<MainScreen />} />
      <Route path="/auth" element={<div className="phone"><AuthScreen /></div>} />
      <Route path="/search" element={<SearchScreen />} />
      <Route path="/category/:id" element={<CategoryScreen />} />
      <Route path="/section/:id" element={<SectionScreen />} />
      <Route path="/service/:id" element={<ServiceScreen />} />
      <Route path="/book" element={<Guard auth><BookingFlowScreen /></Guard>} />
      <Route path="/waiting/:ids" element={<Guard auth><WaitingScreen /></Guard>} />
      <Route path="/booking/:id" element={<Guard auth><BookingDetailsScreen /></Guard>} />
      <Route path="/chat/:id" element={<Guard auth><ChatScreen /></Guard>} />
      <Route path="/addresses" element={<Guard auth><AddressesScreen /></Guard>} />
      <Route path="/wallet" element={<Guard auth><WalletScreen /></Guard>} />
      <Route path="/notifications" element={<Guard auth><NotificationsScreen /></Guard>} />
      <Route path="/support" element={<SupportScreen />} />
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
      ) : null}
      {splashOpen ? (
        <SplashScreen
          key={splashKey}
          canSink={app.onboardingDone}
          onExit={() => setSplashExit(true)}
          onDone={() => {
            setSplashOpen(false)
            setSplashExit(false)
          }}
        />
      ) : null}
    </>
  )
}
