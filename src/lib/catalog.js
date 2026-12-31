import { httpUrl, parseMoney } from './format.js'

function asList(value) {
  return Array.isArray(value) ? value : []
}

function strList(value) {
  return asList(value).map((item) => String(item || '').trim()).filter(Boolean)
}

export function parsePackage(obj, serviceId, nested = false) {
  const title = String(obj?.name || obj?.title || '').trim()
  const price = parseMoney(obj, 'discountedPrice', 'price')
  const original = parseMoney(obj, 'originalPrice')
  const duration = String(obj?.duration || '').trim()
  const durationMinutes = Number(obj?.durationMinutes || 0)
  return {
    id: obj?.id || '',
    serviceId,
    title,
    description: String(obj?.shortDescription || obj?.description || '').trim(),
    price,
    originalPrice: original > price ? original : null,
    duration,
    durationMinutes,
    isPopular: Boolean(obj?.isPopular),
    allowQuantity: Boolean(obj?.allowQuantity),
    savingsLabel: String(obj?.savingsLabel || '').trim(),
    pricePerUnitLabel: String(obj?.pricePerUnitLabel || '').trim(),
    cardImage: httpUrl(obj?.cardImage),
    bannerImages: strList(obj?.detailBannerImages).filter((u) => u.startsWith('http')),
    offersBanner: httpUrl(obj?.offersBanner),
    badgeText: String(obj?.badgeText || '').trim(),
    sectionTitle: String(obj?.sectionTitle || '').trim(),
    highlightsTitle: String(obj?.highlightsTitle || 'Highlights').trim() || 'Highlights',
    highlights: strList(obj?.highlights),
    includedTitle: String(obj?.whatsIncludedTitle || "What's Included"),
    included: strList(obj?.whatsIncluded || obj?.features),
    includedItems: asList(obj?.includedItems).length
      ? asList(obj?.includedItems).map((item) => ({
          label: String(item?.label || item || '').trim(),
          imageUrl: httpUrl(item?.imageUrl || item?.iconUrl),
        })).filter((item) => item.label || item.imageUrl)
      : strList(obj?.whatsIncluded || obj?.features).map((label) => ({ label, imageUrl: '' })),
    processTitle: String(obj?.processTitle || 'Our Process'),
    processSteps: asList(obj?.processSteps).map((step, i) => ({
      stepNumber: Number(step?.stepNumber || i + 1),
      title: String(step?.title || ''),
      description: String(step?.description || ''),
      imageUrl: httpUrl(step?.imageUrl),
    })),
    requirementsTitle: String(obj?.requirementsTitle || 'What We Need From You'),
    requirements: asList(obj?.requirements).map((req) => ({
      label: String(req?.label || req || ''),
      iconUrl: httpUrl(req?.iconUrl || req?.imageUrl),
    })).filter((req) => req.label || req.iconUrl),
    pleaseNoteTitle: String(obj?.pleaseNoteTitle || 'Please Note'),
    pleaseNote: strList(obj?.pleaseNote),
    faqsTitle: String(obj?.faqsTitle || 'Frequently Asked Questions'),
    faqs: asList(obj?.faqs).map((faq) => ({
      question: String(faq?.question || faq?.[0] || ''),
      answer: String(faq?.answer || faq?.[1] || ''),
    })),
    reviews: asList(obj?.reviews),
    subPackages: nested ? [] : asList(obj?.subPackages).map((sub) => parsePackage(sub, serviceId, true)),
    detailSectionOrder: strList(obj?.detailSectionOrder),
    detailBlocks: asList(obj?.detailBlocks).map((block) => {
      const kind = String(block?.kind || 'TEXT').toUpperCase()
      const layoutMatch = String(block?.layout || '').match(/^([1-4])x([1-3])$/)
      const layout = layoutMatch ? `${layoutMatch[1]}x${layoutMatch[2]}` : '3x2'
      return {
        id: String(block?.id || '').trim(),
        kind: kind === 'COLLAGE' || kind === 'COVERED' || kind === 'EXCLUDED' ? kind : 'TEXT',
        title: String(block?.title || '').trim(),
        text: String(block?.text || block?.description || '').trim(),
        imageUrl: httpUrl(block?.imageUrl),
        layout,
        items: asList(block?.items).map((cell) => ({
          label: String(cell?.label || '').trim(),
          imageUrl: httpUrl(cell?.imageUrl),
        })).filter((cell) => cell.label || cell.imageUrl),
        rows: asList(block?.rows).map((row) => String(row?.text || row || '').trim()).filter(Boolean),
      }
    }).filter((block) => {
      if (!block.id) return false
      if (block.kind === 'COLLAGE') return Boolean(block.title || block.text || block.items.length)
      if (block.kind === 'COVERED' || block.kind === 'EXCLUDED') return Boolean(block.title || block.rows.length)
      return Boolean(block.title || block.text || block.imageUrl)
    }),
    addOns: asList(obj?.addOns).map((addOn) => ({
      id: addOn?.id || '',
      name: String(addOn?.name || '').trim(),
      price: parseMoney(addOn, 'discountedPrice', 'price'),
      originalPrice: parseMoney(addOn, 'originalPrice'),
      durationMinutes: Number(addOn?.durationMinutes || 0),
      optionPackageIds: asList(addOn?.optionPackageIds).map((id) => String(id)),
    })).filter((addOn) => addOn.id && addOn.name),
  }
}

