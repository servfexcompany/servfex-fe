import { useEffect, useMemo, useState } from 'react'
import { Lottie } from 'lottie-react'
import { useNavigate, useParams } from 'react-router-dom'
import cartEmpty from '../assets/cart-empty.json'
import { TopBar } from '../components/ui.jsx'
import { CoinBill, cashPayable, readRedeemPreference, useCoinQuote, writeRedeemPreference } from '../components/CoinRedeem.jsx'
import { api } from '../lib/api.js'
import { fullAddress, parseBooking } from '../lib/catalog.js'
import { formatClock, formatWhen, money, upcomingDates, uuid } from '../lib/format.js'
import { canTrackProfessional, normalizeStatus, statusMeta } from '../lib/status.js'
import { useApp } from '../state/AppProvider.jsx'

export function BookingFlowScreen() {
  const app = useApp()
  const nav = useNavigate()
  const dates = upcomingDates(7)
  const items = app.cart
  const [step, setStep] = useState(0)
  const [index, setIndex] = useState(0)
  const [date, setDate] = useState(dates[0].date)
  const [slotsByKey, setSlotsByKey] = useState({})
  const [available, setAvailable] = useState([])
  const [booked, setBooked] = useState([])
  const [addressId, setAddressId] = useState('')
  const [addressReady, setAddressReady] = useState(false)
  const [pickingAddress, setPickingAddress] = useState(true)
  const [slotsLoading, setSlotsLoading] = useState(false)
  const [emptyReason, setEmptyReason] = useState('')
  const [alt, setAlt] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const [redeemCoins, setRedeemCoins] = useState(() => readRedeemPreference())
  const item = items[index]
  const checkout = step === 1
  const selectedAddress = app.addresses.find((addr) => addr.id === addressId) || null
  const { quote } = useCoinQuote(items, addressId, redeemCoins)

  useEffect(() => {
    if (app.user.isGuest) {
      app.requireAuth('/book')
      nav('/auth?next=/book', { replace: true })
    }
  }, [app.user.isGuest])

  useEffect(() => {
    let cancelled = false
    Promise.resolve(app.refreshAddresses()).finally(() => {
      if (!cancelled) setAddressReady(true)
    })
    return () => { cancelled = true }
  }, [])

  useEffect(() => {
    if (!app.addresses.length) {
      setAddressId('')
      return
    }
    if (addressId && app.addresses.some((addr) => addr.id === addressId)) return
    const preferred = app.addresses.find((addr) => addr.isDefault) || app.addresses[0]
    setSlotsByKey({})
    setAddressId(preferred?.id || '')
  }, [app.addresses, addressId])

  useEffect(() => {
    if (!item || !addressId || checkout || pickingAddress) return
    let cancelled = false
    setSlotsLoading(true)
    setAvailable([])
    setBooked([])
    setError('')
    setEmptyReason('')
    const q = new URLSearchParams({ serviceId: item.serviceId, addressId, date })
    if (item.packageId && item.packageId !== 'pkg_default') q.set('packageId', item.packageId)
    if (item.quantity > 1) q.set('quantity', String(item.quantity))
    api.get(`/customer/availability/slots?${q}`).then((res) => {
      if (cancelled) return
      setAvailable(res.data?.slots || [])
      setBooked(res.data?.bookedSlots || [])
      setEmptyReason(res.data?.emptyReason || '')
    }).catch((err) => {
      if (!cancelled) {
        setAvailable([])
        setBooked([])
        setError(err.message)
      }
    }).finally(() => {
      if (!cancelled) setSlotsLoading(false)
    })
    return () => { cancelled = true }
  }, [item, addressId, date, checkout, pickingAddress])

  function slotKey(row) {
    return `${row.serviceId}|${row.packageId}`
  }

  function chooseDate(nextDate) {
    setDate(nextDate)
    if (!item) return
    const key = slotKey(item)
    setSlotsByKey((prev) => {
      if (!prev[key] || prev[key].scheduledDate === nextDate) return prev
      const next = { ...prev }
      delete next[key]
      return next
    })
  }

  function chooseAddress(id) {
    if (id !== addressId) setSlotsByKey({})
    setAddressId(id)
  }

  function openSlots() {
    setIndex(0)
    setPickingAddress(false)
    const first = slotsByKey[slotKey(items[0])]
    if (first?.scheduledDate) setDate(first.scheduledDate)
  }

  function goNextService() {
    if (index < items.length - 1) {
      const nextIndex = index + 1
      const nextSlot = slotsByKey[slotKey(items[nextIndex])]
      setIndex(nextIndex)
      if (nextSlot?.scheduledDate) setDate(nextSlot.scheduledDate)
      return
    }
    setStep(1)
  }

  function goBackFromSlots() {
    if (index > 0) {
      const prevIndex = index - 1
      const prevSlot = slotsByKey[slotKey(items[prevIndex])]
      setIndex(prevIndex)
      if (prevSlot?.scheduledDate) setDate(prevSlot.scheduledDate)
      return
    }
    setPickingAddress(true)
  }

  async function book() {
    setBusy(true)
    setError('')
    try {
      const cartGroupId = items.length > 1 ? uuid() : null
      const drafts = items.map((row, i) => {
        const slot = slotsByKey[`${row.serviceId}|${row.packageId}`]
        return {
          serviceId: row.serviceId,
          packageId: row.packageId !== 'pkg_default' ? row.packageId : undefined,
          addressId,
          scheduledDate: slot.scheduledDate,
          scheduledTimeSlot: slot.scheduledTimeSlot,
          scheduledStartAt: slot.scheduledStartAt,
          scheduledEndAt: slot.scheduledEndAt,
          slotType: slot.slotType,
          notes: alt.length === 10 ? `Alternate contact: ${alt}` : '',
          alternateContact: alt.length === 10 ? alt : undefined,
          paymentMethod: 'CASH',
          redeemCoins,
          cartGroupId,
          cartGroupIndex: cartGroupId ? i : undefined,
          quantity: row.quantity,
          addOnIds: (row.addOns || []).map((addOn) => addOn.id).filter(Boolean),
        }
      })
      let ids = []
      if (drafts.length > 1) {
        const res = await api.post('/customer/bookings/cart', { cartGroupId, redeemCoins, items: drafts })
        ids = (res.data?.bookings || []).map((b) => b.id)
      } else {
        const res = await api.post('/customer/bookings', drafts[0])
        ids = [res.data?.booking?.id || res.data?.id]
      }
      app.persistCart([])
      app.refreshBookings()
      nav(`/waiting/${ids.join(',')}`, { replace: true })
    } catch (err) {
      setError(err.message)
    } finally {
      setBusy(false)
    }
  }

  if (!items.length) {
    return (
      <div className="phone cart-empty">
        <Lottie className="cart-empty-anim" src={cartEmpty} loop autoplay />
        <div className="h2">Your cart is empty</div>
        <p>Add a service from Home to book it from here.</p>
        <button className="btn" onClick={() => nav('/')}>Browse services</button>
      </div>
    )
  }

  const selectedSlot = item ? slotsByKey[slotKey(item)] : null
  const payable = money(cashPayable(quote, redeemCoins, app.cartTotal))

  return (
    <div className="phone">
      <TopBar title={checkout ? 'Checkout' : pickingAddress ? 'Service address' : (items.length > 1 ? `Select date & time (${index + 1}/${items.length})` : 'Select date & time')} onBack={() => (checkout ? setStep(0) : pickingAddress ? nav(-1) : goBackFromSlots())} />
      <div className="page book-page">
        <div className="book-steps" aria-label="Booking steps">
          <div className={`book-step ${pickingAddress && !checkout ? 'on' : 'done'}`}>
            <span className="book-step-dot">1</span>
            <span className="book-step-label">Address</span>
          </div>
          <div className={`book-step ${!pickingAddress && !checkout ? 'on' : checkout ? 'done' : ''}`}>
            <span className="book-step-dot">2</span>
            <span className="book-step-label">Time</span>
          </div>
          <div className={`book-step ${checkout ? 'on' : ''}`}>
            <span className="book-step-dot">3</span>
            <span className="book-step-label">Confirm</span>
          </div>
        </div>

        {!checkout && pickingAddress ? (
          <>
            <div className="card book-services">
              {items.map((row, i) => (
                <div key={`${row.serviceId}|${row.packageId}`} className="book-service-row">
                  <div>
                    <strong>{row.serviceName}</strong>
                    <div className="muted">{row.packageName} · {row.durationText}{row.quantity > 1 ? ` · Qty ${row.quantity}` : ''}</div>
                  </div>
                  {items.length > 1 ? <span className="book-count">{i + 1}/{items.length}</span> : null}
                </div>
              ))}
            </div>
            <div className="book-lead">
              <div className="h2">Where should we come?</div>
              <p className="muted">Add the service address first. Date and time slots open after that.</p>
            </div>
            {!addressReady && !app.addresses.length ? <p className="muted book-status">Loading addresses…</p> : null}
            {addressReady && !app.addresses.length ? (
              <div className="card book-empty">
                <strong>Add a service address</strong>
                <p className="muted">Slots depend on the doorstep, so we need the house or flat before showing times.</p>
                <button className="btn" onClick={() => nav('/addresses?next=/book&add=1')}>Add address</button>
              </div>
            ) : null}
            {app.addresses.map((addr) => (
              <button key={addr.id} className={`card book-address ${addr.id === addressId ? 'on' : ''}`} onClick={() => chooseAddress(addr.id)}>
                <div>
                  <strong>{addr.label}{addr.isDefault ? ' · Default' : ''}</strong>
                  <div className="muted">{fullAddress(addr)}</div>
                </div>
                <span className="book-pick" aria-hidden="true" />
              </button>
            ))}
            {app.addresses.length ? (
              <button className="btn outline book-add" onClick={() => nav('/addresses?next=/book&add=1')}>Add another address</button>
            ) : null}
          </>
        ) : null}

        {!checkout && !pickingAddress ? (
          <>
            <button className="card book-address on" onClick={() => setPickingAddress(true)}>
              <div>
                <div className="book-address-top">
                  <strong>{selectedAddress?.label || 'Service address'}</strong>
                  <span className="linkish">Change</span>
                </div>
                <div className="muted">{fullAddress(selectedAddress)}</div>
              </div>
            </button>
            <div className="card book-service">
              <div className="book-address-top">
                <strong>{item.serviceName}</strong>
                {items.length > 1 ? <span className="muted">Service {index + 1} of {items.length}</span> : null}
              </div>
              <div className="muted">{item.packageName} · {item.durationText}{item.quantity > 1 ? ` · Qty ${item.quantity}` : ''}</div>
            </div>
            <div className="book-lead">
              <div className="h2">Date</div>
            </div>
            <div className="book-dates">
              {dates.map((d, i) => (
                <button key={d.date} className={`chip book-date ${date === d.date ? 'on' : ''}`} onClick={() => chooseDate(d.date)}>
                  <span>{d.weekday}</span>
                  <strong>{d.day}</strong>
                </button>
              ))}
            </div>
            <div className="book-lead">
              <div className="h2">Start time</div>
              <p className="muted">{slotsLoading ? 'Checking times for this address…' : 'Pick a start time for this service.'}</p>
            </div>
            {slotsLoading ? (
              <div className="book-slots" aria-hidden="true">
                {Array.from({ length: 6 }).map((_, i) => <div key={i} className="slot-chip slot-skel" />)}
              </div>
            ) : null}
            {!slotsLoading && !available.length && !booked.length ? (
              <div className="card book-empty">
                <strong>No start times for this day</strong>
                <p className="muted">{slotEmptyText(emptyReason, error)}</p>
                <button className="btn outline" onClick={() => setPickingAddress(true)}>Change address</button>
              </div>
            ) : null}
            {!slotsLoading && !available.length && booked.length ? (
              <p className="muted book-status">Every open start time is already taken. Try another date.</p>
            ) : null}
            {!slotsLoading ? (
              <div className="book-slots">
                {available.map((slot) => {
                  const selected = selectedSlot?.scheduledStartAt === slot.scheduledStartAt
                  return (
                    <button key={slot.scheduledStartAt} className={`slot-chip ${selected ? 'on' : ''}`} onClick={() => setSlotsByKey((prev) => ({ ...prev, [slotKey(item)]: slot }))}>
                      <strong>{formatClock(slot.scheduledStartAt)}</strong>
                      {slot.slotType === 'EXPRESS' ? <span>Express</span> : null}
                    </button>
                  )
                })}
                {booked.map((slot) => (
                  <div key={slot.scheduledStartAt} className="slot-chip booked">
                    <strong>{formatClock(slot.scheduledStartAt)}</strong>
                    <span>Booked</span>
                  </div>
                ))}
              </div>
            ) : null}
            {error && (available.length || booked.length) ? <p className="book-status" style={{ color: 'var(--error)' }}>{error}</p> : null}
          </>
        ) : null}

        {checkout ? (
          <>
            {items.map((row) => {
              const slot = slotsByKey[slotKey(row)]
              return (
                <div className="card book-service" key={row.packageId}>
                  <strong>{row.serviceName}</strong>
                  <div className="muted">{row.packageName}</div>
                  <div>{formatWhen(slot?.scheduledDate, slot?.scheduledTimeSlot)}</div>
                </div>
              )
            })}
            <button className="card book-address on" onClick={() => { setStep(0); setPickingAddress(true); setError('') }}>
              <div>
                <div className="book-address-top">
                  <strong>{selectedAddress?.label || 'Service address'}</strong>
                  <span className="linkish">Change</span>
                </div>
                <div className="muted">{fullAddress(selectedAddress)}</div>
              </div>
            </button>
            <input className="field book-alt" placeholder="Alternate contact number" value={alt} onChange={(e) => setAlt(e.target.value.replace(/\D/g, '').slice(0, 10))} />
            <div className="card bill-card">
              <strong>Price summary</strong>
              <CoinBill quote={quote} redeemCoins={redeemCoins} onToggle={(on) => { setRedeemCoins(on); writeRedeemPreference(on) }} itemTotal={app.cartTotal} embedded />
            </div>
            {error ? <p className="book-status" style={{ color: 'var(--error)' }}>{error}</p> : null}
            <button className="btn" disabled={busy || !addressId} onClick={book}>{busy ? 'Booking…' : `Book · ${payable}`}</button>
          </>
        ) : null}
      </div>

      {!checkout && pickingAddress && addressId ? (
        <div className="book-bar">
          <button className="btn wide" onClick={openSlots}>See time slots</button>
        </div>
      ) : null}
      {!checkout && !pickingAddress ? (
        <div className="book-bar">
          <div>
            <div className="muted">Amount to pay</div>
            <strong>{payable}</strong>
          </div>
          <button className="btn" disabled={!selectedSlot || selectedSlot.scheduledDate !== date} onClick={goNextService}>
            {index < items.length - 1 ? 'Next service' : 'Continue'}
          </button>
        </div>
      ) : null}
    </div>
  )
}

