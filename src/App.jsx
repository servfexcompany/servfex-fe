import { useEffect } from 'react'
import { Navigate, Route, Routes, useLocation } from 'react-router-dom'
import { useApp } from './state/AppProvider.jsx'
import { AuthScreen } from './screens/Auth.jsx'
import { LocationGate, OnboardingScreen, SplashScreen } from './screens/Gate.jsx'
import { MainScreen } from './screens/Main.jsx'
import { CategoryScreen, SearchScreen, SectionScreen, ServiceScreen } from './screens/Catalog.jsx'
import { BookingDetailsScreen, BookingFlowScreen, ChatScreen, WaitingScreen } from './screens/Order.jsx'
import { AddressesScreen, NotificationsScreen, SupportScreen } from './screens/Account.jsx'
import { WalletScreen } from './screens/Wallet.jsx'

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

  useEffect(() => {
    if (!app.toast) return undefined
    const t = setTimeout(() => app.setToast(null), 2800)
    return () => clearTimeout(t)
  }, [app.toast])

  if (app.booting) {
    return <div className="phone"><SplashScreen /></div>
  }
  if (!app.onboardingDone) {
    return <div className="phone"><OnboardingScreen /></div>
  }
  if (!app.locationGranted || !app.location) {
    return <div className="phone"><LocationGate /></div>
  }

  return (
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
  )
}
