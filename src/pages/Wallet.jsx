import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { useWallet } from "@solana/wallet-adapter-react";
import { WalletMultiButton } from "@solana/wallet-adapter-react-ui";
import { quickRisk } from "../lib/risk";

const ICON = { ok: "✅", warn: "⚠️", danger: "⛔", unknown: "❔" };
const VALID = /^[1-9A-HJ-NP-Za-km-z]{32,44}$/;

const usd = (n) =>
  n === null || n === undefined
    ? "—"
    : n >= 1
      ? `$${n.toLocaleString("en-US", { maximumFractionDigits: 2 })}`
      : `$${n.toFixed(4)}`;

export default function Wallet() {
  const { publicKey, connected } = useWallet();
  const [manual, setManual] = useState("");
  const [manualError, setManualError] = useState("");
  const [target, setTarget] = useState(null);
  const [state, setState] = useState({ status: "idle" });

  useEffect(() => {
    if (connected && publicKey) setTarget(publicKey.toBase58());
  }, [connected, publicKey]);

  useEffect(() => {
    if (!target) return;
    let cancelled = false;
    setState({ status: "loading" });
    fetch(`/api/wallet?address=${encodeURIComponent(target)}`)
      .then(async (res) => {
        const data = await res.json();
        if (!res.ok) throw new Error(data.error || "Something went wrong");
        if (!cancelled) setState({ status: "done", ...data });
      })
      .catch((e) => {
        if (!cancelled) setState({ status: "error", message: e.message });
      });
    return () => {
      cancelled = true;
    };
  }, [target]);

  function scanManual(e) {
    e.preventDefault();
    const a = manual.trim();
    if (!VALID.test(a)) {
      setManualError("That does not look like a Solana wallet address.");
      return;
    }
    setManualError("");
    setTarget(a);
  }

  const rows =
    state.status === "done"
      ? state.holdings.map((h) => ({ ...h, risk: quickRisk(h) }))
      : [];
  const needAttention = rows.filter((r) => r.risk.status !== "ok").length;

  return (
    <div>
      <h1 className="page-title">Scan my wallet</h1>
      <p className="muted">
        Connect your wallet to see every token you hold with a risk badge. We
        only read what is public on the Solana chain. We never ask you to sign
        anything.
      </p>

      <div className="wallet-connect">
        <WalletMultiButton />
      </div>

      <form className="search" onSubmit={scanManual}>
        <input
          value={manual}
          onChange={(e) => setManual(e.target.value)}
          placeholder="Or paste any wallet address to scan it"
          aria-label="Wallet address"
          spellCheck={false}
        />
        <button className="button" type="submit" disabled={!manual.trim()}>
          Scan
        </button>
      </form>
      {manualError && <p className="error">{manualError}</p>}

      {state.status === "loading" && (
        <p className="center muted">Reading the wallet…</p>
      )}

      {state.status === "error" && (
        <p className="error">
          {state.message}. If this keeps happening, check the SOLANA_RPC_URL
          setting.
        </p>
      )}

      {state.status === "done" && (
        <div>
          <h2 className="section-title">
            {rows.length === 0
              ? "This wallet has no tokens or SOL yet. If it is new, send a small amount to see results."
              : needAttention === 0
                ? `All ${rows.length} tokens look fine`
                : `${needAttention} of ${rows.length} tokens need a closer look`}
          </h2>

          <div className="checks">
            {rows.map((h) => (
              <div key={h.mint} className={`check holding ${h.risk.status}`}>
                <div className="holding-main">
                  {h.image ? (
                    <img
                      className="holding-img"
                      src={h.image}
                      alt=""
                      onError={(e) => (e.currentTarget.style.display = "none")}
                    />
                  ) : (
                    <div className="holding-img placeholder">?</div>
                  )}
                  <div>
                    <div className="check-title">
                      {ICON[h.risk.status]}{" "}
                      {h.symbol || `${h.mint.slice(0, 4)}…${h.mint.slice(-4)}`}
                      {h.name && <span className="muted"> · {h.name}</span>}
                    </div>
                    <div className="muted small">{h.risk.reason}</div>
                  </div>
                </div>
                <div className="holding-side">
                  <div className="stat-value">{usd(h.valueUsd)}</div>
                  <div className="muted small">
                    {h.amount.toLocaleString("en-US", {
                      maximumFractionDigits: 4,
                    })}{" "}
                    tokens
                  </div>
                  {h.listed && (
                    <Link className="small" to={`/token/${h.mint}`}>
                      Full check →
                    </Link>
                  )}
                </div>
              </div>
            ))}
          </div>

          {state.truncated && (
            <p className="muted small">
              This wallet holds many tokens. Showing the first 100.
            </p>
          )}
          <p className="muted small">
            <a
              href="https://www.coingecko.com/en/api/"
              target="_blank"
              rel="noreferrer"
            >
              Data by CoinGecko API
            </a>
          </p>
        </div>
      )}
    </div>
  );
}
