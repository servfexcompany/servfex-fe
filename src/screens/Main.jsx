import { useEffect, useMemo, useState } from 'react'
import { Lottie } from 'lottie-react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import cartEmpty from '../assets/cart-empty.json'
import { Bell, CalendarDays, CheckCircle, ChevronDown, ChevronRight, Headset, Headphones, LogOut, MapPin, Shield, Truck, User, Wallet } from 'lucide-react'
import { BottomNav, DeskNav, LocationSheet, ServiceCard, SubPackageSheet, useAddHandler } from '../components/ui.jsx'
import { HomeSearch } from '../components/HomeSearch.jsx'
import { AuthScreen } from './Auth.jsx'
import { CoinBill, cashPayable, coinCount, readRedeemPreference, useCoinQuote, writeRedeemPreference } from '../components/CoinRedeem.jsx'
import {
  buildSubServiceGroups,
  fullAddress,
  headerAddress,
  hubArrivalMinutes,
  rankMostBookedPackages,
  rankPopularSubServices,
  resolveSlideImage,
  sectionEnabled,
  slideImagePosition,
  subServiceKey,
  subServiceMeta,
} from '../lib/catalog.js'
import { api } from '../lib/api.js'
import { formatWhen, money } from '../lib/format.js'
import { BOOKING_TABS, bookingTabById, bookingsForTab, defaultBookingsTab, statusMeta } from '../lib/status.js'
import { useApp } from '../state/AppProvider.jsx'

const WHY = [
  { icon: CheckCircle, title: 'Verified Professionals', desc: 'Every expert undergoes strict identity verification and background vetting.' },
  { icon: Wallet, title: 'Transparent Pricing', desc: 'Standard rates with zero hidden charges. Pay after job satisfaction.' },
  { icon: Truck, title: 'Live Tracking', desc: 'Track your specialist live on the map from dispatch to your door.' },
  { icon: Shield, title: 'Secure Booking', desc: 'Encrypted payments and contactless QR-based arrival verification.' },
  { icon: Headphones, title: 'Dedicated Support', desc: '24/7 in-app assistance for rescheduling, queries, and refunds.' },
]

