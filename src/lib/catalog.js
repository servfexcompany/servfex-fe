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
      iconUrl: httpUrl(req?.iconUrl),
    })),
    pleaseNoteTitle: String(obj?.pleaseNoteTitle || 'Please Note'),
    pleaseNote: strList(obj?.pleaseNote),
    faqsTitle: String(obj?.faqsTitle || 'Frequently Asked Questions'),
    faqs: asList(obj?.faqs).map((faq) => ({
      question: String(faq?.question || faq?.[0] || ''),
      answer: String(faq?.answer || faq?.[1] || ''),
    })),
    reviews: asList(obj?.reviews),
    subPackages: nested ? [] : asList(obj?.subPackages).map((sub) => parsePackage(sub, serviceId, true)),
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
    coverage: parseCoverage(data),
    nearestHubContact: data.nearestHubContact || null,
  }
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