export function WaitingScreen() {
  const { ids } = useParams()
  const nav = useNavigate()
  const app = useApp()
  const [rows, setRows] = useState([])
  const idList = (ids || '').split(',').filter(Boolean)

  useEffect(() => {
    idList.forEach((id) => app.joinBooking(id))
    return () => idList.forEach((id) => app.leaveBooking(id))
  }, [ids])

  useEffect(() => {
    Promise.all(idList.map(async (id) => {
      const res = await api.get(`/customer/bookings/${id}`)
      const parsed = parseBooking(res.data?.booking || res.data)
      if (!parsed.pendingPackageChange) {
        try {
          const change = await api.get(`/customer/bookings/${id}/package-change`)
          parsed.pendingPackageChange = change.data?.pendingPackageChange || null
        } catch {
          parsed.pendingPackageChange = null
        }
      }
      return parsed
    })).then(setRows).catch(() => {})
    const timer = setInterval(() => {
      Promise.all(idList.map(async (id) => {
        const res = await api.get(`/customer/bookings/${id}`)
        const parsed = parseBooking(res.data?.booking || res.data)
        if (!parsed.pendingPackageChange) {
          try {
            const change = await api.get(`/customer/bookings/${id}/package-change`)
            parsed.pendingPackageChange = change.data?.pendingPackageChange || null
          } catch {
            parsed.pendingPackageChange = null
          }
        }
        return parsed
      })).then(setRows).catch(() => {})
    }, 4000)
    return () => clearInterval(timer)
  }, [ids, app.socketTick])

  const first = rows[0]
  const status = normalizeStatus(first?.status)
  const cancelled = status === 'CANCELLED'
  const assigned = first && statusMeta(first.status).reveal

  async function cancel() {
    if (!first) return
    await api.post(`/customer/bookings/${first.id}/cancel`, { reason: 'Cancelled by customer' })
    app.refreshBookings()
    nav('/', { replace: true })
  }

  return (
    <div className="phone">
      <TopBar title="Service Request" onBack={() => nav('/', { replace: true })} />
      <div className="page">
        {cancelled ? <div className="h1">Booking Cancelled</div> : assigned ? <div className="h1">Professional Assigned!</div> : <div className="h1">Order Confirmed</div>}
        <p className="muted">{cancelled ? 'This request was cancelled.' : 'Your order is confirmed. Our expert will get to you before starting the service.'}</p>
        {first ? (
          <div className="card">
            <strong>{rows.length > 1 ? `${rows.length} services booked` : first.bookingNumber}</strong>
            {rows.map((b) => <div key={b.id}>{b.serviceName} · {money(b.totalAmount)}</div>)}
            <div className="muted">{formatWhen(first.scheduledDate, first.scheduledTimeSlot)}</div>
            <div className="muted">{fullAddress(first.address)}</div>
          </div>
        ) : null}
        {rows.find((row) => row.pendingPackageChange) ? (
          <button className="btn" onClick={() => nav(`/booking/${rows.find((row) => row.pendingPackageChange).id}`)}>Review package update</button>
        ) : null}
        {assigned ? <button className="btn" onClick={() => nav(`/booking/${first.id}`)}>Track Expert on Live Map</button> : null}
        <button className="btn outline" style={{ marginTop: 8 }} onClick={() => nav('/?tab=bookings')}>View in My Bookings</button>
        {!cancelled && statusMeta(first?.status).cancel ? <button className="btn danger" style={{ marginTop: 8 }} onClick={cancel}>Cancel Request</button> : null}
      </div>
    </div>
  )
}

