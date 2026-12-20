import { useState } from 'react';
import { useBalances } from '../../hooks/useBalances';
import { Card } from '../ui/Card';
import { Redaction } from '../ui/Redaction';

export function BalanceCards() {
  const { public: pub, private: priv, refetch } = useBalances();
  const [hidden, setHidden] = useState(false);

  const fmt = (n: number) =>
    n.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });

  const showShieldHint = pub.value > 0 && priv.value === 0 && !priv.loading;

  return (
    <section className="mb-6">
      <div className="mb-3 flex items-center justify-between">
        <h2 className="text-sm font-medium">Balances</h2>
        <div className="flex items-center gap-3 text-xs">
          <button
            onClick={refetch}
            className="text-text-muted hover:text-text cursor-pointer"
          >
            Refresh
          </button>
          <button
            onClick={() => setHidden((v) => !v)}
            className="text-text-muted hover:text-text cursor-pointer"
          >
            {hidden ? 'Show' : 'Hide'}
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
        <Card>
          <div className="mb-2 text-xs text-text-muted">Public wallet</div>
          <div className="font-mono text-2xl tabular">
            {pub.loading
              ? '…'
              : hidden
                ? <Redaction width="8rem" />
                : `${fmt(pub.value)} USDC`}
          </div>
          <p className="mt-3 text-xs text-text-muted">
            Visible to anyone who knows your address.
          </p>
          {pub.error && (
            <p className="mt-2 text-xs text-danger">{pub.error}</p>
          )}
        </Card>

        <Card>
          <div className="mb-2 text-xs text-text-muted">Private balance</div>
          <div className="font-mono text-2xl tabular">
            {priv.loading
              ? '…'
              : hidden
                ? <Redaction width="8rem" />
                : `${fmt(priv.value)} USDC`}
          </div>
          {priv.error ? (
            <p className="mt-3 text-xs text-danger">{priv.error}</p>
          ) : showShieldHint ? (
            <p className="mt-3 text-xs text-text-muted">
              Your public funds are not shielded yet.{' '}
              <a
                href="https://pay.hinkal.io"
                target="_blank"
                rel="noreferrer"
                className="text-text underline"
              >
                Shield on Hinkal
              </a>
              .
            </p>
          ) : (
            <p className="mt-3 text-xs text-text-muted">
              Shielded by Hinkal — not visible on-chain.
            </p>
          )}
        </Card>
      </div>
    </section>
  );
}