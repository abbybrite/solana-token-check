import { useState } from 'react'
import { useNavigate } from 'react-router-dom'

const VALID = /^[1-9A-HJ-NP-Za-km-z]{32,44}$/

const EXAMPLES = [
  { label: 'SOL', address: 'So11111111111111111111111111111111111111112' },
  { label: 'USDC', address: 'EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v' },
  { label: 'JUP', address: 'JUPyiwrYJFskUPiHa7hkeR8VUtAeFoSYbKedZNsDvCN' },
  { label: 'BONK', address: 'DezXAZ8z7PnrnRJjz3wXBoRgixCa6xjnB7YaB1pPB263' },
]

export default function Home() {
  const [address, setAddress] = useState('')
  const [error, setError] = useState('')
  const navigate = useNavigate()

  function go(value) {
    const a = value.trim()
    if (!VALID.test(a)) {
      setError('That does not look like a Solana token address. It should be 32 to 44 letters and numbers.')
      return
    }
    setError('')
    navigate(`/token/${a}`)
  }

  function onSubmit(e) {
    e.preventDefault()
    go(address)
  }

  return (
    <section className="hero">
      <h1>Is this token safe to swap?</h1>
      <p className="subtitle">
        Paste a Solana token address and get a plain-English risk check in seconds.
        No crypto knowledge needed.
      </p>

      <form className="search" onSubmit={onSubmit}>
        <input
          value={address}
          onChange={(e) => setAddress(e.target.value)}
          placeholder="Paste a Solana token address"
          aria-label="Solana token address"
          spellCheck={false}
        />
        <button className="primary" type="submit" disabled={!address.trim()}>
          Check token
        </button>
      </form>

      {error && <p className="error">{error}</p>}

      <div className="examples">
        <span className="muted">Or try:</span>
        {EXAMPLES.map((ex) => (
          <button key={ex.label} className="chip" onClick={() => go(ex.address)}>
            {ex.label}
          </button>
        ))}
      </div>
    </section>
  )
}