export function parseService(obj) {
  const id = obj?.id || ''
  const packages = asList(obj?.packages).map((pkg) => parsePackage(pkg, id, false))
  let startingPrice = parseMoney(obj, 'startingPrice', 'basePrice')
  if (startingPrice <= 0) {
    startingPrice = packages.map((p) => p.price).filter((n) => n > 0).sort((a, b) => a - b)[0] || 0
  }
  const imageUrl = httpUrl(
    asList(obj?.bannerImages)[0],
    obj?.iconUrl,
    obj?.imageUrl,
    firstPackageImage(packages),
  )
  const service = {
    id,
    categoryId: obj?.categoryId || obj?.category?.id || '',
    subCategoryId: obj?.subCategoryId || obj?.subCategory?.id || '',
    name: obj?.name || 'Service',
    description: obj?.description || '',
    startingPrice,
    durationText: obj?.durationText || '',
    rating: Number(obj?.rating || 0),
    reviewCount: Number(obj?.reviewCount || 0),
    iconName: obj?.iconName || String(obj?.name || '').toLowerCase(),
    imageUrl,
    isPopular: Boolean(obj?.isPopular),
    packages,
    availableAtHub: obj?.availableAtHub !== false,
    availabilityMessage: obj?.availabilityMessage || null,
  }
  return service
}

export function listingTitle(service) {
  return service?.packages?.[0]?.title || service?.name || 'Service'
}

function firstPackageImage(packages) {
  for (const pkg of asList(packages)) {
    const hit = httpUrl(pkg?.cardImage, pkg?.bannerImages?.[0], pkg?.offersBanner)
    if (hit) return hit
    for (const sub of asList(pkg?.subPackages)) {
      const subHit = httpUrl(sub?.cardImage, sub?.bannerImages?.[0], sub?.offersBanner)
      if (subHit) return subHit
    }
  }
  return ''
}

export function listingImage(service) {
  const fromPkg = service?.packages?.[0]?.cardImage
  return httpUrl(fromPkg, service?.imageUrl, firstPackageImage(service?.packages))
}

export function detailHero(pkg, service) {
  const sub = pkg?.subPackages?.[0]
  return httpUrl(
    pkg?.bannerImages?.[0],
    pkg?.cardImage,
    sub?.bannerImages?.[0],
    sub?.cardImage,
    service?.imageUrl,
    firstPackageImage(service?.packages),
  )
}

