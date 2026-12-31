import { useEffect, useState } from 'react'
import { api } from '../lib/api.js'
import { money } from '../lib/format.js'

const REDEEM_KEY = 'servfex_redeem_coins'

export function readRedeemPreference() {
  try {
    const raw = localStorage.getItem(REDEEM_KEY)
    return raw == null ? true : raw === '1'
  } catch {
    return true
  }
}

export function writeRedeemPreference(on) {
  try {
    localStorage.setItem(REDEEM_KEY, on ? '1' : '0')
  } catch {
    // Preference is optional; checkout still sends the current choice.
  }
}

export function coinCount(value) {
  const n = Number(value)
  if (!Number.isFinite(n)) return '0'
  return Math.max(0, Math.floor(n)).toLocaleString('en-IN')
}

export function cashPayable(quote, redeemCoins, fallback) {
  if (quote && redeemCoins && Number(quote.coinsToUse) > 0) return quote.payableAmount
  if (quote?.subtotal != null) return quote.subtotal
  return fallback
}

export function useCoinQuote(items, addressId, redeemCoins) {
  const [quote, setQuote] = useState(null)
  const [error, setError] = useState('')
  const itemKey = (items || []).map((item) => `${item.serviceId}|${item.packageId}|${item.quantity || 1}|${(item.addOns || []).map((addOn) => addOn.id).join('.')}`).join(',')

  useEffect(() => {
    if (!items?.length) {
      setQuote(null)
      return undefined
    }
    let cancelled = false
    api.post('/customer/coins/quote', {
      redeemCoins,
      addressId: addressId || undefined,
      items: items.map((item) => ({
        serviceId: item.serviceId,
        packageId: item.packageId && item.packageId !== 'pkg_default' ? item.packageId : undefined,
        quantity: item.quantity || 1,
        addOnIds: (item.addOns || []).map((addOn) => addOn.id).filter(Boolean),
      })),
    }).then((res) => {
      if (!cancelled) {
        setQuote(res.data || null)
        setError('')
      }
    }).catch((err) => {
      if (!cancelled) setError(err.message)
    })
    return () => { cancelled = true }
  }, [itemKey, addressId, redeemCoins])

  return { quote, error }
}

export function CoinBill({ quote, redeemCoins, onToggle, itemTotal, embedded = false }) {
  if (!quote) return null
  const coins = redeemCoins ? Number(quote.coinsToUse) || 0 : 0
  const payable = cashPayable(quote, redeemCoins, quote.subtotal)
  const eligible = quote.subtotal
  const showEligible = itemTotal == null || Number(itemTotal) !== Number(eligible)
  return (
    <div className={`coin-bill${embedded ? '' : ' card'}`}>
      {itemTotal != null ? (
        <div className="bill-row">
          <span>Item total</span>
          <span>{money(itemTotal)}</span>
        </div>
      ) : null}
      {showEligible ? (
        <div className="bill-row">
          <span>Bill amount</span>
          <span>{money(eligible)}</span>
        </div>
      ) : null}
      <div className={`coin-redeem${redeemCoins && quote.canRedeem ? ' on' : ''}`}>
        <img src="/wallet-coins.png" alt="" />
        <div className="coin-copy">
          <strong>{coinCount(quote.availableCoins)} coins</strong>
          <div className="muted">
            {quote.canRedeem
              ? `Use up to ${coinCount(quote.maxCoins)} · 1 coin = ₹1`
              : Number(quote.availableCoins) <= 0
                ? 'No coins available'
                : `Available when the bill allows ${quote.minRedemptionCoins} coin`}
          </div>
        </div>
        {quote.canRedeem ? (
          <button
            type="button"
            className={`coin-switch${redeemCoins ? ' on' : ''}`}
            role="switch"
            aria-checked={redeemCoins}
            aria-label="Use reward coins"
            onClick={() => onToggle(!redeemCoins)}
          />
        ) : null}
      </div>
      {coins > 0 ? (
        <div className="bill-row coin-save">
          <span>Coins redeemed</span>
          <strong>−{coinCount(coins)} coins</strong>
        </div>
      ) : (
        <div className="bill-row">
          <span>Coins redeemed</span>
          <span>0</span>
        </div>
      )}
      <div className="bill-row bill-payable">
        <strong>Cash payable</strong>
        <strong>{money(payable)}</strong>
      </div>
    </div>
  )
}
