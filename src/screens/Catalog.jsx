import { useEffect, useMemo, useState } from 'react'
import { useNavigate, useParams, useSearchParams } from 'react-router-dom'
import { ServiceCard, SubPackageSheet, TopBar, useAddHandler } from '../components/ui.jsx'
import { api } from '../lib/api.js'
import { detailHero, parseService } from '../lib/catalog.js'
import { money, withLoc } from '../lib/format.js'
import { useApp } from '../state/AppProvider.jsx'

export function SearchScreen() {
  const app = useApp()
  const nav = useNavigate()
  const [q, setQ] = useState('')
  const [results, setResults] = useState([])
  const recent = JSON.parse(localStorage.getItem('servfex_recent_searches') || '["Sofa Cleaning","Bathroom","AC Service"]')
  const add = useAddHandler()
  const [picker, setPicker] = useState(null)

  useEffect(() => {
    if (!q.trim()) {
      setResults([])
      return undefined
    }
    const t = setTimeout(async () => {
      try {
        const res = await api.get(withLoc(`/catalog/services?search=${encodeURIComponent(q.trim())}`, app.location))
        setResults((res.data?.services || []).map(parseService))
        const next = [q.trim(), ...recent.filter((x) => x !== q.trim())].slice(0, 8)
        localStorage.setItem('servfex_recent_searches', JSON.stringify(next))
      } catch {
        setResults([])
      }
    }, 250)
    return () => clearTimeout(t)
  }, [q, app.location])

  return (
    <div className="phone">
      <div className="screen no-nav">
        <div className="topbar">
          <button className="icon-btn" onClick={() => nav(-1)}>←</button>
          <input className="field" autoFocus placeholder="Search sofa cleaning, plumbing, AC repair…" value={q} onChange={(e) => setQ(e.target.value)} />
        </div>
        <div className="page">
          {!q.trim() ? (
            <>
              <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                <strong>Recent Searches</strong>
                <button className="linkish" onClick={() => localStorage.setItem('servfex_recent_searches', '[]')}>Clear All</button>
              </div>
              {recent.map((item) => <button key={item} className="row-btn" onClick={() => setQ(item)}>{item}</button>)}
              <strong style={{ display: 'block', marginTop: 16 }}>Popular Searches</strong>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, marginTop: 8 }}>
                {['AC Service', 'Cleaning', 'Plumbing', 'Electrical', 'Appliances', 'Painting'].map((item) => (
                  <button key={item} className="chip" onClick={() => setQ(item)}>{item}</button>
                ))}
              </div>
            </>
          ) : (
            <>
              <div className="muted">{results.length} results for "{q}"</div>
              {!results.length ? <div className="empty">No matching services</div> : null}
              <div className="svc-grid">
              {results.map((svc) => (
                <ServiceCard
                  key={svc.id}
                  service={svc}
                  inCart={app.inCart(svc.id)}
                  outOfArea={app.outOfServiceArea}
                  onOpen={() => nav(`/service/${svc.id}`)}
                  onAdd={() => add(svc, null, (s, p) => setPicker({ s, p }))}
                />
              ))}
              </div>
            </>
          )}
        </div>
      </div>
      {picker ? <SubPackageSheet service={picker.s} pkg={picker.p} onClose={() => setPicker(null)} /> : null}
    </div>
  )
}

