import { useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { analyzeToken } from "../lib/risk";

const ICON = { ok: "✅", warn: "⚠️", danger: "⛔", unknown: "❔" };

const usd = (n) =>
  n === null || n === undefined
    ? "—"
    : `$${Math.round(n).toLocaleString("en-US")}`;

function price(n) {
  if (n === null || n === undefined) return "—";
  if (n >= 1)
    return `$${n.toLocaleString("en-US", { maximumFractionDigits: 2 })}`;
  if (n >= 0.01) return `$${n.toFixed(4)}`;
  return `$${n.toFixed(10).replace(/0+$/, "")}`;
}

export default function TokenResult() {
  const { address } = useParams();
  const [state, setState] = useState({ status: "loading" });
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    let cancelled = false;
    setState({ status: "loading" });

    fetch(`/api/token?address=${encodeURIComponent(address)}`)
      .then(async (res) => {
        const data = await res.json();
        if (!res.ok) throw new Error(data.error || "Something went wrong");
        const result = analyzeToken(data);
        if (!result) throw new Error("No data found for this token");
        if (!cancelled) setState({ status: "done", result });
      })
      .catch((e) => {
        if (!cancelled) setState({ status: "error", message: e.message });
      });

    return () => {
      cancelled = true;
    };
  }, [address]);

  async function copyLink() {
    try {
      await navigator.clipboard.writeText(window.location.href);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      /* clipboard not available */
    }
  }

  if (state.status === "loading") {
    return <p className="center muted">Checking this token…</p>;
  }

  if (state.status === "error") {
    return (
      <div className="center">
        <h2>We could not check this token</h2>
        <p className="muted">
          {state.message}. Very new tokens may not be indexed yet, so try again
          in a few minutes.
        </p>
        <p className="muted small">
          Pasted a wallet address instead of a token address? Use the wallet
          scanner.
        </p>
        <div className="actions" style={{ justifyContent: "center" }}>
          <Link className="button" to="/">
            Check another token
          </Link>
          <Link className="button primary" to="/wallet">
            Scan a wallet instead
          </Link>
        </div>
      </div>
    );
  }

  const { result } = state;
  const short = `${address.slice(0, 4)}…${address.slice(-4)}`;

  return (
    <div>
      <div className={`banner ${result.status}`}>
        <div className="banner-top">
          {result.token.image && (
            <img
              className="token-img"
              src={result.token.image}
              alt=""
              onError={(e) => (e.currentTarget.style.display = "none")}
            />
          )}
          <div>
            <div className="token-name">
              {result.token.name}{" "}
              <span className="muted">({result.token.symbol})</span>
            </div>
            <div className="muted small">{short}</div>
          </div>
        </div>
        <div className="verdict">
          {ICON[result.status]} {result.verdict.label}
        </div>
        <p className="verdict-summary">{result.verdict.summary}</p>
      </div>

      <div className="stats">
        <div className="stat">
          <div className="muted small">Price</div>
          <div className="stat-value">{price(result.stats.priceUsd)}</div>
        </div>
        <div className="stat">
          <div className="muted small">Liquidity</div>
          <div className="stat-value">{usd(result.stats.liquidityUsd)}</div>
        </div>
        <div className="stat">
          <div className="muted small">Fully diluted value</div>
          <div className="stat-value">{usd(result.stats.fdvUsd)}</div>
        </div>
      </div>

      <h2 className="section-title">What we checked</h2>
      <div className="checks">
        {result.checks.map((c) => (
          <div key={c.id} className={`check ${c.status}`}>
            <div className="check-title">
              {ICON[c.status]} {c.title}
            </div>
            <div className="muted">{c.message}</div>
          </div>
        ))}
      </div>

      <div className="actions">
        <a
          className="button primary"
          href={`https://jup.ag/swap/SOL-${address}`}
          target="_blank"
          rel="noreferrer"
        >
          Swap on Jupiter
        </a>
        <button className="button" onClick={copyLink}>
          {copied ? "Link copied!" : "Copy result link"}
        </button>
        <Link className="button" to="/">
          Check another
        </Link>
      </div>

      <p className="muted small">
        <a
          href="https://www.coingecko.com/en/api/"
          target="_blank"
          rel="noreferrer"
        >
          Data by CoinGecko API
        </a>
        . Always do your own research.
      </p>
    </div>
  );
}