export function listingPrice(service) {
  const pkgPrice = service?.packages?.[0]?.price
  return pkgPrice > 0 ? pkgPrice : Number(service?.startingPrice || 0)
}

export function listingOriginal(service) {
  const original = service?.packages?.[0]?.originalPrice
  const price = listingPrice(service)
  return original && original > price ? original : null
}

export function bookablePackages(service) {
  return asList(service?.packages).flatMap((pkg) => (pkg.subPackages?.length ? pkg.subPackages : [pkg]))
}

export function parseCategory(obj) {
  const id = obj?.id || ''
  const name = obj?.name || 'Category'
  const subCategories = asList(obj?.subCategories)
    .map((sub) => {
      const subId = sub?.id || ''
      const subName = String(sub?.name || '').trim()
      if (!subId || !subName) return null
      const tiles = asList(sub?.services)
        .map((svc) => {
          const sid = svc?.id || ''
          const sname = String(svc?.name || '').trim()
          if (!sid || !sname) return null
          return {
            id: sid,
            name: sname,
            imageUrl: httpUrl(svc?.iconUrl, svc?.imageUrl, asList(svc?.bannerImages)[0]),
            startingPrice: parseMoney(svc, 'startingPrice'),
          }
        })
        .filter(Boolean)
      return {
        id: subId,
        categoryId: id,
        name: subName,
        iconUrl: httpUrl(sub?.iconUrl, asList(sub?.bannerImages)[0], tiles[0]?.imageUrl),
        bannerImages: strList(sub?.bannerImages).filter((url) => url.startsWith('http')),
        services: tiles,
      }
    })
    .filter(Boolean)
  return {
    id,
    name,
    iconName: obj?.iconName || name.toLowerCase(),
    imageUrl: httpUrl(obj?.iconUrl, obj?.imageUrl, obj?.icon),
    serviceCount: Number(obj?._count?.services || obj?.serviceCount || 0),
    subCategories,
  }
}

export function parseCoverage(data, fallbackContact = null) {
  const coverage = data?.coverage || data || {}
  const contact = data?.contact || data?.nearestHubContact || coverage?.nearestHubContact || fallbackContact
  return {
    inServiceArea: Boolean(coverage?.inServiceArea),
    message: coverage?.message || null,
    matchedHubId: coverage?.matchedHubId || null,
    matchedHubName: coverage?.matchedHubName || null,
    nearestHubContact: contact
      ? {
          hubId: contact.hubId || '',
          hubName: contact.hubName || '',
          managerName: contact.managerName || '',
          phone: contact.phone || '',
          hubPhone: contact.hubPhone || '',
          distanceKm: contact.distanceKm ?? null,
        }
      : null,
    resolved: true,
  }
}

export function parseHomeLayout(root) {
  const data = root?.data || root || {}
  return {
    slides: asList(data.slides).map((slide) => ({
      id: slide.id || '',
      tag: slide.tag || '',
      headline: slide.headline || '',
      subtext: slide.subtext || '',
      accentColor: slide.accentColor || slide.accentColorHex || '#FFD166',
      bgColor: slide.bgColor || slide.bgColorHex || '#1A1A2E',
      isActive: slide.isActive !== false,
      targetCategoryId: slide.targetCategoryId || null,
      targetServiceId: slide.targetServiceId || null,
      imageUrl: httpUrl(slide.imageUrl),
    })),
    sections: asList(data.sections),
    searchHints: asList(data.searchHints).length
      ? data.searchHints
      : ['Sofa Cleaning', 'AC Repair', 'Plumbing', 'Bathroom Cleaning', 'Car Detailing', 'Pest Control', 'Electrical Work', 'Home Shifting'],
    serviceSections: asList(data.serviceSections),
    mostBooked: {
      serviceIds: asList(data.mostBooked?.serviceIds).map((id) => String(id || '')).filter(Boolean),
      packages: asList(data.mostBooked?.packages),
    },
    coverage: parseCoverage(data),
    nearestHubContact: data.nearestHubContact || null,
  }
}