export function MainScreen() {
  const app = useApp()
  const nav = useNavigate()
  const [params, setParams] = useSearchParams()
  const tab = params.get('tab') || 'home'
  const guestProfile = tab === 'profile' && app.user.isGuest
  const [sheet, setSheet] = useState(false)
  const [picker, setPicker] = useState(null)
  const add = useAddHandler()
  const inHub = Boolean(app.location && app.coverage?.resolved && app.coverage?.inServiceArea)
  const etaMinutes = inHub ? hubArrivalMinutes(app.location) : null
  const [deskCoins, setDeskCoins] = useState(null)
  const [redeemCoins, setRedeemCoins] = useState(() => readRedeemPreference())
  const cartAddressId = app.addresses?.find((a) => a.isDefault)?.id
  const { quote: cartQuote } = useCoinQuote(tab === 'cart' && !app.user.isGuest ? app.cart : [], cartAddressId, redeemCoins)
  function setCoinRedemption(on) {
    setRedeemCoins(on)
    writeRedeemPreference(on)
  }
  useEffect(() => {
    if (app.user.isGuest) {
      setDeskCoins(null)
      return undefined
    }
    let cancelled = false
    api.get('/customer/coins/wallet').then((res) => {
      if (!cancelled) setDeskCoins(res.data?.availableCoins ?? null)
    }).catch(() => {})
    return () => { cancelled = true }
  }, [app.user.isGuest, app.user.id])

  function setTab(next, extra = {}) {
    if (next === 'home') {
      setParams({})
      return
    }
    setParams({ tab: next, ...extra })
  }

  function gated(path) {
    if (app.user.isGuest) {
      app.requireAuth(path)
      nav(`/auth?next=${encodeURIComponent(path)}`)
      return
    }
    nav(path)
  }

  return (
    <div className="phone">
      {guestProfile ? null : (
      <DeskNav
        tab={tab}
        onTab={setTab}
        cartCount={app.cart.length}
        locationLabel={headerAddress(app.location)}
        etaMinutes={etaMinutes}
        unreadCount={app.unreadCount}
        onLocation={() => setSheet(true)}
        searchHints={app.layout?.searchHints}
        onWallet={() => nav('/wallet')}
        coinBalance={deskCoins}
        onSupport={() => gated('/support')}
        onNotifications={() => gated('/notifications')}
      />
      )}
      {tab === 'home' && <HomeTab onSheet={() => setSheet(true)} onAdd={(svc, pkg) => add(svc, pkg || null, (s, p) => setPicker({ s, p }))} gated={gated} etaMinutes={etaMinutes} />}
      {tab === 'cart' && <CartTab quote={cartQuote} redeemCoins={redeemCoins} onRedeem={setCoinRedemption} />}
      {tab === 'bookings' && <BookingsTab gated={gated} initialView={params.get('view')} />}
      {tab === 'profile' && <ProfileTab gated={gated} setTab={setTab} />}

      {!guestProfile && tab !== 'cart' && app.cart.length > 0 ? (
        <button className="cart-bar" onClick={() => setTab('cart')}>
          <div className="cart-bar-copy">
            <strong>{app.cart.map((i) => i.packageName || i.serviceName).join(', ')}</strong>
            <div className="cart-bar-meta">
              <span>{app.cart.length} {app.cart.length === 1 ? 'item' : 'items'}</span>
              <span className="cart-bar-price">{money(app.cartTotal)}</span>
            </div>
          </div>
          <span className="cart-bar-view">View Cart</span>
        </button>
      ) : null}

      {tab === 'cart' && app.cart.length > 0 && !app.outOfServiceArea ? (
        <div className="checkout-bar">
          <div>
            <div className="muted">Total payable</div>
            <strong>{money(cashPayable(cartQuote, redeemCoins, app.cartTotal))}</strong>
            {redeemCoins && Number(cartQuote?.coinsToUse) > 0 ? (
              <div className="checkout-coins">{coinCount(cartQuote.coinsToUse)} coins applied</div>
            ) : null}
          </div>
          <button className="btn" style={{ width: 160 }} onClick={() => {
            if (app.user.isGuest) {
              app.requireAuth('/book')
              nav('/auth?next=/book')
            } else nav('/book')
          }}>Select slot</button>
        </div>
      ) : null}

      {guestProfile ? null : <BottomNav tab={tab} onTab={setTab} cartCount={app.cart.length} />}
      {sheet ? <LocationSheet onClose={() => setSheet(false)} /> : null}
      {picker ? <SubPackageSheet service={picker.s} pkg={picker.p} onClose={() => setPicker(null)} /> : null}
      {app.toast ? (
        <div className="toast">
          <span>{app.toast.message}</span>
          {app.toast.action ? <button className="linkish" style={{ color: '#fff' }} onClick={() => { setTab(app.toast.action.tab); app.setToast(null) }}>{app.toast.action.label}</button> : null}
        </div>
      ) : null}
    </div>
  )
}

