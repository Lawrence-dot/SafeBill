const faqs = [
  {
    q: 'Do my clients need a SafeBill account?',
    a: 'No. They open the payment link and connect any wallet they already use. They never see the SafeBill interface.',
  },
  {
    q: 'What does the client see on their side?',
    a: 'A payment page with your invoice amount in the currency you chose. They do not see your other invoices, your balance, or your history.',
  },
  {
    q: 'How does an accountant verify income?',
    a: 'You generate a read-only viewing key scoped to specific invoices or a date range. The accountant can verify those payments on chain. They cannot spend, and they cannot see anything outside the scope.',
  },
  {
    q: 'What happens if I lose my wallet?',
    a: 'Your private balance and viewing keys are derived from your wallet. Losing the wallet means losing access. This is the same trade-off as any self-custody system.',
  },
  {
    q: 'Which chain does SafeBill use?',
    a: 'BNB Chain. Payments settle in USDC or USDT into a Hinkal vault on BNB Chain mainnet.',
  },
  {
    q: 'What if I want to unshield?',
    a: 'You can withdraw from your private balance to a public address when you need to convert or spend. The withdrawal is a normal on-chain transaction from the Hinkal contract.',
  },
];

export function FaqList() {
  return (
    <div className="max-w-2xl">
      <h2 className="text-2xl font-medium tracking-tight">Questions</h2>

      <div className="mt-10 flex flex-col">
        {faqs.map((f) => (
          <details key={f.q} className="group py-6">
            <summary
              className="flex cursor-pointer list-none items-baseline justify-between gap-4
                         text-base font-medium
                         [&::-webkit-details-marker]:hidden"
            >
              <span>{f.q}</span>
              <span
                aria-hidden
                className="text-text-muted transition-transform duration-200 group-open:rotate-45"
              >
                +
              </span>
            </summary>
            <p className="mt-4 text-sm leading-relaxed text-text-muted">{f.a}</p>
          </details>
        ))}
      </div>
    </div>
  );
}