/** Same fallback photos the customer app uses when a slide has no uploaded image. */
export function resolveSlideImage(slide) {
  if (slide?.imageUrl) return slide.imageUrl
  const text = `${slide?.tag || ''} ${slide?.headline || ''}`.toLowerCase()
  if (text.includes('ac') || text.includes('cooling')) {
    return 'https://images.unsplash.com/photo-1621905251189-08b45d6a269e?q=80&w=1200&auto=format&fit=crop'
  }
  if (text.includes('clean') || text.includes('wash') || text.includes('sofa')) {
    return 'https://images.unsplash.com/photo-1581578731548-c64695cc6952?q=80&w=1200&auto=format&fit=crop'
  }
  if (text.includes('salon') || text.includes('facial') || text.includes('spa') || text.includes('beauty')) {
    return 'https://images.unsplash.com/photo-1560750588-73207b1ef5b8?q=80&w=1200&auto=format&fit=crop'
  }
  if (text.includes('electric') || text.includes('plumb') || text.includes('repair')) {
    return 'https://images.unsplash.com/photo-1621905252507-b35492cc74b4?q=80&w=1200&auto=format&fit=crop'
  }
  return 'https://images.unsplash.com/photo-1600585154340-be6161a56a0c?q=80&w=1200&auto=format&fit=crop'
}

/** Keep the subject inside the banner while the photo fills the card. */
export function slideImagePosition(slide) {
  const text = `${slide?.tag || ''} ${slide?.headline || ''}`.toLowerCase()
  if (text.includes('clean') || text.includes('wash') || text.includes('sofa')) return '34% 18%'
  if (text.includes('ac') || text.includes('cooling') || text.includes('electric') || text.includes('plumb') || text.includes('repair')) return '28% 24%'
  if (text.includes('salon') || text.includes('facial') || text.includes('spa') || text.includes('beauty')) return 'center 28%'
  return 'center 42%'
}

/** Arrival minutes for a location covered by a hub. Stable for the browser session. */
export function hubArrivalMinutes(location) {
  if (!location?.lat || !location?.lng) return null
  const stamp = `${Number(location.lat).toFixed(4)},${Number(location.lng).toFixed(4)}`
  const key = `servfex_hub_eta_${stamp}`
  try {
    const saved = Number(sessionStorage.getItem(key))
    if (saved >= 20 && saved <= 30) return saved
    const mins = 20 + Math.floor(Math.random() * 11)
    sessionStorage.setItem(key, String(mins))
    return mins
  } catch {
    return 20 + Math.floor(Math.random() * 11)
  }
}

function firstHttp(...candidates) {
  return candidates.map((value) => String(value || '').trim()).find((value) => value.startsWith('http')) || ''
}

function compareServices(a, b) {
  return Number(b.isPopular) - Number(a.isPopular)
    || (b.reviewCount || 0) - (a.reviewCount || 0)
    || (b.rating || 0) - (a.rating || 0)
}

export function subServiceKey(item) {
  return `${item.categoryId}|${item.subCategoryId}`
}

function durationLabel(minutes, text) {
  const fromText = String(text || '').match(/(\d+)\s*(hr|hrs|hour|hours|min|mins|minute|minutes)/i)
  let mins = Number(minutes) || 0
  if (!mins && fromText) {
    const n = Number(fromText[1])
    mins = /h/i.test(fromText[2]) ? n * 60 : n
  }
  if (!mins) return String(text || '').trim().toUpperCase()
  const hours = Math.floor(mins / 60)
  const rest = mins % 60
  if (hours && rest) return `${hours} HR ${rest} MINS`
  if (hours) return `${hours} HR`
  return `${rest} MINS`
}