function HomeTab({ onSheet, onAdd, gated, etaMinutes }) {
  const app = useApp()
  const nav = useNavigate()
  const [coinBalance, setCoinBalance] = useState(null)
  useEffect(() => {
    if (app.user.isGuest) {
      setCoinBalance(null)
      return undefined
    }
    let cancelled = false
    api.get('/customer/coins/wallet').then((res) => {
      if (!cancelled) setCoinBalance(res.data?.availableCoins ?? null)
    }).catch(() => {})
    return () => { cancelled = true }
  }, [app.user.isGuest, app.user.id])
  const layout = app.layout
  const hints = layout?.searchHints || ['Sofa Cleaning']
  const [slide, setSlide] = useState(0)
  const slides = (layout?.slides || []).filter((s) => s.isActive)

  useEffect(() => {
    if (slides.length < 2) return undefined
    const t = setInterval(() => setSlide((n) => (n + 1) % slides.length), 4000)
    return () => clearInterval(t)
  }, [slides.length])

  useEffect(() => {
    if (!app.toast) return undefined
    const t = setTimeout(() => app.setToast(null), 2800)
    return () => clearTimeout(t)
  }, [app.toast, app])

  useEffect(() => {
    const coins = sessionStorage.getItem('servfex_welcome_coins')
    if (!coins) return
    sessionStorage.removeItem('servfex_welcome_coins')
    app.showToast(`${coins} welcome coins added`)
  }, [app])

  const sections = (layout?.serviceSections || []).filter((s) => s.enabled !== false)
  const phone = app.coverage.nearestHubContact?.phone
  const groups = useMemo(() => buildSubServiceGroups(app.categories, app.services), [app.categories, app.services])
  const popular = useMemo(() => rankPopularSubServices(groups, layout?.mostBooked), [groups, layout?.mostBooked])
  const booked = useMemo(() => rankMostBookedPackages(app.services, layout?.mostBooked, groups), [app.services, layout?.mostBooked, groups])
  const showDiscovery = !app.outOfServiceArea && sectionEnabled(layout, 'SEC-POPULAR')

  return (
    <div className="screen">
      {sectionEnabled(layout, 'SEC-HERO') ? (
        <div className="home-hero">
          <div className="hero-row">
            <div>
              {etaMinutes ? <div className="eta-line">In <b>{etaMinutes} mins</b></div> : <div className="delivering">{app.location ? 'YOUR LOCATION' : 'DELIVERING TO'}</div>}
              <button className="loc-btn" onClick={onSheet}>
                <MapPin size={16} />
                <span>{headerAddress(app.location)}</span>
                <ChevronDown size={16} />
              </button>
            </div>
            <div className="hero-actions">
              <button className="icon-btn" style={{ color: '#fff' }} onClick={() => gated('/support')}><Headset size={20} /></button>
              <button className={`wallet-btn${coinBalance != null ? ' has-count' : ''}`} onClick={() => nav('/wallet')} aria-label={coinBalance != null ? `Wallet, ${coinBalance} coins` : 'Wallet'}>
                <img src="/wallet-coins.png" alt="" />
                {coinBalance != null ? <span className="wallet-count">{Number(coinBalance).toLocaleString('en-IN')}</span> : null}
              </button>
            </div>
          </div>
          {sectionEnabled(layout, 'SEC-SEARCH-BAR') ? (
            <HomeSearch hints={hints} />
          ) : null}
        </div>
      ) : null}

      {!app.location ? (
        <div className="set-loc">
          <div>
            <strong>Set your delivery location</strong>
            <div>GPS helps us show doorstep services near you.</div>
          </div>
          <button className="btn" style={{ width: 88, minHeight: 36 }} onClick={onSheet}>Select</button>
        </div>
      ) : null}

      {sectionEnabled(layout, 'SEC-PROMO-PAGER') && slides[slide] ? (
        <div
          className="promo"
          onClick={() => {
            const s = slides[slide]
            if (s.targetCategoryId) nav(`/category/${s.targetCategoryId}`)
            else if (!s.imageUrl) nav('/search')
          }}
        >
          <div className="promo-slide" style={{ backgroundColor: slides[slide].bgColor }}>
            <img
              className="promo-img"
              src={resolveSlideImage(slides[slide])}
              alt=""
              style={{ objectPosition: slides[slide].imageUrl ? 'center' : slideImagePosition(slides[slide]) }}
            />
            {slides[slide].imageUrl ? null : <div className="promo-shade" />}
            {slides[slide].imageUrl ? null : (
              <div className="promo-copy">
                {slides[slide].tag ? <span className="tag" style={{ background: slides[slide].accentColor }}>{slides[slide].tag}</span> : null}
                <h3>{slides[slide].headline}</h3>
                <span className="promo-cta">
                  {(slides[slide].subtext || 'Book Now').replace('→', '').trim()}
                  <ChevronRight size={14} />
                </span>
              </div>
            )}
          </div>
          {slides.length > 1 ? (
            <div className="dots">
              {slides.map((s, i) => <span key={s.id || i} className={`dot ${i === slide ? 'on' : ''}`} />)}
            </div>
          ) : null}
        </div>
      ) : null}

      {app.outOfServiceArea ? (
        <div className="oor">
          <strong>Not available in your location</strong>
          <p className="muted">{app.coverage.message}</p>
          {app.coverage.nearestHubContact ? (
            <div>{app.coverage.nearestHubContact.managerName} · {app.coverage.nearestHubContact.hubName}</div>
          ) : null}
          {phone ? <a className="linkish" href={`tel:${phone}`}>Call hub manager</a> : null}
        </div>
      ) : null}

      {sectionEnabled(layout, 'SEC-CATEGORIES') ? (
        <div className="section">
          <div className="h2">Categories</div>
          <div className="grid-4" style={{ marginTop: 12 }}>
            {app.categories.map((cat) => (
              <button key={cat.id} className="cat" onClick={() => nav(`/category/${cat.id}`)}>
                {cat.imageUrl ? <img src={cat.imageUrl} alt="" /> : <div className="ph" />}
                <span>{cat.name}</span>
              </button>
            ))}
          </div>
        </div>
      ) : null}

      {showDiscovery && popular.length ? (
        <div className="section discover">
          <div className="h2">Popular in your area</div>
          <div className="rail">
            {popular.map((item) => {
              const meta = subServiceMeta(item)
              return (
                <button
                  key={subServiceKey(item)}
                  className="pop-card"
                  onClick={() => nav(item.subCategoryId === 'all' ? `/category/${item.categoryId}` : `/category/${item.categoryId}?sub=${encodeURIComponent(item.subCategoryId)}`)}
                >
                  {item.imageUrl ? <img src={item.imageUrl} alt="" /> : <div className="ph" />}
                  <strong>{item.name}</strong>
                  <span className="pop-meta">
                    {meta.reviewed ? `★ ${meta.reviewed.rating.toFixed(2)} (${meta.reviewed.reviewCount})` : ''}
                    {meta.reviewed && meta.durationLabel ? ' · ' : ''}
                    {meta.durationLabel || (!meta.reviewed ? `${meta.optionCount} option${meta.optionCount === 1 ? '' : 's'}` : '')}
                  </span>
                  {meta.startingPrice > 0 ? <span className="pop-from">Starts at</span> : null}
                  {meta.startingPrice > 0 ? <span className="price">{money(meta.startingPrice)}</span> : null}
                </button>
              )
            })}
          </div>
        </div>
      ) : null}

      {showDiscovery && booked.items.length ? (
        <div className="section discover">
          <div className="section-head">
            <div className="h2">{booked.fromBookings ? 'Most booked services' : 'Recommended services'}</div>
            {booked.items.length > 4 ? <button className="linkish" onClick={() => nav('/section/auto-most-booked')}>View more</button> : null}
          </div>
          <div className="group-card">
            {booked.items.slice(0, 4).map((item) => (
              <div className="svc-row" key={item.key}>
                <button className="svc-row-main" onClick={() => nav(`/service/${item.service.id}?pkg=${item.pkg.id}`)}>
                  {item.imageUrl ? <img src={item.imageUrl} alt="" /> : <div className="ph" />}
                  <span>
                    {item.title.toLowerCase().includes(item.service.name.toLowerCase()) ? null : <em>{item.service.name}</em>}
                    <strong>{item.title}</strong>
                    <span className="price">{item.isGroup ? `Starts at ${money(item.price)}` : money(item.price)}</span>
                    {item.originalPrice ? <span className="strike">{money(item.originalPrice)}</span> : null}
                  </span>
                </button>
                <button
                  className={`mini-add ${app.inCart(item.service.id, item.pkg.id) ? 'on' : ''}`}
                  onClick={() => onAdd(item.service, item.pkg)}
                >
                  {app.inCart(item.service.id, item.pkg.id) ? 'Added' : 'Add'}
                </button>
              </div>
            ))}
          </div>
        </div>
      ) : null}

      {sections.map((section) => {
        const ids = section.serviceIds || []
        const list = (section.services?.length ? section.services : app.services.filter((s) => ids.includes(s.id) || ids.length === 0))
        const resolved = ids.length ? app.services.filter((s) => ids.includes(s.id)) : (section.services?.length ? section.services : app.services.filter((s) => s.isPopular))
        const preview = (resolved.length ? resolved : list).slice(0, 8)
        if (!preview.length && !app.catalogLoading) return null
        return (
          <div className="section" key={section.id}>
            <div style={{ display: 'flex', justifyContent: 'space-between' }}>
              <div>
                <div className="h2">{section.title || 'Popular Services'}</div>
                <div className="muted">{section.subtitle}</div>
              </div>
              {resolved.length > 8 ? <button className="linkish" onClick={() => nav(`/section/${section.id}`)}>View more</button> : null}
            </div>
            <div className="svc-grid">
            {preview.map((svc) => (
              <ServiceCard
                key={svc.id}
                service={svc}
                inCart={app.inCart(svc.id)}
                outOfArea={app.outOfServiceArea}
                onOpen={() => nav(`/service/${svc.id}`)}
                onAdd={() => onAdd(svc)}
                onCallHub={() => phone && (window.location.href = `tel:${phone}`)}
              />
            ))}
            </div>
          </div>
        )
      })}

      {!app.outOfServiceArea && groups.length ? (
        <div className="section discover all-services">
          <div className="h2">All services</div>
          {groups.map((group) => (
            <div key={group.category.id}>
              <div className="group-label">{group.category.name}</div>
              <div className="group-card">
                {group.items.map((item) => {
                  const meta = subServiceMeta(item)
                  return (
                    <button
                      key={subServiceKey(item)}
                      className="svc-row svc-row-main"
                      onClick={() => nav(item.subCategoryId === 'all' ? `/category/${item.categoryId}` : `/category/${item.categoryId}?sub=${encodeURIComponent(item.subCategoryId)}`)}
                    >
                      {item.imageUrl ? <img src={item.imageUrl} alt="" /> : <div className="ph" />}
                      <span>
                        <strong>{item.name}</strong>
                        <em>
                          {meta.startingPrice > 0 ? `${meta.optionCount > 1 ? 'Starts at ' : ''}${money(meta.startingPrice)} · ` : ''}
                          {meta.optionCount} option{meta.optionCount === 1 ? '' : 's'}
                        </em>
                      </span>
                      <ChevronDown size={16} className="row-go" />
                    </button>
                  )
                })}
              </div>
            </div>
          ))}
        </div>
      ) : null}

      {sectionEnabled(layout, 'SEC-WHY-CHOOSE') ? (
        <div className="why">
          <div className="wrap">
          <div className="h1">Why Choose <span className="brand-word">Servfex</span>?</div>
          <div className="why-grid">
          {WHY.map((row) => {
            const Icon = row.icon
            return (
              <div className="why-row" key={row.title}>
                <div className="why-ico"><Icon size={18} /></div>
                <div>
                  <strong>{row.title}</strong>
                  <div className="muted">{row.desc}</div>
                </div>
              </div>
            )
          })}
          </div>
          </div>
        </div>
      ) : null}
    </div>
  )
}

