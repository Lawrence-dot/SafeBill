import { useState } from 'react';
import { ShieldCheck } from './LandingIcons';

export function ReceiptCheckDemo() {
  const [edited, setEdited] = useState(false);
  const amount = edited ? '6,400.00' : '2,400.00';

  return (
    <div className="check-demo">
      <div className="check-demo__copy" data-reveal>
        <p className="landing-kicker landing-kicker--dark">
          02 / Receipts with a spine
        </p>
        <h2 className="check-demo__title" id="receipts-heading">
          A receipt that can
          <br />
          take a second look.
        </h2>
        <p className="check-demo__desc">
          Every SafeBill receipt carries a SHA-256 fingerprint of its core
          facts. Open the verification link and we recompute it in your browser
          — so a changed amount or address does not get a green badge.
        </p>

        <ul className="check-demo__facts">
          <li>
            <span className="check-demo__fact-number">01</span>
            <div>
              <strong>Facts, not decoration.</strong>
              <span>
                Amount, currency, issuer, client, date, payment address, and
                transaction references are all included.
              </span>
            </div>
          </li>
          <li>
            <span className="check-demo__fact-number">02</span>
            <div>
              <strong>A mismatch is loud.</strong>
              <span>
                The verification page says exactly when the details on screen no
                longer agree with the fingerprint on record.
              </span>
            </div>
          </li>
          <li>
            <span className="check-demo__fact-number">03</span>
            <div>
              <strong>Check it anywhere.</strong>
              <span>
                The arithmetic happens in the visitor&rsquo;s browser. No SafeBill
                account is needed to look, and nothing is changed by checking.
              </span>
            </div>
          </li>
        </ul>

        <p className="check-demo__note">
          <ShieldCheck className="check-demo__note-icon" />
          <span>
            This is a content-integrity check. It is not a wallet signature or an
            on-chain attestation.
          </span>
        </p>
      </div>

      <div className="check-demo__stage landing-delay-1" data-reveal>
        <div
          className="check-demo__receipt"
          data-edited={edited}
          aria-label="Interactive example receipt"
        >
          <div className="check-demo__receipt-top">
            <span>SafeBill receipt</span>
            <span className="check-demo__receipt-no">SB-P-7F2A-B91C</span>
          </div>

          <div className="check-demo__receipt-label">Amount received</div>
          <div className="check-demo__amount">
            {amount} <span>USDT</span>
          </div>
          {edited && (
            <p className="check-demo__edit-flag">Amount changed after issue</p>
          )}

          <div className="check-demo__receipt-line" />

          <dl className="check-demo__receipt-rows">
            <div>
              <dt>Issued by</dt>
              <dd>Northstar Studio</dd>
            </div>
            <div>
              <dt>Paid on</dt>
              <dd>18 Dec 2026</dd>
            </div>
            <div>
              <dt>Client</dt>
              <dd className="check-demo__client">
                <span>Acme &amp; Co</span>
              </dd>
            </div>
            <div>
              <dt>Transaction</dt>
              <dd className="check-demo__mono">0x7a3b…e921</dd>
            </div>
          </dl>
        </div>

        <div className="check-demo__control">
          <span className="check-demo__control-label">Try it yourself</span>
          <div
            className="landing-toggle landing-toggle--small"
            role="group"
            aria-label="Receipt example state"
          >
            <button
              type="button"
              onClick={() => setEdited(false)}
              aria-pressed={!edited}
              className={!edited ? 'is-active' : ''}
            >
              As issued
            </button>
            <button
              type="button"
              onClick={() => setEdited(true)}
              aria-pressed={edited}
              className={edited ? 'is-active' : ''}
            >
              Amount edited
            </button>
          </div>
        </div>

        <div
          className="check-demo__verdict"
          data-verdict={edited ? 'mismatch' : 'match'}
          aria-live="polite"
        >
          <span className="check-demo__verdict-icon" aria-hidden="true">
            {edited ? '!' : '✓'}
          </span>
          <div>
            <strong>
              {edited ? 'Fingerprint mismatch' : 'Fingerprint matches'}
            </strong>
            <span>
              {edited
                ? `2,400.00 USDT on record. The receipt now says ${amount} USDT.`
                : 'The core receipt details agree with the fingerprint recorded for this receipt.'}
            </span>
          </div>
        </div>
      </div>
    </div>
  );
}