function startingOffer(services) {
  let best = null
  for (const svc of services) {
    for (const pkg of svc.packages || []) {
      const nested = (pkg.subPackages || []).map((sub) => sub.price).filter((n) => n > 0)
      const price = nested.length ? Math.min(...nested) : pkg.price
      if (!(price > 0)) continue
      if (!best || price < best.price) {
        best = { price, minutes: pkg.durationMinutes, text: pkg.duration || svc.durationText }
      }
    }
    if (svc.startingPrice > 0 && (!best || svc.startingPrice < best.price)) {
      best = { price: svc.startingPrice, minutes: 0, text: svc.durationText }
    }
  }
  return best
}

export function subServiceMeta(item) {
  const services = item?.services || []
  const optionCount = services.reduce((sum, svc) => {
    const count = (svc.packages || []).reduce((n, pkg) => n + (pkg.subPackages?.length || 1), 0)
    return sum + (count || 1)
  }, 0) || 1
  const prices = services.flatMap((svc) => [
    ...(svc.packages || []).map((pkg) => pkg.price).filter((n) => n > 0),
    svc.startingPrice > 0 ? svc.startingPrice : 0,
  ]).filter((n) => n > 0)
  const reviewed = services
    .filter((svc) => svc.reviewCount > 0 && svc.rating > 0)
    .sort((a, b) => b.reviewCount - a.reviewCount)[0] || null
  const offer = startingOffer(services)
  return {
    optionCount,
    startingPrice: prices.length ? Math.min(...prices) : 0,
    reviewed,
    durationLabel: offer ? durationLabel(offer.minutes, offer.text) : '',
  }
}

/** Same sub-service groups the customer app builds for Home. */
export function buildSubServiceGroups(categories, services) {
  return asList(categories).map((category) => {
    const subs = asList(category.subCategories)
    let items = []
    if (!subs.length) {
      const list = asList(services).filter((svc) => svc.categoryId === category.id)
      if (list.length) {
        items = [{
          categoryId: category.id,
          subCategoryId: 'all',
          name: category.name,
          imageUrl: firstHttp(list[0].imageUrl, category.imageUrl),
          services: list,
        }]
      }
    } else {
      items = subs.map((sub) => {
        const tileIds = new Set(asList(sub.services).map((svc) => svc.id))
        const list = asList(services).filter((svc) => (
          svc.subCategoryId === sub.id
          || tileIds.has(svc.id)
          || (String(sub.id).startsWith('svc-tile:') && svc.id === String(sub.id).slice(9))
        ))
        if (!list.length) return null
        const imageUrl = firstHttp(
          sub.iconUrl,
          sub.services?.[0]?.imageUrl,
          list.find((svc) => svc.imageUrl)?.imageUrl,
          list.flatMap((svc) => asList(svc.packages).map((pkg) => pkg.cardImage)).find(Boolean),
        )
        return {
          categoryId: category.id,
          subCategoryId: sub.id,
          name: sub.name,
          imageUrl,
          services: list,
        }
      }).filter(Boolean)
    }
    if (!items.length) return null
    const seen = new Set()
    items = items.filter((item) => {
      const key = subServiceKey(item)
      if (seen.has(key)) return false
      seen.add(key)
      return true
    })
    return { category, items }
  }).filter(Boolean)
}

export function rankPopularSubServices(groups, ranking) {
  const all = asList(groups).flatMap((group) => group.items)
  const byService = new Map()
  all.forEach((item) => item.services.forEach((svc) => {
    if (!byService.has(svc.id)) byService.set(svc.id, item)
  }))
  const ranked = []
  const seen = new Set()
  for (const id of asList(ranking?.serviceIds)) {
    const item = byService.get(id)
    const key = item ? subServiceKey(item) : ''
    if (item && !seen.has(key)) {
      seen.add(key)
      ranked.push(item)
    }
  }
  if (ranked.length >= 4) return ranked.slice(0, 8)
  const fallback = all.flatMap((item) => item.services).sort(compareServices).map((svc) => byService.get(svc.id)).filter(Boolean)
  const out = []
  const used = new Set()
  const limit = ranked.length ? 4 : 8
  for (const item of [...ranked, ...fallback]) {
    const key = subServiceKey(item)
    if (used.has(key)) continue
    used.add(key)
    out.push(item)
    if (out.length >= limit) break
  }
  return out
}