function CartTab({ quote, redeemCoins, onRedeem }) {
  const app = useApp()
  const nav = useNavigate()
  if (!app.cart.length) {
    return (
      <div className="screen cart-empty">
        <Lottie className="cart-empty-anim" src={cartEmpty} loop autoplay />
        <div className="h2">{app.outOfServiceArea ? 'Outside service area' : 'Your cart is empty'}</div>
        <p>Add a service from Home to book it from here.</p>
        <button className="btn" onClick={() => nav('/')}>Browse services</button>
      </div>
    )
  }
  return (
    <div className="screen page">
      <div className="h1" style={{ marginBottom: 8 }}>Cart</div>
      <div className="cart-layout">
      <div>
      {app.cart.map((item) => (
        <div className="card cart-item" key={`${item.serviceId}|${item.packageId}`}>
          {item.imageUrl ? <img src={item.imageUrl} alt="" /> : <div className="ph" />}
          <div className="cart-item-body">
            <div className="cart-item-top">
              <strong>{item.serviceName}</strong>
              <strong>{money(item.unitPrice * item.quantity + (item.addOns || []).reduce((n, addOn) => n + Number(addOn.price || 0), 0))}</strong>
            </div>
            <div className="muted">{item.packageName}</div>
            {(item.addOns || []).length ? <div className="muted">{item.addOns.map((addOn) => addOn.name).join(', ')}</div> : null}
            <div className="muted">{item.durationText}</div>
            <div className="cart-item-actions">
              <div className="qty-step">
                <button type="button" aria-label={`Decrease ${item.serviceName}`} onClick={() => {
                  const next = Number(item.quantity || 1) - 1
                  if (next < 1) {
                    app.persistCart(app.cart.filter((row) => !(row.serviceId === item.serviceId && row.packageId === item.packageId)))
                    return
                  }
                  app.persistCart(app.cart.map((row) => (
                    row.serviceId === item.serviceId && row.packageId === item.packageId ? { ...row, quantity: next } : row
                  )))
                }}>−</button>
                <span>{item.quantity || 1}</span>
                <button type="button" aria-label={`Increase ${item.serviceName}`} disabled={(item.quantity || 1) >= 9} onClick={() => {
                  app.persistCart(app.cart.map((row) => (
                    row.serviceId === item.serviceId && row.packageId === item.packageId
                      ? { ...row, quantity: Math.min(9, Number(row.quantity || 1) + 1) }
                      : row
                  )))
                }}>+</button>
              </div>
              <button className="icon-btn" aria-label={`Remove ${item.serviceName}`} onClick={() => app.persistCart(app.cart.filter((row) => !(row.serviceId === item.serviceId && row.packageId === item.packageId)))}>✕</button>
            </div>
          </div>
        </div>
      ))}
      </div>
      <div className="card bill-card">
        <strong>Price summary</strong>
        {app.user.isGuest ? (
          <>
            <div className="bill-row"><span>Item total</span><span>{money(app.cartTotal)}</span></div>
            <div className="bill-row bill-payable"><strong>Cash payable</strong><strong>{money(app.cartTotal)}</strong></div>
          </>
        ) : quote ? (
          <CoinBill quote={quote} redeemCoins={redeemCoins} onToggle={onRedeem} itemTotal={app.cartTotal} embedded />
        ) : (
          <>
            <div className="bill-row"><span>Item total</span><span>{money(app.cartTotal)}</span></div>
            <div className="bill-row bill-payable"><strong>Cash payable</strong><strong>{money(app.cartTotal)}</strong></div>
          </>
        )}
      </div>
      </div>
    </div>
  )
}

