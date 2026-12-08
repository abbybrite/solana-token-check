const BASE = 'https://pro-api.coingecko.com/api/v3/onchain/networks/solana'

export default async function handler(req, res) {
  const { address } = req.query
  if (!address || !/^[1-9A-HJ-NP-Za-km-z]{32,44}$/.test(address)) {
    return res.status(400).json({ error: 'Invalid Solana address' })
  }

  const key = process.env.COINGECKO_API_KEY?.trim()
  const headers = { 'x-cg-pro-api-key': key }

  const get = (path) =>
    fetch(`${BASE}${path}`, { headers }).then(async (r) => {
      if (!r.ok) throw new Error(`CoinGecko ${r.status}`)
      return r.json()
    })

  try {
    const [info, token, pools] = await Promise.all([
      get(`/tokens/${address}/info`),
      get(`/tokens/${address}`),
      get(`/tokens/${address}/pools`),
    ])
    res.status(200).json({ info, token, pools })
  } catch (e) {
    res.status(502).json({ error: 'Could not fetch token data', detail: e.message })
  }
}