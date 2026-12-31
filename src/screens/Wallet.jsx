import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { TopBar } from '../components/ui.jsx'
import { api } from '../lib/api.js'
import { money } from '../lib/format.js'

export function WalletScreen() {
  const nav = useNavigate()
  const [wallet, setWallet] = useState(null)
  const [error, setError] = useState('')

  useEffect(() => {
    api.get('/customer/coins/wallet').then((res) => setWallet(res.data)).catch((err) => setError(err.message))
  }, [])

  return (
    <div className="phone">
      <TopBar title="Coins" onBack={() => nav(-1)} />
      <div className="page">
        {error ? <p style={{ color: 'var(--error)' }}>{error}</p> : null}
        {wallet ? (
          <>
            <div className="card">
              <div className="muted">Available coins</div>
              <div className="h1">{wallet.availableCoins}</div>
              <div className="muted">{money(wallet.rupeeValue)} · 1 coin = ₹1</div>
            </div>
            <div className="card" style={{ marginTop: 10 }}>
              <div style={{ display: 'flex', justifyContent: 'space-between' }}><span>Earned</span><strong>{wallet.earnedCoins}</strong></div>
              <div style={{ display: 'flex', justifyContent: 'space-between', marginTop: 8 }}><span>Redeemed</span><strong>{wallet.redeemedCoins}</strong></div>
              <div style={{ display: 'flex', justifyContent: 'space-between', marginTop: 8 }}><span>Reserved</span><strong>{wallet.reservedCoins}</strong></div>
              {wallet.expiryEnabled ? <div className="muted" style={{ marginTop: 8 }}>Expiring coins: {wallet.expiringCoins}</div> : null}
              <div className="muted" style={{ marginTop: 8 }}>Use up to {wallet.maxRedemptionPercent}% of a bill. Minimum {wallet.minRedemptionCoins} coin.</div>
            </div>
            <div className="h2" style={{ marginTop: 16 }}>Recent activity</div>
            {(wallet.transactions || []).length === 0 ? <p className="muted">No coin activity yet.</p> : null}
            {(wallet.transactions || []).map((txn) => (
              <div className="card" key={txn.id} style={{ marginTop: 8 }}>
                <strong>{txn.reason || txn.type.replaceAll('_', ' ')}</strong>
                <div className="muted">{txn.direction === 'CREDIT' ? 'CREDIT' : 'DEBIT'} · {txn.direction === 'CREDIT' ? '+' : '-'}{txn.coins} coins · {txn.status}</div>
                <div className="muted">{txn.createdAt ? new Date(txn.createdAt).toLocaleString('en-IN') : ''}</div>
                {txn.bookingId ? <div className="muted">Booking {txn.bookingId}</div> : null}
              </div>
            ))}
          </>
        ) : !error ? <p className="muted">Loading wallet…</p> : null}
      </div>
    </div>
  )
}