export function CategoryScreen() {
  const { id } = useParams()
  const app = useApp()
  const nav = useNavigate()
  const cat = app.categories.find((c) => c.id === id)
  const [subId, setSubId] = useState('')
  const add = useAddHandler()
  const [picker, setPicker] = useState(null)
  const sub = cat?.subCategories?.find((s) => s.id === subId)

  const packages = useMemo(() => {
    if (!sub) return []
    const ids = new Set((sub.services || []).map((s) => s.id))
    return app.services.filter((svc) => svc.subCategoryId === sub.id || ids.has(svc.id))
  }, [app.services, sub])

  if (!sub) {
    return (
      <div className="phone">
        <TopBar title={cat?.name || 'Category'} onBack={() => nav(-1)} />
        <div className="page subgrid">
          {(cat?.subCategories || []).map((item) => (
            <button key={item.id} className="subcard" onClick={() => setSubId(item.id)}>
              {item.iconUrl ? <img src={item.iconUrl} alt="" /> : <div className="ph" />}
              <div>
                <strong>{item.name}</strong>
                <div className="muted">{item.services?.[0]?.startingPrice ? `From ${money(item.services[0].startingPrice)}` : `${item.services?.length || 0} services`}</div>
              </div>
            </button>
          ))}
        </div>
      </div>
    )
  }

  return (
    <div className="phone">
      <TopBar title={sub.name} onBack={() => setSubId('')} />
      <div className="page">
        <div className="muted">{cat?.name}</div>
        {cat.subCategories.length > 1 ? (
          <div style={{ display: 'flex', gap: 8, overflow: 'auto', margin: '10px 0' }}>
            {cat.subCategories.map((item) => (
              <button key={item.id} className={`chip ${item.id === sub.id ? 'on' : ''}`} onClick={() => setSubId(item.id)}>{item.name}</button>
            ))}
          </div>
        ) : null}
        <div className="pkg-grid">
        {packages.map((svc) => (svc.packages || []).map((pkg) => (
          <div className="pkg" key={pkg.id}>
            <div style={{ flex: 1 }}>
              {pkg.sectionTitle ? <div className="muted" style={{ fontSize: 11, fontWeight: 800 }}>{pkg.sectionTitle}</div> : null}
              {pkg.badgeText ? <span className="chip">{pkg.badgeText}</span> : null}
              <div className="title">{pkg.title}</div>
              <div className="stars">★ {(svc.rating || 4.8).toFixed(1)}</div>
              {pkg.subPackages?.length ? <div className="muted">Starts at</div> : null}
              <div>
                <span className="price">{money(pkg.subPackages?.[0]?.price || pkg.price)}</span>
                {pkg.originalPrice ? <span className="strike">{money(pkg.originalPrice)}</span> : null}
              </div>
              <div className="muted">⏱ {pkg.duration || svc.durationText}</div>
              <button className="linkish" onClick={() => nav(`/service/${svc.id}?pkg=${pkg.id}`)}>View details →</button>
            </div>
            <div style={{ width: 108 }}>
              {(pkg.cardImage || svc.imageUrl) ? <img src={pkg.cardImage || svc.imageUrl} alt="" style={{ width: 108, height: 84, objectFit: 'cover', borderRadius: 12 }} /> : <div className="ph" style={{ width: 108, height: 84, background: '#eee', borderRadius: 12 }} />}
              <button className={`add-btn ${app.inCart(svc.id, pkg.id) ? 'on' : ''}`} style={{ position: 'static', transform: 'none', marginTop: 8 }} onClick={() => add(svc, pkg, (s, p) => setPicker({ s, p }))}>
                {app.inCart(svc.id, pkg.id) ? 'Added' : 'Add'}
              </button>
            </div>
          </div>
        )))}
        </div>
      </div>
      {app.cart.length ? (
        <button className="cart-bar" style={{ bottom: 16 }} onClick={() => nav('/?tab=cart')}>
          <span>{app.cart.length} service(s) added</span>
          <strong>{money(app.cartTotal)} · View Cart</strong>
        </button>
      ) : null}
      {picker ? <SubPackageSheet service={picker.s} pkg={picker.p} onClose={() => setPicker(null)} /> : null}
    </div>
  )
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
  const add = useAddHandler()
  const [picker, setPicker] = useState(null)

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
  if (!svc) return <div className="phone empty">Loading…</div>
  const hero = detailHero(pkg, svc)

  return (
    <div className="phone">
      <div className="hero-detail" style={{ backgroundImage: hero ? `url(${hero})` : undefined }}>
        <button className="icon-btn" style={{ position: 'absolute', top: 12, left: 12, background: '#fff' }} onClick={() => nav(-1)}>←</button>
        <div className="scrim">
          {pkg?.badgeText ? <span className="tag">{pkg.badgeText}</span> : null}
          <div className="h1">{pkg?.title || svc.name}</div>
          <div>{svc.description}</div>
        </div>
      </div>
      <div className="detail-layout">
      <div>
        {svc.availableAtHub === false ? <div className="oor">Currently not available</div> : null}
        {(svc.packages || []).length > 1 ? (
          <>
            <div className="h2">Available Packages</div>
            {svc.packages.map((item) => (
              <button key={item.id} className="card" style={{ width: '100%', textAlign: 'left', background: item.id === pkg?.id ? 'var(--purple-soft)' : '#fff' }} onClick={() => setPkgId(item.id)}>
                <strong>{item.title}</strong>
                <div>{money(item.price)} {item.originalPrice ? <span className="strike">{money(item.originalPrice)}</span> : null}</div>
              </button>
            ))}
          </>
        ) : null}
        {pkg?.offersBanner ? <img className="offers-banner" src={pkg.offersBanner} alt="" /> : null}
        {pkg?.highlights?.length ? <Section title={pkg.highlightsTitle} items={pkg.highlights} /> : null}
        {pkg?.processSteps?.length ? (
          <div style={{ marginTop: 16 }}>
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
        ) : null}
        {pkg?.included?.length ? <Section title={pkg.includedTitle} items={pkg.included} /> : null}
        {pkg?.pleaseNote?.length ? <Section title={pkg.pleaseNoteTitle} items={pkg.pleaseNote} /> : null}
        {pkg?.faqs?.length ? (
          <div style={{ marginTop: 16 }}>
            <div className="h2">{pkg.faqsTitle}</div>
            {pkg.faqs.map((faq) => (
              <details key={faq.question} className="card"><summary>{faq.question}</summary><p className="muted">{faq.answer}</p></details>
            ))}
          </div>
        ) : null}
      </div>
      <div className="sticky-bar">
        <div style={{ flex: 1 }}>
          <strong>{money(pkg?.price || svc.startingPrice)}</strong>
          {pkg?.originalPrice ? <span className="strike">{money(pkg.originalPrice)}</span> : null}
        </div>
        {svc.availableAtHub === false ? <span style={{ color: 'var(--error)' }}>Currently not available</span> : (
          <button className="btn" onClick={() => add(svc, pkg, (s, p) => setPicker({ s, p }))}>
            {app.inCart(svc.id, pkg?.id) ? 'Added' : 'Add'}
          </button>
        )}
        {app.cart.length ? <button className="btn" onClick={() => nav('/?tab=cart')}>View Cart ({app.cart.length})</button> : null}
      </div>
      </div>
      {picker ? <SubPackageSheet service={picker.s} pkg={picker.p} onClose={() => setPicker(null)} /> : null}
    </div>
  )
}

function Section({ title, items }) {
  return (
    <div style={{ marginTop: 16 }}>
      <div className="h2">{title}</div>
      {items.map((item) => <div key={item} className="muted" style={{ marginTop: 6 }}>✓ {item}</div>)}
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
  return (
    <div className="phone">
      <TopBar title={section?.title || 'Services'} onBack={() => nav(-1)} />
      <div className="page">
        {section?.subtitle ? <p className="muted">{section.subtitle}</p> : null}
        {!list.length ? <div className="empty">Nothing here yet</div> : null}
        <div className="svc-grid">
        {list.map((svc) => (
          <ServiceCard key={svc.id} service={svc} inCart={app.inCart(svc.id)} outOfArea={app.outOfServiceArea} onOpen={() => nav(`/service/${svc.id}`)} onAdd={() => add(svc, null, (s, p) => setPicker({ s, p }))} />
        ))}
        </div>
      </div>
      {picker ? <SubPackageSheet service={picker.s} pkg={picker.p} onClose={() => setPicker(null)} /> : null}
    </div>
  )
}
