import { Routes, Route, Link } from 'react-router-dom'
import Home from './pages/Home'
import TokenResult from './pages/TokenResult'

export default function App() {
  return (
    <div className="app">
      <header className="header">
        <Link to="/" className="logo">🛡️ Check Before You Swap</Link>
      </header>

      <main className="main">
        <Routes>
          <Route path="/" element={<Home />} />
          <Route path="/token/:address" element={<TokenResult />} />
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