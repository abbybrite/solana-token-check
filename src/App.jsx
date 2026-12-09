import { Routes, Route, Link } from 'react-router-dom'
import Home from './pages/Home'
import TokenResult from './pages/TokenResult'
import Wallet from './pages/Wallet'

export default function App() {
  return (
    <div className="app">
      <header className="header">
        <Link to="/" className="logo">🛡️ Check Before You Swap</Link>
        <nav className="nav">
          <Link to="/">Check a token</Link>
          <Link to="/wallet">Scan my wallet</Link>
        </nav>
      </header>

      <main className="main">
        <Routes>
          <Route path="/" element={<Home />} />
          <Route path="/token/:address" element={<TokenResult />} />
          <Route path="/wallet" element={<Wallet />} />
          <Route path="*" element={<Home />} />
        </Routes>
      </main>

      <footer className="footer">
        Powered by{' '}
        <a href="https://www.coingecko.com/en/api" target="_blank" rel="noreferrer">
          CoinGecko API
        </a>
        . This is a risk indicator, not financial advice.
      </footer>
    </div>
  )
}