function BookingsTab({ gated, initialView }) {
  const app = useApp()
  const nav = useNavigate()
  const requestedView = BOOKING_TABS.some((tab) => tab.id === initialView) ? initialView : ''
  const [sub, setSub] = useState(requestedView || 'upcoming')
  const [userPicked, setUserPicked] = useState(Boolean(requestedView))
  useEffect(() => {
    if (!app.user.isGuest) app.refreshBookings()
  }, [app.user.isGuest])
  useEffect(() => {
    if (requestedView) {
      setSub(requestedView)
      setUserPicked(true)
    }
  }, [requestedView])
  useEffect(() => {
    if (userPicked || app.bookingsLoading || app.bookingsError) return
    setSub(defaultBookingsTab(app.bookings, ''))
  }, [userPicked, app.bookings, app.bookingsLoading, app.bookingsError])
  if (app.user.isGuest) {
    return (
      <div className="screen empty guest-actions">
        <div className="h2">Manage Your Bookings</div>
        <p>Track active appointments and past receipts after you sign in.</p>
        <button className="btn" onClick={() => gated('/?tab=bookings')}>Log In / Register</button>
      </div>
    )
  }
  const tab = bookingTabById(sub)
  const rows = bookingsForTab(app.bookings, tab.id)
  const completedCount = bookingsForTab(app.bookings, 'completed').length
  return (
    <div className="screen bookings-page">
      <div className="bookings-head">
        <div className="h1">My Bookings</div>
        <p className="muted">Track active appointments and past receipts</p>
        <div className="booking-tabs" role="tablist" aria-label="Booking status">
          {BOOKING_TABS.map((t) => {
            const count = bookingsForTab(app.bookings, t.id).length
            return (
              <button
                key={t.id}
                type="button"
                role="tab"
                aria-selected={sub === t.id}
                className={`booking-tab ${sub === t.id ? 'on' : ''}`}
                onClick={() => {
                  setUserPicked(true)
                  setSub(t.id)
                }}
              >
                <span>{t.label}</span>
                <em>{count}</em>
              </button>
            )
          })}
        </div>
      </div>
      <div className="page bookings-list">
        {app.bookingsLoading ? <div className="empty">Loading bookings…</div> : null}
        {app.bookingsError ? <div className="empty">{app.bookingsError}</div> : null}
        {!app.bookingsLoading && !app.bookingsError && !rows.length ? (
          <div className="empty">
            <div>No {tab.label.toLowerCase()} bookings</div>
            {tab.id === 'upcoming' && completedCount ? (
              <button className="btn" style={{ marginTop: 12, width: 'auto' }} onClick={() => { setUserPicked(true); setSub('completed') }}>
                View completed bookings
              </button>
            ) : null}
          </div>
        ) : null}
        <div className="book-grid">
        {rows.map((b) => (
          <button key={b.id} className="booking-card" onClick={() => nav(`/booking/${b.id}`)}>
            <div className="booking-card-top">
              <span className="booking-ico"><CalendarDays size={18} /></span>
              <div className="booking-card-copy">
                <strong>{b.serviceName}</strong>
                {b.packageName ? <span>{b.packageName}</span> : null}
              </div>
              <span className="booking-status">{statusMeta(b.status).text}</span>
            </div>
            <div className="booking-card-meta">
              <span>#{b.bookingNumber}</span>
              {b.vendorName ? <span>Provided by {b.vendorName}</span> : null}
              <span>{formatWhen(b.scheduledDate, b.scheduledTimeSlot)}</span>
            </div>
            <div className="booking-card-foot">
              <strong>{money(b.totalAmount)}</strong>
              <span>{statusMeta(b.status).track ? 'Track' : 'View details'}</span>
            </div>
          </button>
        ))}
        </div>
      </div>
    </div>
  )
}

