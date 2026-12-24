const faqs = [
  {
    q: 'Do my clients need a SafeBill account?',
    a: 'No. They open the payment link and connect a wallet they already use. They never need to create a SafeBill account, and they cannot see your other invoices, balance, or history.',
  },
  {
    q: 'What does the public ledger see?',
    a: 'A transfer into a shielded Hinkal vault. It does not attach your full client list, your rates, or the rest of your income to that payment. Inside SafeBill, you still see the client, amount, memo, and payment date.',
  },
  {
    q: 'Which networks does SafeBill support?',
    a: 'SafeBill supports USDT on BNB Chain and USDC on Arc Testnet. Pick the currency when you create the invoice and SafeBill uses its matching network.',
  },
  {
    q: 'What does receipt verification actually check?',
    a: 'Each receipt is fingerprinted with SHA-256 over its core fields: receipt number and type, issuer and client names, amounts, currency, payment date, payment address, transaction references, and border colour. The verification page recomputes that fingerprint in your browser and compares it with the one stored with the receipt. A match means those fields agree. It is not a wallet signature or an on-chain attestation, and notes, logo, memo, and timestamps are not included.',
  },
  {
    q: 'Can I customise my receipts?',
    a: 'Yes. Add your logo, choose a receipt accent colour, and write the issuer name and note you want. New receipts use the style saved in Settings. You can print a receipt, download it as a PDF, or email it to your client.',
  },
  {
    q: 'What happens if I lose my wallet?',
    a: 'Access to your SafeBill account and private balance is tied to your wallet. Losing access to that wallet means losing access to those funds. This is the same trade-off as any self-custody system, so keep your wallet recovery details safe.',
  },
  {
    q: 'How do I get funds out of my private balance?',
    a: 'You can withdraw from your private balance to a public address when you need to convert or spend. The withdrawal is a normal on-chain transaction from the Hinkal contract.',
  },
];

export function FaqList() {
  return (
    <div className="faq-list" data-reveal>
      {faqs.map((faq, index) => (
        <details key={faq.q} className="faq-item" name="landing-faq">
          <summary>
            <span className="faq-item__number">
              {String(index + 1).padStart(2, '0')}
            </span>
            <span className="faq-item__question">{faq.q}</span>
            <span className="faq-item__plus" aria-hidden="true" />
          </summary>
          <p className="faq-item__answer">{faq.a}</p>
        </details>
      ))}
    </div>
  );
}
