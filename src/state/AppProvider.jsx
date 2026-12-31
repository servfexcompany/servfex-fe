import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react'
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
import { reversePlace } from '../lib/geo.js'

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

function readStoredLocation() {
  const stored = readJson(KEYS.location, null)
  const lat = Number(stored?.lat)
  const lng = Number(stored?.lng)
  if (!stored || !Number.isFinite(lat) || !Number.isFinite(lng) || (lat === 0 && lng === 0)) return null
  return { ...stored, lat, lng }
}

function guestUser() {
  return { id: '', name: 'Guest', phone: '', email: '', profilePhotoUrl: '', isGuest: true }
}

export function AppProvider({ children }) {
  const [booting, setBooting] = useState(true)
  const [user, setUser] = useState(() => readJson(KEYS.user, guestUser()))
  const [location, setLocationState] = useState(() => readStoredLocation())
  const [locationGranted, setLocationGranted] = useState(Boolean(readStoredLocation()))
  const [cart, setCart] = useState(() => readJson(KEYS.cart, []))
  const [onboardingDone, setOnboardingDone] = useState(() => localStorage.getItem(KEYS.onboarding) === '1')
  const [layout, setLayout] = useState(null)
  const [categories, setCategories] = useState([])
  const [services, setServices] = useState([])
  const [coverage, setCoverage] = useState({ inServiceArea: true, resolved: false })
  const [addresses, setAddresses] = useState([])
  const [bookings, setBookings] = useState([])
  const [bookingsError, setBookingsError] = useState('')
  const [bookingsLoading, setBookingsLoading] = useState(false)
  const [notifications, setNotifications] = useState([])
  const [unreadCount, setUnreadCount] = useState(0)
  const [toast, setToast] = useState(null)
  const [catalogLoading, setCatalogLoading] = useState(false)
  const [socketTick, setSocketTick] = useState(0)
  const [locationTick, setLocationTick] = useState(0)
  const [chatTick, setChatTick] = useState(0)
  const socketRef = useRef(null)
  const joinedBookingsRef = useRef(new Set())
  const [pendingAuthPath, setPendingAuthPath] = useState(sessionStorage.getItem('servfex_pending_path') || '')

  const showToast = useCallback((message, action) => {
    setToast({ message, action, id: Date.now() })
  }, [])

  const persistUser = useCallback((next) => {
    setUser(next)
    localStorage.setItem(KEYS.user, JSON.stringify(next))
  }, [])

  const setLocation = useCallback((next) => {
    const lat = Number(next?.lat)
    const lng = Number(next?.lng)
    const saved = next && Number.isFinite(lat) && Number.isFinite(lng) && !(lat === 0 && lng === 0)
      ? { ...next, lat, lng, label: next.label || 'Selected location' }
      : null
    setLocationState(saved)
    if (saved) {
      localStorage.setItem(KEYS.location, JSON.stringify(saved))
      setLocationGranted(true)
    } else {
      localStorage.removeItem(KEYS.location)
      setLocationGranted(false)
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
      const rows = res.data?.addresses || res.addresses || []
      setAddresses(rows.map(parseAddress))
    } catch (err) {
      showToast(err.message || 'Could not load saved addresses')
    }
  }, [showToast])

  const refreshBookings = useCallback(async () => {
    if (!getToken()) {
      setBookings([])
      setBookingsError('')
      return
    }
    setBookingsLoading(true)
    try {
      const first = await api.get('/customer/bookings?limit=50&page=1')
      const rows = [...(first.data?.bookings || first.bookings || (Array.isArray(first.data) ? first.data : []))]
      const totalPages = Math.max(1, Number(first.pagination?.totalPages || 1))
      for (let page = 2; page <= totalPages; page += 1) {
        const next = await api.get(`/customer/bookings?limit=50&page=${page}`)
        rows.push(...(next.data?.bookings || next.bookings || []))
      }
      setBookings(rows.map(parseBooking).filter((row) => row.id))
      setBookingsError('')
    } catch (err) {
      setBookingsError(err.message || 'Could not load bookings')
    } finally {
      setBookingsLoading(false)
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
    if (!location?.lat || !location?.lng || location.headerResolved) return undefined
    let cancelled = false
    reversePlace(location.lat, location.lng).then((place) => {
      if (cancelled) return
      setLocation({
        ...location,
        label: place.label && !String(place.label).startsWith('GPS (') ? place.label : location.label,
        area: place.area || location.area || '',
        nearby: place.nearby || location.nearby || '',
        city: place.city || location.city || '',
        state: place.state || location.state || '',
        postalCode: place.postalCode || location.postalCode || '',
        headerResolved: true,
      })
    }).catch(() => {
      if (!cancelled) setLocation({ ...location, headerResolved: true })
    })
    return () => { cancelled = true }
  }, [location, setLocation])

  useEffect(() => {
    if (!user.isGuest && getToken()) {
      refreshProfile()
      refreshAddresses()
      refreshBookings()
      refreshNotifications()
    }
  }, [user.isGuest, refreshAddresses, refreshBookings, refreshNotifications, refreshProfile, socketTick])

  const joinBooking = useCallback((bookingId) => {
    if (!bookingId) return
    joinedBookingsRef.current.add(bookingId)
    socketRef.current?.emit('booking:join', { bookingId })
  }, [])

  const leaveBooking = useCallback((bookingId) => {
    if (!bookingId) return
    joinedBookingsRef.current.delete(bookingId)
    socketRef.current?.emit('booking:leave', { bookingId })
  }, [])

  useEffect(() => {
    if (user.isGuest || !getToken()) return undefined
    const socket = io(apiOrigin(), {
      path: '/api/socket.io',
      // Browser live updates use polling. A websocket upgrade through the API proxy
      // can drop the Engine.IO session, so the site never receives location or chat.
      transports: ['polling'],
      upgrade: false,
      withCredentials: true,
      reconnection: true,
      reconnectionAttempts: Infinity,
      reconnectionDelay: 1500,
      auth: { token: getToken() },
    })
    socketRef.current = socket
    const bump = () => setSocketTick(Date.now())
    const joinOpenRooms = () => {
      if (coverage.matchedHubId) socket.emit('hub:join', { hubId: coverage.matchedHubId })
      for (const bookingId of joinedBookingsRef.current) {
        socket.emit('booking:join', { bookingId })
      }
    }
    socket.on('connect', () => {
      joinOpenRooms()
      bump()
    })
    socket.on('booking:updated', bump)
    socket.on('booking:new', bump)
    socket.on('booking:assignment', bump)
    socket.on('booking:location', () => {
      bump()
      setLocationTick(Date.now())
    })
    socket.on('booking:chat', () => {
      bump()
      setChatTick(Date.now())
    })
    socket.on('hub:catalog', bump)
    if (socket.connected) joinOpenRooms()
    return () => {
      socket.disconnect()
      if (socketRef.current === socket) socketRef.current = null
    }
  }, [user.isGuest, coverage.matchedHubId])

  const addToCart = useCallback((service, pkg, quantity = 1, addOns = []) => {
    const selected = pkg && !pkg.subPackages?.length ? pkg : (service.packages || []).find((p) => !p.subPackages?.length)
    if (!selected && (pkg || (service.packages || []).length)) return false
    const chosenAddOns = (Array.isArray(addOns) ? addOns : []).filter((addOn) => addOn?.id)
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
      addOns: chosenAddOns.map((addOn) => ({ id: addOn.id, name: addOn.name, price: Number(addOn.price) || 0 })),
    }
    persistCart((prev) => {
      const key = `${item.serviceId}|${item.packageId}`
      const existing = prev.find((row) => `${row.serviceId}|${row.packageId}` === key)
      if (existing) {
        return prev.map((row) => (
          `${row.serviceId}|${row.packageId}` === key
            ? { ...row, quantity: Math.min(9, row.quantity + quantity), addOns: item.addOns }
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
    () => cart.reduce((sum, item) => {
      const addOnTotal = (item.addOns || []).reduce((n, addOn) => n + Number(addOn.price || 0), 0)
      return sum + Number(item.unitPrice || 0) * Number(item.quantity || 1) + addOnTotal
    }, 0),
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
        const next = { label: `GPS (${lat.toFixed(2)}, ${lng.toFixed(2)})`, lat, lng, addressId: null }
        setLocation(next)
        try {
          const place = await reversePlace(lat, lng)
          const labeled = {
            ...next,
            label: place.label || next.label,
            area: place.area || '',
            nearby: place.nearby || '',
            city: place.city,
            state: place.state,
            postalCode: place.postalCode,
            headerResolved: true,
          }
          setLocation(labeled)
          resolve(labeled)
        } catch {
          resolve(next)
        }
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
    bookingsError,
    bookingsLoading,
    notifications,
    unreadCount,
    toast,
    catalogLoading,
    socketTick,
    locationTick,
    chatTick,
    joinBooking,
    leaveBooking,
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