export function BookingDetailsScreen() {
  const { id } = useParams()
  const nav = useNavigate()
  const app = useApp()
  const [booking, setBooking] = useState(null)
  const [loadError, setLoadError] = useState('')
  const [pin, setPin] = useState('')
  const [pinType, setPinType] = useState('START')
  const [track, setTrack] = useState(null)
  const [rating, setRating] = useState(5)
  const [comment, setComment] = useState('')
  const [issue, setIssue] = useState('')
  const meta = statusMeta(booking?.status)

  async function pendingChangeFor(bookingId) {
    try {
      const res = await api.get(`/customer/bookings/${bookingId}/package-change`)
      return res.data?.pendingPackageChange || null
    } catch {
      return null
    }
  }

  async function load() {
    setLoadError('')
    const res = await api.get(`/customer/bookings/${id}`)
    const parsed = parseBooking(res.data?.booking || res.data)
    let pending = parsed.pendingPackageChange || await pendingChangeFor(parsed.id)
    let hostId = parsed.id
    if (!pending) {
      for (const siblingId of parsed.siblingBookingIds.filter((sid) => sid && sid !== parsed.id)) {
        const siblingPending = await pendingChangeFor(siblingId)
        if (siblingPending) {
          pending = siblingPending
          hostId = siblingId
          break
        }
      }
    }
    parsed.pendingPackageChange = pending
    parsed.packageChangeBookingId = hostId
    setBooking(parsed)
    if (metaPin(parsed.status)) {
      try {
        const otp = await api.get(`/customer/bookings/${id}/start-otp`)
        setPin(otp.data?.startOtp || otp.data?.completionOtp || otp.data?.otp || '')
        setPinType(otp.data?.pinType || 'START')
      } catch {
        setPin(parsed.startOtp || parsed.completionOtp || '')
      }
    }
    if (canTrackProfessional(parsed.status)) {
      try {
        const t = await api.get(`/customer/bookings/${id}/tracking`)
        setTrack(t.data?.tracking || t.data)
      } catch {
        setTrack(null)
      }
    } else {
      setTrack(null)
    }
  }

  useEffect(() => {
    app.joinBooking(id)
    return () => app.leaveBooking(id)
  }, [id])

  useEffect(() => {
    load().catch((err) => setLoadError(err.message || 'Could not load this order'))
    const timer = setInterval(() => {
      load().catch(() => {})
    }, 4000)
    return () => clearInterval(timer)
  }, [id, app.socketTick, app.locationTick])

  if (!booking) return <div className="phone empty">{loadError || 'Loading…'}</div>
  const proLat = Number(track?.professional?.latitude)
  const proLng = Number(track?.professional?.longitude)
  const hasProLocation = Number.isFinite(proLat) && Number.isFinite(proLng) && !(proLat === 0 && proLng === 0)
  const userLat = Number(track?.customer?.latitude ?? booking.address?.latitude)
  const userLng = Number(track?.customer?.longitude ?? booking.address?.longitude)
  const hasUserLocation = Number.isFinite(userLat) && Number.isFinite(userLng) && !(userLat === 0 && userLng === 0)
  const trackingOpen = canTrackProfessional(booking.status)
  const mapSrc = hasProLocation && hasUserLocation
    ? `https://maps.google.com/maps?saddr=${proLat},${proLng}&daddr=${userLat},${userLng}&output=embed`
    : `https://maps.google.com/maps?q=${proLat},${proLng}&z=15&output=embed`

  return (
    <div className="phone">
      <TopBar title={`#${booking.bookingNumber}`} onBack={() => nav(-1)} />
      <div className="page">
        <div className="card">
          <div className="h2">{meta.reveal ? meta.text : 'Order Confirmed'}</div>
          <p className="muted">{booking.serviceName}</p>
        </div>
        {trackingOpen ? (
          <div className="card">
            <strong>Live Route & Tracking</strong>
            {hasProLocation ? (
              <>
                {track?.etaMinutes ? <div className="muted">ETA {track.etaMinutes} min</div> : null}
                <div className="map-legend">
                  <span><i className="map-dot pro" /> {hasUserLocation ? 'A · Professional' : 'Professional'}</span>
                  {hasUserLocation ? <span><i className="map-dot you" /> B · Your location</span> : null}
                </div>
                <div className="map" style={{ marginTop: 8 }}>
                  <iframe title="Live route from professional to your location" src={mapSrc} />
                </div>
              </>
            ) : (
              <div className="muted" style={{ marginTop: 8 }}>Waiting for the professional’s live location.</div>
            )}
          </div>
        ) : null}
        {pin ? (
          <div className="card" style={{ background: 'linear-gradient(#fff, var(--purple-soft))' }}>
            <strong>{pinType === 'COMPLETION' ? 'Completion PIN' : 'Start PIN'}</strong>
            <div className="muted">{pinType === 'COMPLETION' ? 'SHARE WITH EXPERT after the work is done' : 'Share this PIN when the expert arrives'}</div>
            <div className="pin">{String(pin).split('').map((d, i) => <span key={i}>{d}</span>)}</div>
          </div>
        ) : null}
        <div className="card">
          <strong>Service Details</strong>
          <div>{booking.serviceName}</div>
          <div className="muted">{booking.packageName}</div>
          {(booking.lineItems || []).map((item) => (
            <div key={item.id || item.name} className="muted">{item.name} · {money(item.unitPrice)}</div>
          ))}
          {(booking.visitChain || []).filter((row) => row.id !== booking.id).map((row) => (
            <div key={row.id} className="muted">{row.packageName || 'Added service'} · {money(row.totalAmount)}</div>
          ))}
          <div>{money(booking.visitChain?.length > 1 ? booking.visitChain.reduce((sum, row) => sum + Number(row.totalAmount || 0), 0) : booking.totalAmount)}</div>
          <div className="muted">{formatWhen(booking.scheduledDate, booking.scheduledTimeSlot)}</div>
          <div className="muted">{fullAddress(booking.address)}</div>
        </div>
        {meta.reveal && booking.employee ? (
          <div className="card">
            <strong>Assigned Working Professional</strong>
            <div>{booking.employee.name}</div>
            <div className="muted">{booking.vendorName}</div>
            <button className="btn" style={{ marginTop: 8 }} onClick={() => nav(`/chat/${booking.id}`)}>Chat</button>
          </div>
        ) : null}
        {booking.pendingPackageChange ? (
          <div className="card">
            <strong>Package update request</strong>
            <p>
              Your expert has {String(booking.pendingPackageChange.mode || '').toUpperCase() === 'REPLACE' ? 'changed the package' : 'added a new order to this visit'}
              {': '}
              {(booking.pendingPackageChange.proposedItems || []).map((item) => item.name).filter(Boolean).join(', ') || 'updated package'}.
            </p>
            <div className="muted">Old price: {money(booking.pendingPackageChange.oldTotal)}</div>
            <div><strong>New price to pay: {money(booking.pendingPackageChange.newTotal)}</strong></div>
            <button className="btn" style={{ marginTop: 8 }} onClick={() => api.post(`/customer/bookings/${booking.packageChangeBookingId || id}/package-change/respond`, { accept: true }).then(load)}>Accept & update order</button>
            <button className="btn outline" style={{ marginTop: 8 }} onClick={() => api.post(`/customer/bookings/${booking.packageChangeBookingId || id}/package-change/respond`, { accept: false }).then(load)}>Reject — keep original</button>
          </div>
        ) : null}
        {['COMPLETED', 'PAID', 'PAYMENT_PENDING', 'AWAITING_CUSTOMER_CONFIRMATION', 'DISPUTED'].includes(normalizeStatus(booking.status)) ? (
          <div className="card">
            {normalizeStatus(booking.status) === 'AWAITING_CUSTOMER_CONFIRMATION' ? (
              <button className="btn green" onClick={() => api.post(`/customer/bookings/${id}/confirm-completion`, {}).then(load)}>Confirm completion</button>
            ) : null}
            {booking.canReview && !booking.hasReview ? (
              <>
                <div className="h2">Rate your service</div>
                <div>{[1, 2, 3, 4, 5].map((n) => <button key={n} className="icon-btn" onClick={() => setRating(n)}>{n <= rating ? '★' : '☆'}</button>)}</div>
                <textarea className="field" placeholder="Optional feedback" value={comment} onChange={(e) => setComment(e.target.value)} />
                <button className="btn green" onClick={() => api.post(`/customer/bookings/${id}/review`, { rating, comment }).then(load)}>Submit review</button>
              </>
            ) : null}
            <textarea className="field" style={{ marginTop: 8 }} placeholder="Report an issue" value={issue} onChange={(e) => setIssue(e.target.value)} />
            <button className="btn outline" style={{ marginTop: 8 }} onClick={() => api.post(`/customer/bookings/${id}/report-issue`, { reason: issue, issueReason: issue }).then(load)}>Report Issue</button>
          </div>
        ) : null}
        {meta.cancel ? (
          <button className="btn danger" onClick={() => api.post(`/customer/bookings/${id}/cancel`, { reason: 'Cancelled by customer' }).then(() => nav('/?tab=bookings'))}>Cancel booking</button>
        ) : null}
      </div>
    </div>
  )
}

