import { useState } from 'react'
import { analyzeToken } from './lib/risk'

const ICON = { ok: '✅', warn: '⚠️', danger: '⛔', unknown: '❔' }

export default function App() {
  const [address, setAddress] = useState('')
  const [result, setResult] = useState(null)
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)

  async function check() {
    setError('')
    setResult(null)
    setLoading(true)
    try {
      const res = await fetch(`/api/token?address=${encodeURIComponent(address.trim())}`)
      const data = await res.json()
      if (!res.ok) throw new Error(data.error || 'Something went wrong')
      setResult(analyzeToken(data))
    } catch (e) {
      setError(e.message)
    } finally {
      setLoading(false)
    }
  }

  return (
    <div style={{ maxWidth: 640, margin: '40px auto', padding: 16, textAlign: 'left' }}>
      <h1>Check Before You Swap</h1>
      <input
        value={address}
        onChange={(e) => setAddress(e.target.value)}
        onKeyDown={(e) => e.key === 'Enter' && check()}
        placeholder="Paste a Solana token address"
        style={{ width: '100%', padding: 12, fontSize: 16, boxSizing: 'border-box' }}
      />
      <button onClick={check} disabled={loading || !address.trim()} style={{ marginTop: 8, padding: '10px 16px' }}>
        {loading ? 'Checking...' : 'Check token'}
      </button>

      {error && <p style={{ color: 'crimson' }}>{error}</p>}

      {result && (
        <div style={{ marginTop: 24 }}>
          <h2>
            {ICON[result.status]} {result.verdict.label}: {result.token.name} ({result.token.symbol})
          </h2>
          <p>{result.verdict.summary}</p>
          {result.checks.map((c) => (
            <div key={c.id} style={{ padding: '8px 0', borderBottom: '1px solid #8884' }}>
              <strong>{ICON[c.status]} {c.title}</strong>
              <div>{c.message}</div>
            </div>
          ))}
        </div>
      )}

      <p style={{ marginTop: 32, fontSize: 12 }}>
        Data provided by <a href="https://www.coingecko.com/en/api" target="_blank" rel="noreferrer">CoinGecko API</a>.
        This is a risk indicator, not financial advice.
      </p>
    </div>
  )
}