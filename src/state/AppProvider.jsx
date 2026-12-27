import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react'
import { io } from 'socket.io-client'
import { api, apiOrigin, clearTokens, getToken, setTokens } from '../lib/api.js'
import {
  parseAddress,
  parseBooking,
  parseCategory,
  parseCoverage,
  parseHomeLayout,
  parseService,
} from '../lib/catalog.js'
import { locQuery, withLoc } from '../lib/format.js'

const AppContext = createContext(null)

const KEYS = {
  user: 'servfex_user',
  location: 'servfex_location',
  cart: 'servfex_cart',
  onboarding: 'servfex_onboarding_done',
  recent: 'servfex_recent_searches',
}

function readJson(key, fallback) {
  try {
    const raw = localStorage.getItem(key)
    return raw ? JSON.parse(raw) : fallback
  } catch {
    return fallback
  }
}

function guestUser() {
  return { id: '', name: 'Guest', phone: '', email: '', profilePhotoUrl: '', isGuest: true }
}

export function AppProvider({ children }) {
  const [booting, setBooting] = useState(true)
  const [user, setUser] = useState(() => readJson(KEYS.user, guestUser()))
  const [location, setLocationState] = useState(() => readJson(KEYS.location, null))
  const [locationGranted, setLocationGranted] = useState(Boolean(readJson(KEYS.location, null)))
  const [cart, setCart] = useState(() => readJson(KEYS.cart, []))
  const [onboardingDone, setOnboardingDone] = useState(() => localStorage.getItem(KEYS.onboarding) === '1')
  const [layout, setLayout] = useState(null)
  const [categories, setCategories] = useState([])
  const [services, setServices] = useState([])
  const [coverage, setCoverage] = useState({ inServiceArea: true, resolved: false })
  const [addresses, setAddresses] = useState([])
  const [bookings, setBookings] = useState([])
  const [notifications, setNotifications] = useState([])
  const [unreadCount, setUnreadCount] = useState(0)
  const [toast, setToast] = useState(null)
  const [catalogLoading, setCatalogLoading] = useState(false)
  const [socketTick, setSocketTick] = useState(0)
  const [pendingAuthPath, setPendingAuthPath] = useState(sessionStorage.getItem('servfex_pending_path') || '')

  const showToast = useCallback((message, action) => {
    setToast({ message, action, id: Date.now() })
  }, [])

  const persistUser = useCallback((next) => {
    setUser(next)
    localStorage.setItem(KEYS.user, JSON.stringify(next))
  }, [])

  const setLocation = useCallback((next) => {
    setLocationState(next)
    if (next) {
      localStorage.setItem(KEYS.location, JSON.stringify(next))
      setLocationGranted(true)
    } else {
      localStorage.removeItem(KEYS.location)
    }
  }, [])

  const persistCart = useCallback((itemsOrFn) => {
    setCart((prev) => {
      const next = typeof itemsOrFn === 'function' ? itemsOrFn(prev) : itemsOrFn
      localStorage.setItem(KEYS.cart, JSON.stringify(next))
      return next
    })
  }, [])

  const applyAuth = useCallback((data) => {
    const token = data.token || data.accessToken
    if (token) setTokens(token, data.refreshToken)
    const src = data.user || data.customer || {}
    persistUser({
      id: src.id || '',
      name: src.name || 'Customer',
      phone: src.phone || '',
      email: src.email || '',
      profilePhotoUrl: src.profilePhotoUrl || '',
      isGuest: false,
    })
  }, [persistUser])

  const logout = useCallback(() => {
    clearTokens()
    persistUser(guestUser())
    setAddresses([])
    setBookings([])
    setNotifications([])
    setUnreadCount(0)
  }, [persistUser])

  const refreshCatalog = useCallback(async () => {
    if (!location?.lat || !location?.lng) return
    setCatalogLoading(true)
    try {
      const [layoutRes, catRes, svcRes, hubRes] = await Promise.all([
        api.get(withLoc('/catalog/home-layout', location)),
        api.get(withLoc('/catalog/categories', location)),
        api.get(withLoc('/catalog/services?limit=100', location)),
        api.get(withLoc('/catalog/nearest-hub-contact', location)).catch(() => null),
      ])
      const parsedLayout = parseHomeLayout(layoutRes)
      const cats = (catRes.data?.categories || []).map(parseCategory)
      const svcs = (svcRes.data?.services || []).map(parseService)
      const cov = parseCoverage(svcRes.data || catRes.data || layoutRes.data, hubRes?.data?.contact)
      if (hubRes?.data?.contact) cov.nearestHubContact = parseCoverage({ contact: hubRes.data.contact }).nearestHubContact
      if (hubRes?.data?.coverage && cov.inServiceArea === false) {
        cov.message = hubRes.data.coverage.message || cov.message
      }
      setLayout(parsedLayout)
      setCategories(cats)
      setServices(svcs)
      setCoverage(cov)
    } catch (err) {
      showToast(err.message || 'Could not load services')
    } finally {
      setCatalogLoading(false)
    }
  }, [location, showToast])

  const refreshAddresses = useCallback(async () => {
    if (!getToken()) {
      setAddresses([])
      return
    }
    try {
      const res = await api.get('/customer/addresses')
      setAddresses((res.data?.addresses || []).map(parseAddress))
    } catch {
      setAddresses([])
    }
  }, [])

  const refreshBookings = useCallback(async () => {
    if (!getToken()) {
      setBookings([])
      return
    }
    try {
      const res = await api.get('/customer/bookings?limit=50')
      setBookings((res.data?.bookings || []).map(parseBooking))
    } catch {
      /* keep last */
    }
  }, [])

  const refreshNotifications = useCallback(async () => {
    if (!getToken()) {
      setNotifications([])
      setUnreadCount(0)
      return
    }
    try {
      const res = await api.get('/notifications?limit=50')
      setNotifications(res.data?.notifications || [])
      setUnreadCount(Number(res.data?.unreadCount || 0))
    } catch {
      /* ignore */
    }
  }, [])

  const refreshProfile = useCallback(async () => {
    if (!getToken()) return
    try {
      const res = await api.get('/customer/profile')
      const c = res.data?.customer || res.data?.user || {}
      persistUser({
        id: c.id || user.id,
        name: c.name || user.name,
        phone: c.phone || user.phone,
        email: c.email || user.email,
        profilePhotoUrl: c.profilePhotoUrl || '',
        isGuest: false,
      })
    } catch (err) {
      if (err.status === 401) logout()
    }
  }, [logout, persistUser, user.email, user.id, user.name, user.phone])

  useEffect(() => {
    const t = setTimeout(() => setBooting(false), 700)
    return () => clearTimeout(t)
  }, [])

  useEffect(() => {
    refreshCatalog()
  }, [refreshCatalog, socketTick])

  useEffect(() => {
    if (!user.isGuest && getToken()) {
      refreshProfile()
      refreshAddresses()
      refreshBookings()
      refreshNotifications()
    }
  }, [user.isGuest, refreshAddresses, refreshBookings, refreshNotifications, refreshProfile, socketTick])

  useEffect(() => {
    if (user.isGuest || !getToken()) return undefined
    const socket = io(apiOrigin(), {
      path: '/api/socket.io',
      transports: ['websocket', 'polling'],
      auth: { token: getToken() },
    })
    const bump = () => setSocketTick(Date.now())
    socket.on('booking:updated', bump)
    socket.on('booking:new', bump)
    socket.on('booking:assignment', bump)
    socket.on('booking:location', bump)
    socket.on('booking:chat', bump)
    socket.on('hub:catalog', bump)
    if (coverage.matchedHubId) socket.emit('hub:join', { hubId: coverage.matchedHubId })
    return () => socket.disconnect()
  }, [user.isGuest, coverage.matchedHubId])

  const addToCart = useCallback((service, pkg, quantity = 1) => {
    const selected = pkg && !pkg.subPackages?.length ? pkg : (service.packages || []).find((p) => !p.subPackages?.length)
    if (!selected && (pkg || (service.packages || []).length)) return false
    const item = {
      serviceId: service.id,
      packageId: selected?.id || 'pkg_default',
      serviceName: service.name,
      packageName: selected?.title || 'Standard Service',
      unitPrice: selected?.price || service.startingPrice,
      durationText: selected?.duration || service.durationText,
      imageUrl: selected?.cardImage || service.imageUrl,
      quantity: Math.min(9, Math.max(1, quantity)),
      allowQuantity: Boolean(selected?.allowQuantity),
    }
    persistCart((prev) => {
      const key = `${item.serviceId}|${item.packageId}`
      const existing = prev.find((row) => `${row.serviceId}|${row.packageId}` === key)
      if (existing) {
        return prev.map((row) => (
          `${row.serviceId}|${row.packageId}` === key
            ? { ...row, quantity: Math.min(9, row.quantity + (item.allowQuantity ? quantity : 0) || row.quantity) }
            : row
        ))
      }
      return [...prev, item]
    })
    showToast('Added to cart', { label: 'View Cart', tab: 'cart' })
    return true
  }, [persistCart, showToast])

  const toggleCart = useCallback((service, pkg) => {
    const selected = pkg && !pkg.subPackages?.length ? pkg : (service.packages || []).find((p) => !p.subPackages?.length) || null
    if (!selected && (service.packages || []).length) return 'pick'
    const packageId = selected?.id || 'pkg_default'
    const exists = cart.some((row) => row.serviceId === service.id && (pkg ? row.packageId === packageId : true))
    if (exists) {
      persistCart(cart.filter((row) => !(row.serviceId === service.id && (pkg ? row.packageId === packageId : true))))
      return 'removed'
    }
    addToCart(service, selected)
    return 'added'
  }, [addToCart, cart, persistCart])

  const inCart = useCallback((serviceId, packageId) => {
    if (packageId) return cart.some((row) => row.serviceId === serviceId && row.packageId === packageId)
    return cart.some((row) => row.serviceId === serviceId)
  }, [cart])

  const cartTotal = useMemo(
    () => cart.reduce((sum, item) => sum + Number(item.unitPrice || 0) * Number(item.quantity || 1), 0),
    [cart],
  )

  const requireAuth = useCallback((path) => {
    sessionStorage.setItem('servfex_pending_path', path || '/')
    setPendingAuthPath(path || '/')
  }, [])

  const consumePendingPath = useCallback(() => {
    const path = sessionStorage.getItem('servfex_pending_path') || pendingAuthPath || '/'
    sessionStorage.removeItem('servfex_pending_path')
    setPendingAuthPath('')
    return path
  }, [pendingAuthPath])

  const completeOnboarding = useCallback(() => {
    localStorage.setItem(KEYS.onboarding, '1')
    setOnboardingDone(true)
  }, [])

  const detectGps = useCallback(() => new Promise((resolve, reject) => {
    if (!navigator.geolocation) {
      reject(new Error('Location is not available in this browser'))
      return
    }
    navigator.geolocation.getCurrentPosition(
      async (pos) => {
        const lat = pos.coords.latitude
        const lng = pos.coords.longitude
        let label = `GPS (${lat.toFixed(2)}, ${lng.toFixed(2)})`
        try {
          const geo = await fetch(`https://nominatim.openstreetmap.org/reverse?format=jsonv2&lat=${lat}&lon=${lng}`, {
            headers: { Accept: 'application/json' },
          }).then((r) => r.json())
          const a = geo.address || {}
          const locality = a.suburb || a.neighbourhood || a.village || a.town || a.city_district || a.city
          const city = a.city || a.town || a.state_district || a.state
          label = locality && city && locality !== city ? `${locality}, ${city}` : (locality || city || label)
        } catch {
          /* keep GPS label */
        }
        const next = { label, lat, lng, addressId: null }
        setLocation(next)
        resolve(next)
      },
      () => reject(new Error('Allow location access to see services near you')),
      { enableHighAccuracy: true, timeout: 15000 },
    )
  }), [setLocation])

  const value = {
    booting,
    user,
    location,
    locationGranted,
    cart,
    cartTotal,
    onboardingDone,
    layout,
    categories,
    services,
    coverage,
    addresses,
    bookings,
    notifications,
    unreadCount,
    toast,
    catalogLoading,
    pendingAuthPath,
    locQuery: locQuery(location),
    outOfServiceArea: coverage.resolved && !coverage.inServiceArea,
    setLocation,
    setLocationGranted,
    showToast,
    setToast,
    applyAuth,
    logout,
    persistUser,
    refreshCatalog,
    refreshAddresses,
    refreshBookings,
    refreshNotifications,
    refreshProfile,
    addToCart,
    toggleCart,
    inCart,
    persistCart,
    requireAuth,
    consumePendingPath,
    completeOnboarding,
    detectGps,
    setPendingAuthPath,
  }

  return <AppContext.Provider value={value}>{children}</AppContext.Provider>
}

export function useApp() {
  const ctx = useContext(AppContext)
  if (!ctx) throw new Error('useApp must be used within AppProvider')
  return ctx
}

export { KEYS }