function slotEmptyText(reason, error) {
  if (error) return error
  if (reason === 'NO_HUB') return 'This address is outside the current service area.'
  if (reason === 'NO_ELIGIBLE_PROS') return 'No professional is available for this service at this address.'
  if (reason === 'DAY_BOOKED') return 'Every start time for this day is already booked. Try another date.'
  if (reason === 'INSUFFICIENT_PROS') return 'Not enough professionals are free for this service length.'
  if (reason === 'NO_CAPACITY') return 'No start times are left for this day. Try another date.'
  return 'Try another date, or change the service address.'
}

function metaPin(status) {
  return statusMeta(status).pin
}

export function ChatScreen() {
  const { id } = useParams()
  const nav = useNavigate()
  const [messages, setMessages] = useState([])
  const [text, setText] = useState('')
  const [closed, setClosed] = useState(false)
  const app = useApp()
  const me = useMemo(() => JSON.parse(localStorage.getItem('servfex_user') || '{}'), [])

  async function load() {
    const res = await api.get(`/customer/bookings/${id}/messages`)
    setMessages(res.data?.messages || [])
    setClosed(res.data?.chatAvailable === false)
  }
  useEffect(() => {
    app.joinBooking(id)
    return () => app.leaveBooking(id)
  }, [id])
  useEffect(() => { load().catch(() => {}) }, [id, app.chatTick, app.socketTick])

  async function send(body) {
    await api.post(`/customer/bookings/${id}/messages`, body)
    setText('')
    load()
  }

  return (
    <div className="phone">
      <div className="chat">
        <TopBar title="Chat" onBack={() => nav(-1)} />
        <div className="page" style={{ paddingBottom: 0 }}>
          <strong>Chat with professional</strong>
          <p className="muted">Messages stay on this order. Phone numbers are never shared.</p>
        </div>
        <div className="msgs">
          {!messages.length ? <div className="empty">No messages yet.</div> : null}
          {messages.map((m) => {
            const mine = m.senderUserId === me.id || m.senderRole === 'CUSTOMER'
            return <div key={m.id} className={`bubble ${mine ? 'me' : 'them'}`}>{m.body}</div>
          })}
        </div>
        {closed ? <div className="page muted">Chat is closed for this order</div> : (
          <div className="composer">
            <input className="field" placeholder="Write a message" value={text} onChange={(e) => setText(e.target.value)} />
            <button className="btn" style={{ width: 88 }} onClick={() => text.trim() && send({ kind: 'TEXT', body: text.trim() })}>Send</button>
          </div>
        )}
      </div>
    </div>
  )
}
