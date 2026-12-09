const CG = 'https://pro-api.coingecko.com/api/v3/onchain/networks/solana'
const VALID = /^[1-9A-HJ-NP-Za-km-z]{32,44}$/
const WSOL = 'So11111111111111111111111111111111111111112'
const TOKEN_PROGRAMS = [
  'TokenkegQfeZyiNwAJbNbGKPFXCWuBvf9Ss623VQ5DA',
  'TokenzQdBNbLqP5VEhdkAS6EPFLC1PHnBqCXEpPxuEb',
]
const MAX_TOKENS = 100

export default async function handler(req, res) {
  const { address } = req.query
  if (!address || !VALID.test(address)) {
    return res.status(400).json({ error: 'Invalid wallet address' })
  }

  const rpcUrl = process.env.SOLANA_RPC_URL?.trim() || 'https://api.mainnet-beta.solana.com'
  const headers = { 'x-cg-pro-api-key': process.env.COINGECKO_API_KEY?.trim() }

  async function rpc(method, params) {
    const r = await fetch(rpcUrl, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ jsonrpc: '2.0', id: 1, method, params }),
    })
    if (!r.ok) throw new Error(`RPC ${r.status}`)
    const j = await r.json()
    if (j.error) throw new Error(j.error.message)
    return j.result
  }

  try {
    // 1. Read the wallet's token accounts from the Solana chain
    const [sol, ...accountSets] = await Promise.all([
      rpc('getBalance', [address]),
      ...TOKEN_PROGRAMS.map((programId) =>
        rpc('getTokenAccountsByOwner', [address, { programId }, { encoding: 'jsonParsed' }])
      ),
    ])

    const byMint = new Map()
    for (const set of accountSets) {
      for (const acc of set.value) {
        const info = acc.account.data.parsed.info
        const amount = info.tokenAmount.uiAmount
        if (!amount) continue
        byMint.set(info.mint, (byMint.get(info.mint) ?? 0) + amount)
      }
    }
    const solAmount = sol.value / 1e9
    if (solAmount > 0) byMint.set(WSOL, (byMint.get(WSOL) ?? 0) + solAmount)

    const allMints = [...byMint.keys()]
    const mints = allMints.slice(0, MAX_TOKENS)

    // 2. Look the tokens up on CoinGecko, 50 per request
    const market = new Map()
    for (let i = 0; i < mints.length; i += 50) {
      const chunk = mints.slice(i, i + 50)
      const r = await fetch(`${CG}/tokens/multi/${chunk.join(',')}`, { headers })
      if (!r.ok) throw new Error(`CoinGecko ${r.status}`)
      const j = await r.json()
      for (const t of j.data ?? []) market.set(t.attributes.address, t.attributes)
    }

    // 3. Combine
    const num = (v) => {
      const n = parseFloat(v)
      return Number.isFinite(n) ? n : null
    }
    const holdings = mints.map((mint) => {
      const amount = byMint.get(mint)
      const t = market.get(mint)
      const priceUsd = num(t?.price_usd)
      return {
        mint,
        amount,
        listed: Boolean(t),
        name: t?.name ?? null,
        symbol: t?.symbol ?? null,
        image: t?.image_url ?? null,
        priceUsd,
        valueUsd: priceUsd !== null ? priceUsd * amount : null,
        liquidityUsd: num(t?.total_reserve_in_usd),
        onLaunchpad: t?.launchpad_details?.completed === false,
      }
    })
    holdings.sort((a, b) => (b.valueUsd ?? -1) - (a.valueUsd ?? -1))

    res.status(200).json({ holdings, truncated: allMints.length > MAX_TOKENS })
  } catch (e) {
    res.status(502).json({ error: 'Could not scan this wallet', detail: e.message })
  }
}