export function rankMostBookedPackages(services, ranking, groups) {
  const byId = new Map(asList(services).map((svc) => [svc.id, svc]))
  const images = new Map()
  asList(groups).flatMap((group) => group.items).forEach((item) => {
    item.services.forEach((svc) => {
      if (!images.has(svc.id)) images.set(svc.id, item.imageUrl)
    })
  })
  const itemOf = (service, pkg) => {
    const price = pkg.price > 0 ? pkg.price : service.startingPrice
    return {
      key: `${service.id}|${pkg.id}`,
      service,
      pkg,
      title: pkg.title || service.name,
      price,
      originalPrice: pkg.originalPrice > price ? pkg.originalPrice : null,
      imageUrl: firstHttp(pkg.cardImage, pkg.bannerImages?.[0], service.imageUrl, images.get(service.id)),
      isGroup: Boolean(pkg.subPackages?.length),
    }
  }
  const ranked = []
  const seen = new Set()
  for (const ref of asList(ranking?.packages)) {
    const service = byId.get(ref?.serviceId)
    if (!service) continue
    const pkg = asList(service.packages).find((row) => (
      row.id === ref.packageId || asList(row.subPackages).some((sub) => sub.id === ref.packageId)
    ))
    if (!pkg) continue
    const item = itemOf(service, pkg)
    if (seen.has(item.key)) continue
    seen.add(item.key)
    ranked.push(item)
  }
  if (ranked.length) return { items: ranked, fromBookings: true }
  const fallback = [...asList(services)].sort(compareServices).map((service) => {
    const pkg = asList(service.packages).find((row) => row.isPopular) || service.packages?.[0]
    return pkg ? itemOf(service, pkg) : null
  }).filter(Boolean).slice(0, 12)
  return { items: fallback, fromBookings: false }
}

export function sectionEnabled(layout, id, fallback = true) {
  const found = asList(layout?.sections).find((s) => s.id === id)
  if (!found) return fallback
  return found.enabled !== false
}

export function parseAddress(obj) {
  return {
    id: obj?.id || obj?._id || '',
    label: obj?.label || 'Home',
    addressLine1: obj?.addressLine1 || obj?.street || '',
    addressLine2: obj?.addressLine2 || obj?.apartmentNumber || '',
    landmark: obj?.landmark || '',
    city: obj?.city || '',
    state: obj?.state || '',
    postalCode: obj?.postalCode || '',
    latitude: Number(obj?.latitude || 0),
    longitude: Number(obj?.longitude || 0),
    isDefault: Boolean(obj?.isDefault),
  }
}

/** Header address in the Urban Company style: area - nearby - city - state. */
export function headerAddress(location) {
  if (!location) return 'Select location'
  const ordered = [location.area, location.nearby, location.city, location.state]
  const parts = []
  const seen = new Set()
  for (const raw of ordered) {
    const value = String(raw || '').trim()
    if (!value || seen.has(value.toLowerCase())) continue
    parts.push(value)
    seen.add(value.toLowerCase())
  }
  if (parts.length >= 2) return parts.join(' - ')
  const fallback = String(location.label || '')
    .split(/[,•·]/)
    .map((part) => part.trim())
    .filter(Boolean)
  for (const extra of [location.city, location.state]) {
    const value = String(extra || '').trim()
    if (value && !fallback.some((part) => part.toLowerCase() === value.toLowerCase())) fallback.push(value)
  }
  return fallback.join(' - ') || parts[0] || 'Select location'
}

