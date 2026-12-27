export const STATUS = {
  REQUESTED: { text: 'Order Confirmed', cancel: true, reschedule: true, track: false, pin: false, contact: false, reveal: false },
  VENDOR_ACCEPTED: { text: 'Hub Confirmed', cancel: true, reschedule: true, track: false, pin: false, contact: false, reveal: false },
  UNASSIGNED: { text: 'Finding Another Professional', cancel: true, reschedule: true, track: false, pin: false, contact: false, reveal: false },
  EMPLOYEE_ASSIGNED: { text: 'Order Confirmed', cancel: true, reschedule: true, track: false, pin: false, contact: false, reveal: false },
  ON_THE_WAY: { text: 'On The Way', cancel: false, reschedule: false, track: true, pin: true, contact: true, reveal: true },
  NEARBY: { text: 'Reaching Soon (<500m)', cancel: false, reschedule: false, track: true, pin: true, contact: true, reveal: true },
  ARRIVED: { text: 'Professional Arrived', cancel: false, reschedule: false, track: true, pin: true, contact: true, reveal: true },
  ARRIVAL_VERIFIED: { text: 'Arrival Verified', cancel: false, reschedule: false, track: false, pin: false, contact: true, reveal: true },
  IN_PROGRESS: { text: 'Service In Progress', cancel: false, reschedule: false, track: true, pin: true, contact: true, reveal: true },
  COMPLETED: { text: 'Service Completed', cancel: false, reschedule: false, track: false, pin: false, contact: false, reveal: false },
  PAYMENT_PENDING: { text: 'Payment Due', cancel: false, reschedule: false, track: false, pin: false, contact: false, reveal: false },
  PAID: { text: 'Payment Completed', cancel: false, reschedule: false, track: false, pin: false, contact: false, reveal: false },
  CANCELLED: { text: 'Cancelled', cancel: false, reschedule: false, track: false, pin: false, contact: false, reveal: false },
  REFUND_PENDING: { text: 'Refund Processing', cancel: false, reschedule: false, track: false, pin: false, contact: false, reveal: false },
  REFUNDED: { text: 'Refunded', cancel: false, reschedule: false, track: false, pin: false, contact: false, reveal: false },
  AWAITING_CUSTOMER_CONFIRMATION: { text: 'Awaiting Your Confirmation', cancel: false, reschedule: false, track: false, pin: false, contact: true, reveal: true },
  DISPUTED: { text: 'Dispute Under Review', cancel: false, reschedule: false, track: false, pin: false, contact: true, reveal: true },
  ON_HOLD: { text: 'On Hold', cancel: true, reschedule: true, track: false, pin: false, contact: false, reveal: false },
  UNKNOWN: { text: 'Pending Update', cancel: false, reschedule: false, track: false, pin: false, contact: false, reveal: false },
}

export function normalizeStatus(value) {
  const raw = String(value || '').trim().toUpperCase()
  if (raw === 'PENDING') return 'REQUESTED'
  if (raw === 'ACCEPTED') return 'VENDOR_ACCEPTED'
  if (raw === 'ASSIGNED') return 'EMPLOYEE_ASSIGNED'
  if (raw === 'AWAITING_PAYMENT') return 'PAYMENT_PENDING'
  if (raw === 'DECLINED') return 'CANCELLED'
  if (raw === 'ON_HOLD') return 'ON_HOLD'
  return STATUS[raw] ? raw : 'UNKNOWN'
}

export function statusMeta(value) {
  return STATUS[normalizeStatus(value)] || STATUS.UNKNOWN
}

export function canTrackProfessional(value) {
  const raw = String(value || '').trim().toUpperCase()
  return ['ASSIGNED', 'ACCEPTED', 'ON_THE_WAY', 'NEARBY', 'ARRIVED', 'IN_PROGRESS'].includes(raw)
}

export const BOOKING_TABS = [
  { id: 'upcoming', label: 'Upcoming', statuses: ['REQUESTED', 'UNASSIGNED', 'EMPLOYEE_ASSIGNED', 'ON_HOLD', 'UNKNOWN'] },
  { id: 'active', label: 'Active', statuses: ['VENDOR_ACCEPTED', 'ON_THE_WAY', 'NEARBY', 'ARRIVED', 'ARRIVAL_VERIFIED', 'IN_PROGRESS', 'AWAITING_CUSTOMER_CONFIRMATION'] },
  { id: 'completed', label: 'Completed', statuses: ['COMPLETED', 'PAYMENT_PENDING', 'PAID', 'DISPUTED'] },
  { id: 'cancelled', label: 'Cancelled', statuses: ['CANCELLED', 'REFUND_PENDING', 'REFUNDED'] },
]

export function bookingTabById(tabId) {
  return BOOKING_TABS.find((tab) => tab.id === tabId) || BOOKING_TABS[0]
}

export function bookingsForTab(bookings, tabId) {
  const tab = bookingTabById(tabId)
  return (bookings || []).filter((booking) => tab.statuses.includes(normalizeStatus(booking.status)))
}

export function defaultBookingsTab(bookings, requested) {
  if (requested && BOOKING_TABS.some((tab) => tab.id === requested)) return requested
  const match = BOOKING_TABS.find((tab) => bookingsForTab(bookings, tab.id).length)
  return match?.id || 'upcoming'
}

export function isActiveOrder(booking) {
  const s = normalizeStatus(booking?.status)
  return BOOKING_TABS[1].statuses.includes(s) || s === 'EMPLOYEE_ASSIGNED' || s === 'REQUESTED'
}
