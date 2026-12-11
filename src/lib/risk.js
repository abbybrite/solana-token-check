const RANK = { ok: 0, unknown: 1, warn: 2, danger: 3 }

const num = (v) => {
  const n = parseFloat(v)
  return Number.isFinite(n) ? n : null
}

const money = (n) => `$${Math.round(n).toLocaleString('en-US')}`

function ageText(ms) {
  const mins = Math.floor(ms / 60000)
  if (mins < 60) return `${mins} minute${mins === 1 ? '' : 's'}`
  const hours = Math.floor(mins / 60)
  if (hours < 48) return `${hours} hour${hours === 1 ? '' : 's'}`
  return `${Math.floor(hours / 24)} days`
}

// Use the pool with the most liquidity
function pickPool(pools) {
  const list = pools?.data ?? []
  return (
    [...list].sort(
      (a, b) =>
        (num(b.attributes?.reserve_in_usd) ?? 0) -
        (num(a.attributes?.reserve_in_usd) ?? 0)
    )[0] ?? null
  )
}

export function analyzeToken({ info, token, pools } = {}) {
  const a = info?.data?.attributes
  if (!a) return null

  const poolObj = pickPool(pools)
  const pool = poolObj?.attributes
  const checks = []
  const add = (id, title, status, message) =>
    checks.push({ id, title, status, message })

  // 1. Liquidity
  const reserve = num(pool?.reserve_in_usd)
  if (reserve === null) {
    add('liquidity', 'Liquidity', 'unknown', 'We could not find a trading pool for this token.')
  } else {
    const status = reserve < 1000 ? 'danger' : reserve < 10000 ? 'warn' : 'ok'
    add('liquidity', 'Liquidity', status,
      status === 'ok'
        ? `About ${money(reserve)} is in the pool, enough for normal-sized swaps.`
        : `Only about ${money(reserve)} is in the pool, so even a small sale can move the price a lot.`)
  }

  // 2. Pool age (the oldest meaningful pool is the token's real trading age)
  const allPools = pools?.data ?? []
  const meaningful = allPools.filter((p) => (num(p.attributes?.reserve_in_usd) ?? 0) >= 1000)
  const created = (meaningful.length ? meaningful : allPools)
    .map((p) => Date.parse(p.attributes?.pool_created_at))
    .filter((t) => !Number.isNaN(t))
  if (created.length) {
    const age = Math.max(0, Date.now() - Math.min(...created))
    const hours = age / 3600000
    const status = hours < 24 ? 'danger' : hours < 24 * 7 ? 'warn' : 'ok'
    add('age', 'Pool age', status,
      `Trading started ${ageText(age)} ago.${status === 'ok' ? '' : ' Very new tokens are much riskier.'}`)
  }

  // 3. Launchpad status
  const lp = a.launchpad_details
  if (lp && lp.completed === false) {
    add('launchpad', 'Launchpad', 'warn',
      'Still on its launchpad and not yet on a regular market. Prices swing wildly at this stage.')
  }

    // "Established" = a real coin listed on CoinGecko that is verified or widely held
  const established =
    Boolean(a.coingecko_coin_id) &&
    (a.gt_verified === true || (a.holders?.count ?? 0) > 100000)

  // 4. Mint authority
  if (a.mint_authority === 'yes') {
    add('mint', 'Mint authority', established ? 'ok' : 'danger',
      established
      ? 'The issuer can create new tokens. This is normal for regulated, well-known tokens such as stablecoins and tokenized stocks.'
      : 'The creator can still create new tokens, which could crash the price.')
  } else if (a.mint_authority === 'no') {
    add('mint', 'Mint authority', 'ok', 'No one can create new tokens.')
  } else {
    add('mint', 'Mint authority', 'unknown', 'We could not confirm this.')
  }

  // 5. Freeze authority
  if (a.freeze_authority === 'yes') {
    add('freeze', 'Freeze authority', established ? 'ok' : 'danger',
      established
        ? 'The issuer can freeze wallets. This is normal for regulated issuers such as stablecoins and tokenized stocks, but good to know.'
        : 'The creator can freeze wallets, so you might not be able to sell.')
  } else if (a.freeze_authority === 'no') {
    add('freeze', 'Freeze authority', 'ok', 'No one can freeze your tokens.')
  } else {
    add('freeze', 'Freeze authority', 'unknown', 'We could not confirm this.')
  }

  // 6. Honeypot
  if (a.is_honeypot === 'yes') {
    add('honeypot', 'Honeypot', 'danger', 'This token appears to block selling.')
  } else if (a.is_honeypot === 'no') {
    add('honeypot', 'Honeypot', 'ok', 'No sign that selling is blocked.')
  } else {
    add('honeypot', 'Honeypot', 'unknown', 'No honeypot data available.')
  }

  // 7. Holder concentration
  const top10 = num(a.holders?.distribution_percentage?.top_10)
  const count = a.holders?.count
  if (top10 === null) {
    add('holders', 'Holder concentration', 'unknown',
      'Holder data is not available yet. This is common for brand-new tokens.')
  } else if (a.launchpad_details && a.launchpad_details.completed === false) {
    add('holders', 'Holder concentration', 'warn',
      `Top 10 wallets hold ${top10.toFixed(1)}% of supply, but the launchpad itself holds most tokens at this stage, so this number is not reliable yet.`)
  } else {
    const big = count > 100000 || established
    const status = top10 >= (big ? 85 : 60) ? 'danger' : top10 >= (big ? 70 : 40) ? 'warn' : 'ok'
    add('holders', 'Holder concentration', status,
      `Top 10 wallets hold ${top10.toFixed(1)}% of supply${big ? ' (this can include exchanges)' : ''}.`)
  }

  // 8. Creator holdings
  const dev = num(a.developer_holding_percentage)
  if (dev !== null) {
    add('dev', 'Creator holdings', dev >= 20 ? 'danger' : dev >= 10 ? 'warn' : 'ok',
      `The creator wallet holds ${dev.toFixed(1)}% of supply.`)
  }

  // 9. Buy / sell pressure (last hour)
  const tx = pool?.transactions?.h1
  if (tx) {
    const buys = tx.buys ?? 0
    const sells = tx.sells ?? 0
    if (buys + sells < 30) {
      add('pressure', 'Buy vs sell pressure', 'unknown', 'Too few trades in the last hour to judge.')
    } else {
      const ratio = sells / Math.max(buys, 1)
      const status = ratio >= 3 ? 'danger' : ratio >= 2 ? 'warn' : 'ok'
      add('pressure', 'Buy vs sell pressure', status,
        `${buys} buys and ${sells} sells in the last hour${status === 'ok' ? '.' : '. More people are selling than buying.'}`)
    }
  }

  // 10. Number of traders (last 24h). This number comes from a single pool,
  // so it is only meaningful for smaller tokens.
  const traders = pool?.transactions?.h24?.unique_traders
  if (typeof traders === 'number' && (reserve === null || reserve < 100000)) {
    add('traders', 'Trading activity', traders < 20 ? 'warn' : 'ok',
      traders < 20
        ? `Only ${traders} different wallets traded this token in 24 hours.`
        : `${traders} different wallets traded this token in 24 hours.`)
  }

  // 11. Price change (24h)
  const change = num(pool?.price_change_percentage?.h24)
  if (change !== null) {
    const status = change <= -70 ? 'danger' : change <= -40 ? 'warn' : 'ok'
    add('price', 'Price change (24h)', status,
      change < 0
        ? `The price is down ${Math.abs(change).toFixed(0)}% in 24 hours.`
        : `The price is up ${change.toFixed(0)}% in 24 hours.`)
  }

  // 12. CoinGecko trust score
  if (typeof a.gt_score === 'number') {
    add('score', 'Trust score',
      a.gt_score < 30 ? 'danger' : a.gt_score < 50 ? 'warn' : 'ok',
      `CoinGecko's trust score is ${a.gt_score.toFixed(0)} out of 100.`)
  }

  const worst = checks.reduce(
    (w, c) => (c.status !== 'unknown' && RANK[c.status] > RANK[w] ? c.status : w),
    'ok'
  )
  const verdict =
    worst === 'danger'
      ? { label: 'High risk', summary: 'We found serious red flags. Think twice before swapping.' }
      : worst === 'warn'
      ? { label: 'Be careful', summary: 'Some warning signs. Only risk what you can afford to lose.' }
      : { label: 'Looks OK', summary: 'No major red flags found. This is not a guarantee.' }

  const t = token?.data?.attributes
  return {
    token: { name: a.name, symbol: a.symbol, image: a.image_url },
    stats: {
      priceUsd: num(t?.price_usd),
      fdvUsd: num(t?.fdv_usd),
      liquidityUsd: reserve,
      poolAddress: pool?.address ?? null,
    },
    verdict,
    status: worst,
    checks,
  }
}

  // A fast check for wallet rows, using only the batch market data
export function quickRisk(h) {
  if (!h.listed) {
    return { status: 'unknown', reason: 'No market data found. Could be spam or a very new token.' }
  }
  if (h.liquidityUsd === null) {
    return { status: 'unknown', reason: 'No liquidity data available.' }
  }
  if (h.liquidityUsd < 1000) {
    return { status: 'danger', reason: `Only ${money(h.liquidityUsd)} of liquidity. Hard to sell.` }
  }
  if (h.onLaunchpad) {
    return { status: 'warn', reason: 'Still on its launchpad. Prices swing wildly.' }
  }
  if (h.liquidityUsd < 10000) {
    return { status: 'warn', reason: `Low liquidity (${money(h.liquidityUsd)}).` }
  }
  return { status: 'ok', reason: `${money(h.liquidityUsd)} of liquidity.` }
}