export function fullAddress(addr) {
  if (!addr) return ''
  const first = [addr.addressLine1, addr.addressLine2, addr.landmark ? `near ${addr.landmark}` : '']
    .filter(Boolean)
    .join(', ')
  const second = [addr.city, addr.state].filter(Boolean).join(', ')
  return [first, second, addr.postalCode].filter(Boolean).join(', ')
}

export function parseBooking(obj) {
  const id = obj?.id || ''
  const service = obj?.service || {}
  const pkg = obj?.package || {}
  const emp = obj?.employee || null
  const empUser = emp?.user || {}
  const vendor = obj?.vendor || null
  const address = obj?.address ? parseAddress(obj.address) : parseAddress({})
  if (obj?.serviceLatitude) address.latitude = Number(obj.serviceLatitude)
  if (obj?.serviceLongitude) address.longitude = Number(obj.serviceLongitude)
  const total = parseMoney(obj, 'totalAmount', 'basePrice')
  return {
    id,
    bookingNumber: obj?.bookingNumber || `SFX-${String(id).slice(-6).toUpperCase()}`,
    serviceId: service.id || obj?.serviceId || '',
    serviceName: service.name || obj?.serviceName || 'Home Service',
    packageId: pkg.id || obj?.packageId || null,
    packageName: pkg.name || pkg.title || obj?.packageName || '',
    scheduledDate: obj?.scheduledDate || '',
    scheduledTimeSlot: obj?.scheduledTimeSlot || '',
    status: obj?.status || 'REQUESTED',
    address,
    totalAmount: total,
    vendorName: vendor?.companyName || vendor?.businessName || '',
    employee: emp
      ? {
          id: emp.id || '',
          name: empUser.name || emp.name || 'Certified Service Expert',
          photoUrl: httpUrl(empUser.profilePhotoUrl, emp.profilePhotoUrl),
          rating: Number(emp.rating || 4.9),
        }
      : null,
    cartGroupId: obj?.cartGroupId || null,
    cartGroupIndex: obj?.cartGroupIndex ?? null,
    visitChainPrimaryId: obj?.visitChainPrimaryId || null,
    isVisitChain: Boolean(obj?.isVisitChain),
    siblingBookingIds: asList(obj?.siblingBookingIds),
    visitChain: asList(obj?.visitChain),
    lineItems: asList(obj?.lineItems),
    pendingPackageChange: obj?.pendingPackageChange || null,
    packageChangeBookingId: obj?.packageChangeBookingId || obj?.id || '',
    startOtp: obj?.startOtp || null,
    completionOtp: obj?.completionOtp || null,
    pinType: obj?.pinType || null,
    hasReview: Boolean(obj?.hasReview || obj?.review),
    canReview: Boolean(obj?.canReview),
    userRating: obj?.review?.rating || obj?.userRating || null,
  }
}

export function collapseVisitChains(bookings) {
  const groups = new Map()
  const singles = []
  for (const booking of bookings) {
    const key = booking.isVisitChain && booking.visitChainPrimaryId
      ? booking.visitChainPrimaryId
      : null
    if (!key) {
      singles.push(booking)
      continue
    }
    if (!groups.has(key)) groups.set(key, [])
    groups.get(key).push(booking)
  }
  const collapsed = [...groups.values()].map((members) => {
    const sorted = [...members].sort((a, b) => (a.cartGroupIndex ?? 0) - (b.cartGroupIndex ?? 0))
    const primary = sorted.find((m) => m.id === m.visitChainPrimaryId) || sorted[0]
    return {
      ...primary,
      serviceName: `${sorted.length} services booked`,
      packageName: sorted.map((m) => m.packageName || m.serviceName).filter(Boolean).join(' + '),
      totalAmount: sorted.reduce((sum, m) => sum + Number(m.totalAmount || 0), 0),
      chainMembers: sorted,
    }
  })
  return [...collapsed, ...singles]
}
