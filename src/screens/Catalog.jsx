import { useEffect, useMemo, useRef, useState } from 'react'
import { useNavigate, useParams, useSearchParams } from 'react-router-dom'
import { ArrowLeft, Mic, Search, X } from 'lucide-react'
import { OptionPrice, ServiceCard, SubPackageSheet, TopBar, useAddHandler } from '../components/ui.jsx'
import { MainScreen } from './Main.jsx'
import { api } from '../lib/api.js'
import { buildSubServiceGroups, detailHero, listingImage, parseService, rankMostBookedPackages } from '../lib/catalog.js'
import { money, withLoc } from '../lib/format.js'
import { useApp } from '../state/AppProvider.jsx'

function readRecentSearches() {
  try {
    const rows = JSON.parse(localStorage.getItem('servfex_recent_searches') || '[]')
    return Array.isArray(rows) ? rows.map((item) => String(item || '').trim()).filter(Boolean).slice(0, 8) : []
  } catch {
    return []
  }
}

export function SearchScreen() {
  const app = useApp()
  const nav = useNavigate()
  const [q, setQ] = useState('')
  const [results, setResults] = useState([])
  const [searching, setSearching] = useState(false)
  const [params] = useSearchParams()
  const [recent, setRecent] = useState(readRecentSearches)
  const [listening, setListening] = useState(false)

  function startVoice() {
    const Speech = window.SpeechRecognition || window.webkitSpeechRecognition
    if (!Speech) return
    const rec = new Speech()
    rec.lang = 'en-IN'
    rec.interimResults = false
    rec.onstart = () => setListening(true)
    rec.onend = () => setListening(false)
    rec.onerror = () => setListening(false)
    rec.onresult = (event) => {
      const said = event.results?.[0]?.[0]?.transcript || ''
      if (said.trim()) setQ(said.trim())
    }
    rec.start()
  }

  useEffect(() => {
    if (params.get('voice') === '1') startVoice()
  }, [])

  function saveRecent(next) {
    setRecent(next)
    localStorage.setItem('servfex_recent_searches', JSON.stringify(next))
  }

  function remember(term) {
    const value = String(term || '').trim()
    if (!value) return
    saveRecent([value, ...recent.filter((item) => item !== value)].slice(0, 8))
  }

  useEffect(() => {
    if (!q.trim()) {
      setResults([])
      setSearching(false)
      return undefined
    }
    setSearching(true)
    const t = setTimeout(async () => {
      try {
        const res = await api.get(withLoc(`/catalog/services?search=${encodeURIComponent(q.trim())}`, app.location))
        setResults((res.data?.services || []).map(parseService))
      } catch {
        setResults([])
      } finally {
        setSearching(false)
      }
    }, 220)
    return () => clearTimeout(t)
  }, [q, app.location])

  function openService(svc) {
    remember(svc.name)
    nav(`/service/${svc.id}`)
  }

  return (
    <div className="phone">
      <div className="screen no-nav search-screen">
        <div className="topbar search-topbar">
          <button className="search-back" onClick={() => nav(-1)} aria-label="Back">
            <ArrowLeft size={20} />
          </button>
          <label className="search-shell">
            <Search size={18} />
            <input
              autoFocus
              placeholder="Search services"
              value={q}
              onChange={(e) => setQ(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') remember(q)
              }}
            />
            <button type="button" className={`search-mic${listening ? ' on' : ''}`} onClick={startVoice} aria-label="Search by voice">
              <Mic size={18} />
            </button>
          </label>
          <button className="search-cancel" onClick={() => nav(-1)}>Cancel</button>
        </div>
        <div className="page search-page">
          {!q.trim() ? (
            <>
              {recent.length ? (
                <>
                  <div className="search-head">
                    <strong>Search history</strong>
                    <button className="search-clear" onClick={() => saveRecent([])}>Clear</button>
                  </div>
                  <div className="search-history">
                    {recent.map((item) => (
                      <div className="search-history-row" key={item}>
                        <button className="search-history-term" onClick={() => { remember(item); setQ(item) }}>{item}</button>
                        <button className="search-history-remove" aria-label={`Remove ${item}`} onClick={() => saveRecent(recent.filter((row) => row !== item))}>
                          <X size={16} />
                        </button>
                      </div>
                    ))}
                  </div>
                </>
              ) : null}
              <strong className="search-popular-title">Popular searches</strong>
              <div className="search-popular">
                {['AC Service', 'Cleaning', 'Plumbing', 'Electrical', 'Appliances', 'Painting'].map((item) => (
                  <button key={item} className="chip" onClick={() => { remember(item); setQ(item) }}>{item}</button>
                ))}
              </div>
            </>
          ) : (
            <>
              <div className="search-suggest-label">{searching ? 'Searching…' : `${results.length} service${results.length === 1 ? '' : 's'}`}</div>
              {!searching && !results.length ? <div className="empty">No matching services</div> : null}
              <div className="search-suggest-list">
                {results.map((svc) => {
                  const image = listingImage(svc)
                  return (
                    <button key={svc.id} className="search-suggest" onClick={() => openService(svc)}>
                      {image ? <img src={image} alt="" /> : <span className="search-suggest-ph" />}
                      <span>
                        <strong>{svc.name}</strong>
                        <small>{svc.startingPrice > 0 ? `Starts at ${money(svc.startingPrice)}` : 'View service'}</small>
                      </span>
                    </button>
                  )
                })}
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  )
}

export function CategoryScreen() {
  const { id } = useParams()
  const app = useApp()
  const nav = useNavigate()
  const cat = app.categories.find((c) => c.id === id)
  const [params] = useSearchParams()
  const [subId, setSubId] = useState(() => params.get('sub') || '')
  const add = useAddHandler()
  const [picker, setPicker] = useState(null)
  const tabsRef = useRef(null)
  const sub = cat?.subCategories?.find((s) => s.id === subId)

  const packages = useMemo(() => {
    if (!sub) return []
    const ids = new Set((sub.services || []).map((s) => s.id))
    return app.services.filter((svc) => svc.subCategoryId === sub.id || ids.has(svc.id))
  }, [app.services, sub])

  useEffect(() => {
    setSubId(params.get('sub') || '')
  }, [id, params])

  useEffect(() => {
    tabsRef.current?.querySelector('.chip.on')?.scrollIntoView({ inline: 'center', block: 'nearest' })
  }, [subId, cat?.id])

  if (!sub) {
    return (
      <div className="phone">
        <MainScreen />
        <div className="subsheet-back" onClick={() => nav('/')}>
          <div className="subsheet" onClick={(e) => e.stopPropagation()}>
            <button className="subsheet-close" onClick={() => nav('/')} aria-label="Close">
              <X size={18} />
            </button>
            <div className="subsheet-scroll">
            <h1>{cat?.name || 'Category'}</h1>
            <div className="subsheet-grid">
              {(cat?.subCategories || []).map((item) => {
                const svc = app.services.find((row) => row.subCategoryId === item.id || (item.services || []).some((tile) => tile.id === row.id))
                const duration = svc?.packages?.[0]?.duration || svc?.durationText || ''
                return (
                  <button
                    key={item.id}
                    className="subsheet-tile"
                    onClick={() => {
                      setSubId(item.id)
                      nav(`/category/${id}?sub=${encodeURIComponent(item.id)}`, { replace: true })
                    }}
                  >
                    <span className="subsheet-icon">
                      {item.iconUrl ? <img src={item.iconUrl} alt="" /> : <span className="ph" />}
                      {duration ? <em>{duration}</em> : null}
                    </span>
                    <strong>{item.name}</strong>
                  </button>
                )
              })}
            </div>
            </div>
          </div>
        </div>
      </div>
    )
  }

  const hero = sub.bannerImages?.[0] || sub.iconUrl || ''
  const rating = packages.find((svc) => svc.rating)?.rating || 4.8

  return (
    <div className="phone catalog-page">
      <div className="catalog-hero">
        {hero ? <img src={hero} alt="" /> : <div className="catalog-hero-empty" />}
        <button className="icon-btn catalog-back" onClick={() => { setSubId(''); nav(`/category/${id}`, { replace: true }) }} aria-label="Back">←</button>
      </div>
      <div className="catalog-body">
        <div className="catalog-kicker">{cat?.name}</div>
        <h1 className="catalog-title">{sub.name}</h1>
        <div className="stars">★ {Number(rating).toFixed(1)}</div>
        {cat.subCategories.length > 1 ? (
          <div className="sub-tabs" ref={tabsRef}>
            {cat.subCategories.map((item) => (
              <button key={item.id} className={`chip ${item.id === sub.id ? 'on' : ''}`} onClick={() => setSubId(item.id)}>{item.name}</button>
            ))}
          </div>
        ) : null}
        <div className="catalog-list">
        {packages.map((svc) => (svc.packages || []).map((pkg) => {
          const image = pkg.cardImage || svc.imageUrl
          const optionCount = pkg.subPackages?.length || 0
          const optionPrices = (pkg.subPackages || []).map((item) => item.price || 0).filter((n) => n > 0)
          const price = optionPrices.length ? Math.min(...optionPrices) : pkg.price
          const bullets = (pkg.highlights || []).filter(Boolean).slice(0, 2)
          return (
            <div className="catalog-row" key={pkg.id}>
              <div className="catalog-copy">
                {pkg.sectionTitle && pkg.sectionTitle !== pkg.title ? <div className="pkg-kicker">{pkg.sectionTitle}</div> : null}
                <div className="catalog-name">{pkg.title}</div>
                <div className="stars">★ {(svc.rating || 4.8).toFixed(1)}</div>
                <div className="catalog-price">
                  {optionCount ? <span className="muted">Starts at </span> : null}
                  <span className="price">{money(price || pkg.price)}</span>
                  {pkg.originalPrice && !optionCount ? <span className="strike">{money(pkg.originalPrice)}</span> : null}
                </div>
                {bullets.length ? (
                  <ul className="catalog-bullets">
                    {bullets.map((item) => <li key={item}>{item}</li>)}
                  </ul>
                ) : (
                  <div className="muted">{pkg.duration || svc.durationText}</div>
                )}
                <button className="linkish view-details" onClick={() => nav(`/service/${svc.id}?pkg=${pkg.id}`)}>View details</button>
              </div>
              <div className="catalog-media">
                {image ? <img src={image} alt="" /> : <div className="ph" />}
                <button className={`add-btn ${app.inCart(svc.id, pkg.id) ? 'on' : ''}`} onClick={() => {
                  if (pkg.subPackages?.length || pkg.addOns?.length) nav(`/service/${svc.id}?pkg=${pkg.id}`)
                  else add(svc, pkg, (s, p) => setPicker({ s, p }))
                }}>
                  {app.inCart(svc.id, pkg.id) ? 'Added' : 'Add'}
                </button>
                {optionCount ? <div className="catalog-options">{optionCount} option{optionCount === 1 ? '' : 's'}</div> : null}
              </div>
            </div>
          )
        }))}
        </div>
      </div>
      {app.cart.length ? (
        <button className="cart-bar" style={{ bottom: 16 }} onClick={() => nav('/?tab=cart')}>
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
      {picker ? <SubPackageSheet service={picker.s} pkg={picker.p} onClose={() => setPicker(null)} /> : null}
    </div>
  )
}

const DETAIL_SECTIONS = ['REQUIREMENTS', 'ADDONS', 'MEDIA', 'HIGHLIGHTS', 'PROCESS', 'INCLUDED', 'EQUIPMENT', 'NOTE', 'FAQ']

function orderedDetailSections(pkg) {
  const blockKeys = (pkg?.detailBlocks || []).map((block) => `BLOCK:${block.id}`)
  const saved = Array.isArray(pkg?.detailSectionOrder) ? pkg.detailSectionOrder : []
  const known = new Set([...DETAIL_SECTIONS, ...blockKeys])
  const picked = saved.filter((key) => known.has(key))
  return [
    ...picked,
    ...DETAIL_SECTIONS.filter((key) => !picked.includes(key)),
    ...blockKeys.filter((key) => !picked.includes(key)),
  ]
}

function packageIdFromQuery(packages, wanted) {
  if (!wanted) return packages?.[0]?.id || ''
  const top = (packages || []).find((item) => item.id === wanted)
  if (top) return top.id
  const parent = (packages || []).find((item) => (item.subPackages || []).some((sub) => sub.id === wanted))
  return parent?.id || packages?.[0]?.id || ''
}

export function ServiceScreen() {
  const { id } = useParams()
  const [params] = useSearchParams()
  const wantedPkg = params.get('pkg') || ''
  const app = useApp()
  const nav = useNavigate()
  const [svc, setSvc] = useState(() => app.services.find((s) => s.id === id) || null)
  const [pkgId, setPkgId] = useState(wantedPkg)
  const [optionId, setOptionId] = useState('')
  const [qty, setQty] = useState(1)
  const [addOnIds, setAddOnIds] = useState([])
  const [needOption, setNeedOption] = useState(false)
  const [slide, setSlide] = useState(0)

  useEffect(() => {
    api.get(withLoc(`/catalog/services/${id}`, app.location)).then((res) => {
      const parsed = parseService(res.data?.service || res.data)
      parsed.availableAtHub = res.data?.availableAtHub !== false
      parsed.availabilityMessage = res.data?.availabilityMessage
      setSvc(parsed)
      setPkgId(packageIdFromQuery(parsed.packages, wantedPkg))
    }).catch(() => {})
  }, [id, app.location, wantedPkg])

  const pkg = svc?.packages?.find((p) => p.id === pkgId)
    || svc?.packages?.find((p) => (p.subPackages || []).some((sub) => sub.id === pkgId))
    || svc?.packages?.[0]
  const options = pkg?.subPackages || []
  const chosen = options.find((item) => item.id === optionId) || (options.length ? null : pkg)
  const addOns = (chosen?.addOns?.length ? chosen.addOns : pkg?.addOns) || []
  const banners = (pkg?.bannerImages?.length ? pkg.bannerImages : [detailHero(pkg, svc)]).filter(Boolean)
  const addOnTotal = addOns.filter((item) => addOnIds.includes(item.id)).reduce((sum, item) => sum + Number(item.price || 0), 0)
  const total = chosen ? Number(chosen.price || 0) * qty + addOnTotal : Number(pkg?.price || svc?.startingPrice || 0)

  useEffect(() => {
    setOptionId('')
    setQty(1)
    setAddOnIds([])
    setNeedOption(false)
    setSlide(0)
  }, [pkg?.id])

  useEffect(() => {
    if (banners.length < 2) return undefined
    const timer = setInterval(() => setSlide((n) => (n + 1) % banners.length), 3500)
    return () => clearInterval(timer)
  }, [banners.length, pkg?.id])

  if (!svc) return <div className="phone empty">Loading…</div>

  const finish = () => {
    if (svc.availableAtHub === false) return
    if (options.length && !chosen) {
      setNeedOption(true)
      return
    }
    const selected = chosen || pkg
    if (!selected) return
    app.addToCart(svc, selected, qty, addOns.filter((item) => addOnIds.includes(item.id)))
    nav('/?tab=cart')
  }

  return (
    <div className="phone layout-page">
      <div className="layout-hero">
        {banners.length ? (
          <div className="layout-slides" style={{ transform: `translateX(-${slide * 100}%)` }}>
            {banners.map((src) => <img key={src} src={src} alt="" />)}
          </div>
        ) : <div className="layout-hero-empty" />}
        <button className="icon-btn layout-close" onClick={() => nav(-1)}>←</button>
        {banners.length > 1 ? (
          <div className="layout-dots">
            {banners.map((src, index) => (
              <button key={src} type="button" className={index === slide ? 'on' : ''} onClick={() => setSlide(index)} aria-label={`Image ${index + 1}`} />
            ))}
          </div>
        ) : null}
      </div>
      <div className="layout-body">
        <div className="layout-title">{pkg?.title || svc.name}</div>
        <div className="muted">
          {options.length ? 'Starts at ' : ''}{money(options.length ? Math.min(...options.map((item) => item.price || 0)) : (pkg?.price || svc.startingPrice))}
          {pkg?.duration ? ` • ${pkg.duration}` : ''}
        </div>
        {svc.availableAtHub === false ? <div className="oor">Currently not available</div> : null}

        {orderedDetailSections(pkg).map((key) => {
          if (key === 'REQUIREMENTS' && options.length) {
            return (
              <section key={key} className="layout-step">
                <div className="layout-step-head"><span>1</span><strong>Select requirements</strong></div>
                <div className="layout-cards">
                  {options.map((item) => {
                    const on = item.id === optionId
                    return (
                      <div key={item.id} className={`layout-card ${on ? 'on' : ''}`}>
                        <strong>{item.title}</strong>
                        <OptionPrice price={item.price} originalPrice={item.originalPrice} unitLabel={item.pricePerUnitLabel} />
                        {on && item.allowQuantity ? (
                          <div className="qty-step">
                            <button
                              type="button"
                              aria-label={`Decrease ${item.title}`}
                              onClick={() => {
                                if (qty <= 1) {
                                  setOptionId('')
                                  setQty(1)
                                  setAddOnIds([])
                                  return
                                }
                                setQty((n) => n - 1)
                              }}
                            >−</button>
                            <span>{qty}</span>
                            <button type="button" aria-label={`Increase ${item.title}`} disabled={qty >= 9} onClick={() => setQty((n) => Math.min(9, n + 1))}>+</button>
                          </div>
                        ) : (
                          <button type="button" className={`layout-add ${on ? 'on' : ''}`} onClick={() => { setOptionId(item.id); setQty(1); setAddOnIds([]); setNeedOption(false) }}>
                            {on ? 'Added' : 'Add'}
                          </button>
                        )}
                      </div>
                    )
                  })}
                </div>
                {chosen && qty > 1 ? <p className="muted" style={{ marginTop: 8 }}>{qty} × {money(chosen.price)} = {money(chosen.price * qty)}</p> : null}
                {needOption ? <p className="layout-need">Select one requirement to continue.</p> : null}
              </section>
            )
          }
          if (key === 'REQUIREMENTS' && pkg?.allowQuantity) {
            return (
              <section key={key} className="layout-step">
                <div className="layout-step-head"><span>1</span><strong>Select count</strong></div>
                <div className="qty-step">
                  <button type="button" onClick={() => setQty((n) => Math.max(1, n - 1))}>−</button>
                  <span>{qty}</span>
                  <button type="button" onClick={() => setQty((n) => Math.min(9, n + 1))}>+</button>
                </div>
                <div className="muted">{money(pkg.price)} for 1 · {qty} × {money(pkg.price)} = {money(pkg.price * qty)}</div>
              </section>
            )
          }
          if (key === 'ADDONS' && addOns.length && (!options.length || chosen)) {
            return (
              <section key={key} className="layout-step">
                <div className="layout-step-head"><span>2</span><strong>Select add-ons</strong><em>Optional</em></div>
                <div className="layout-cards">
                  {addOns.map((item) => {
                    const on = addOnIds.includes(item.id)
                    return (
                      <div key={item.id} className={`layout-card ${on ? 'on' : ''}`}>
                        <strong>{item.name}</strong>
                        <div className="price">+ {money(item.price)}</div>
                        {item.durationMinutes ? <div className="muted">+ {item.durationMinutes} mins</div> : null}
                        <button type="button" className={`layout-add ${on ? 'on' : ''}`} onClick={() => setAddOnIds((prev) => on ? prev.filter((id) => id !== item.id) : [...prev, item.id])}>
                          {on ? 'Added' : 'Add'}
                        </button>
                      </div>
                    )
                  })}
                </div>
              </section>
            )
          }
          if (key === 'MEDIA' && pkg?.offersBanner) return <img key={key} className="offers-banner layout-section" src={pkg.offersBanner} alt="" />
          if (key === 'HIGHLIGHTS' && pkg?.highlights?.length) return <Section key={key} title={pkg.highlightsTitle} items={pkg.highlights} />
          if (key === 'PROCESS' && pkg?.processSteps?.length) {
            return (
              <div key={key} className="layout-section">
                <div className="h2">{pkg.processTitle}</div>
                {pkg.processSteps.map((step) => (
                  <div key={step.stepNumber} className="why-row">
                    <div className="why-ico" style={{ background: '#0a0a0a', color: '#fff' }}>{step.stepNumber}</div>
                    <div style={{ flex: 1 }}>
                      <strong>{step.title}</strong>
                      <div className="muted">{step.description}</div>
                      {step.imageUrl ? <img className="step-img" src={step.imageUrl} alt="" /> : null}
                    </div>
                  </div>
                ))}
              </div>
            )
          }
          if (key === 'INCLUDED' && (pkg?.includedItems?.length || pkg?.included?.length)) {
            return <MediaSection key={key} title={pkg.includedTitle} items={pkg.includedItems?.length ? pkg.includedItems : pkg.included.map((label) => ({ label, imageUrl: '' }))} />
          }
          if (key === 'EQUIPMENT' && pkg?.requirements?.length) {
            return <MediaSection key={key} title={pkg.requirementsTitle} items={pkg.requirements.map((item) => ({ label: item.label, imageUrl: item.iconUrl }))} />
          }
          if (key === 'NOTE' && pkg?.pleaseNote?.length) return <Section key={key} title={pkg.pleaseNoteTitle} items={pkg.pleaseNote} />
          if (String(key).startsWith('BLOCK:')) {
            const block = (pkg?.detailBlocks || []).find((item) => `BLOCK:${item.id}` === key)
            if (!block) return null
            if (block.kind === 'COLLAGE') {
              return (
                <div key={key} className="custom-block collage-block">
                  {block.title ? <div className="h2">{block.title}</div> : null}
                  <div className={`collage-grid cols-${String(block.layout || '3x2').split('x')[0] || 3}`}>
                    {block.items.map((cell, index) => (
                      <div key={`${cell.label}-${index}`} className={`collage-cell ${cell.label ? 'has-label' : ''}`}>
                        {cell.label ? <strong>{cell.label}</strong> : null}
                        {cell.imageUrl ? <img src={cell.imageUrl} alt="" /> : <span className="collage-empty" />}
                      </div>
                    ))}
                  </div>
                  {block.text ? <p className="collage-note">{block.text}</p> : null}
                </div>
              )
            }
            if (block.kind === 'COVERED' || block.kind === 'EXCLUDED') {
              return (
                <div key={key} className="custom-block mark-block">
                  {block.title ? <div className="h2">{block.title}</div> : null}
                  {block.rows.map((row, index) => (
                    <div key={`${row}-${index}`} className="mark-row">
                      <span className={block.kind === 'COVERED' ? 'mark-yes' : 'mark-no'}>{block.kind === 'COVERED' ? '✓' : '✕'}</span>
                      <span>{row}</span>
                    </div>
                  ))}
                </div>
              )
            }
            return (
              <div key={key} className="custom-block">
                {block.title ? <div className="h2">{block.title}</div> : null}
                {block.text ? <p className="muted custom-block-text">{block.text}</p> : null}
                {block.imageUrl ? <img className="custom-block-img" src={block.imageUrl} alt="" /> : null}
              </div>
            )
          }
          if (key === 'FAQ' && pkg?.faqs?.length) {
            return (
              <div key={key} className="layout-section">
                <div className="h2">{pkg.faqsTitle}</div>
                {pkg.faqs.map((faq) => (
                  <details key={faq.question} className="card"><summary>{faq.question}</summary><p className="muted">{faq.answer}</p></details>
                ))}
              </div>
            )
          }
          return null
        })}
      </div>
      <div className="sticky-bar layout-done">
        <div style={{ flex: 1 }}>
          <strong>{money(total)}</strong>
          {chosen?.originalPrice ? <span className="strike">{money(chosen.originalPrice * qty)}</span> : null}
        </div>
        {svc.availableAtHub === false ? <span style={{ color: 'var(--error)' }}>Currently not available</span> : (
          <button className="btn" onClick={finish}>Done</button>
        )}
      </div>
    </div>
  )
}

function Section({ title, items }) {
  return (
    <div className="layout-section">
      <div className="h2">{title}</div>
      {items.map((item) => <div key={item} className="muted" style={{ marginTop: 6 }}>✓ {item}</div>)}
    </div>
  )
}

function MediaSection({ title, items }) {
  return (
    <div className="layout-section">
      <div className="h2">{title}</div>
      {items.map((item, index) => (
        <div key={`${item.label}-${index}`} className="media-row">
          {item.imageUrl ? <img src={item.imageUrl} alt="" /> : <span className="media-check">✓</span>}
          {item.label ? <div className="muted">{item.label}</div> : null}
        </div>
      ))}
    </div>
  )
}

export function SectionScreen() {
  const { id } = useParams()
  const app = useApp()
  const nav = useNavigate()
  const section = (app.layout?.serviceSections || []).find((s) => s.id === id)
  const ids = section?.serviceIds || []
  const list = ids.length ? app.services.filter((s) => ids.includes(s.id)) : app.services
  const add = useAddHandler()
  const [picker, setPicker] = useState(null)
  const booked = id === 'auto-most-booked'
    ? rankMostBookedPackages(app.services, app.layout?.mostBooked, buildSubServiceGroups(app.categories, app.services))
    : null
  return (
    <div className="phone">
      <TopBar title={booked ? (booked.fromBookings ? 'Most booked services' : 'Recommended services') : (section?.title || 'Services')} onBack={() => nav(-1)} />
      <div className="page">
        {section?.subtitle ? <p className="muted">{section.subtitle}</p> : null}
        {booked ? (
          <div className="group-card">
            {booked.items.map((item) => (
              <div className="svc-row" key={item.key}>
                <button className="svc-row-main" onClick={() => nav(`/service/${item.service.id}?pkg=${item.pkg.id}`)}>
                  {item.imageUrl ? <img src={item.imageUrl} alt="" /> : <div className="ph" />}
                  <span>
                    <strong>{item.title}</strong>
                    <span className="price">{money(item.price)}</span>
                  </span>
                </button>
                <button className={`mini-add ${app.inCart(item.service.id, item.pkg.id) ? 'on' : ''}`} onClick={() => add(item.service, item.pkg, (s, p) => setPicker({ s, p }))}>
                  {app.inCart(item.service.id, item.pkg.id) ? 'Added' : 'Add'}
                </button>
              </div>
            ))}
          </div>
        ) : (
          <>
            {!list.length ? <div className="empty">Nothing here yet</div> : null}
            <div className="svc-grid">
            {list.map((svc) => (
              <ServiceCard key={svc.id} service={svc} inCart={app.inCart(svc.id)} outOfArea={app.outOfServiceArea} onOpen={() => nav(`/service/${svc.id}`)} onAdd={() => add(svc, null, (s, p) => setPicker({ s, p }))} />
            ))}
            </div>
          </>
        )}
      </div>
      {picker ? <SubPackageSheet service={picker.s} pkg={picker.p} onClose={() => setPicker(null)} /> : null}
    </div>
  )
}