function ProfileCoins() {
  const nav = useNavigate()
  const [coins, setCoins] = useState(null)
  useEffect(() => {
    api.get('/customer/coins/wallet').then((res) => setCoins(res.data?.availableCoins ?? 0)).catch(() => setCoins(null))
  }, [])
  return (
    <button className="profile-row" onClick={() => nav('/wallet')}>
      <span className="profile-ico"><Wallet size={18} /></span>
      <span className="profile-row-copy">
        <strong>Coins wallet</strong>
        <em>{coins != null ? `${coins} coins` : 'View balance'}</em>
      </span>
      <ChevronRight size={18} />
    </button>
  )
}

function ProfileRow({ icon: Icon, label, hint, onClick }) {
  return (
    <button className="profile-row" onClick={onClick}>
      <span className="profile-ico"><Icon size={18} /></span>
      <span className="profile-row-copy">
        <strong>{label}</strong>
        {hint ? <em>{hint}</em> : null}
      </span>
      <ChevronRight size={18} />
    </button>
  )
}

function ProfileTab({ gated, setTab }) {
  const app = useApp()
  const nav = useNavigate()
  const [confirm, setConfirm] = useState(false)
  useEffect(() => {
    if (!app.user.isGuest) app.refreshBookings()
  }, [app.user.isGuest])
  if (app.user.isGuest) {
    return (
      <AuthScreen
        nextPath="/?tab=profile"
        onBack={() => setTab('home')}
        onSkip={() => setTab('home')}
      />
    )
  }
  return (
    <div className="screen page profile-page">
      <div className="profile-id">
        {app.user.profilePhotoUrl ? <img src={app.user.profilePhotoUrl} alt="" /> : <span className="profile-avatar"><User size={26} /></span>}
        <div>
          <div className="h2">{app.user.name}</div>
          {app.user.phone ? <div className="muted">{app.user.phone}</div> : null}
          {app.user.email ? <div className="muted">{app.user.email}</div> : null}
        </div>
      </div>

      <div className="profile-group">
        <div className="profile-group-title">Account</div>
        <ProfileCoins />
        <ProfileRow icon={MapPin} label="Saved addresses" hint="Home, work, and other places" onClick={() => gated('/addresses')} />
        <ProfileRow icon={CalendarDays} label="Booking history" hint="Past and completed services" onClick={() => setTab('bookings', { view: 'completed' })} />
        <ProfileRow icon={Bell} label="Notifications" hint="Booking and offer updates" onClick={() => gated('/notifications')} />
      </div>

      <div className="profile-group">
        <div className="profile-group-title">Recent bookings</div>
        {app.bookingsLoading ? <div className="profile-empty">Loading booking history…</div> : null}
        {app.bookingsError ? <div className="profile-empty" style={{ color: 'var(--error)' }}>{app.bookingsError}</div> : null}
        {!app.bookingsLoading && !app.bookingsError && !app.bookings.length ? <div className="profile-empty">No bookings yet</div> : null}
        {app.bookings.slice(0, 5).map((b) => (
          <button key={b.id} className="profile-row" onClick={() => nav(`/booking/${b.id}`)}>
            <span className="profile-ico"><CalendarDays size={18} /></span>
            <span className="profile-row-copy">
              <strong>{b.serviceName}</strong>
              <em>#{b.bookingNumber} · {statusMeta(b.status).text}</em>
            </span>
            <ChevronRight size={18} />
          </button>
        ))}
      </div>

      <div className="profile-group">
        <div className="profile-group-title">Support</div>
        <ProfileRow icon={Headset} label="Help & support" hint="Chat or call for a booking" onClick={() => nav('/support')} />
      </div>

      <button className="profile-signout" onClick={() => setConfirm(true)}>
        <LogOut size={18} />
        Sign out
      </button>
      {confirm ? (
        <div className="sheet-back" onClick={() => setConfirm(false)}>
          <div className="sheet" onClick={(e) => e.stopPropagation()}>
            <p>Are you sure you want to sign out of <span className="brand-word">Servfex</span>?</p>
            <button className="btn outline" onClick={() => setConfirm(false)}>Cancel</button>
            <button className="btn danger" style={{ marginTop: 8 }} onClick={() => { app.logout(); setConfirm(false) }}>Sign Out</button>
          </div>
        </div>
      ) : null}
    </div>
  )
}
