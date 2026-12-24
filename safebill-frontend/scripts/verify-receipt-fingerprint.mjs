import assert from 'node:assert/strict';
import { buildReceiptHashInput, sha256Hex } from '../src/lib/receiptIntegrity.ts';

// Expected canonical strings and digests come from the backend's C# format:
// ReceiptKind is interpolated as the enum name (Payment / Settlement), even
// though the API response maps `kind` to lowercase.
const cases = [
  {
    name: 'payment receipt with relay fee and transaction hash',
    receipt: {
      receiptNumber: 'SB-P-ABC123-DEF456',
      kind: 'payment',
      paymentEventId: '12345678-1234-1234-1234-123456789abc',
      invoiceId: 'aaaaaaaa-bbbb-cccc-dddd-eeeeeeeeeeee',
      amount: 1234.5,
      relayFee: 2.25,
      netAmount: 1232.25,
      invoiceAmount: 1234.5,
      currency: 'USDT',
      paidAt: '2026-12-18T09:45:12.1234567+00:00',
      vaultAddress: '0xabc',
      txHash: '0xdeadbeef',
      paymentTxHashes: null,
      issuerName: 'Northstar Studio',
      clientName: 'Acme & Co',
      borderColor: '#F0B90B',
    },
    canonical:
      'SB-P-ABC123-DEF456|Payment|12345678-1234-1234-1234-123456789abc|aaaaaaaa-bbbb-cccc-dddd-eeeeeeeeeeee|1234.50|2.25|1232.25|1234.50|USDT|2026-12-18T09:45:12.1234567+00:00|0xabc|0xdeadbeef||Northstar Studio|Acme & Co|#F0B90B',
    digest: 'cf60f474a611af67973877daad1f3dc1c6b8dac9da2246e7cc31439ea4fffbb7',
  },
  {
    name: 'settlement receipt with null fee fields and multiple transaction hashes',
    receipt: {
      receiptNumber: 'SB-S-ABC123-DEF456',
      kind: 'settlement',
      paymentEventId: null,
      invoiceId: 'aaaaaaaa-bbbb-cccc-dddd-eeeeeeeeeeee',
      amount: 2400,
      relayFee: null,
      netAmount: null,
      invoiceAmount: 2400,
      currency: 'USDT',
      paidAt: '2026-12-18T10:00:00.1234567Z',
      vaultAddress: '0xabc',
      txHash: null,
      paymentTxHashes: '["0xabc","0xdef"]',
      issuerName: 'Northstar Studio',
      clientName: 'Acme & Co',
      borderColor: null,
    },
    canonical:
      'SB-S-ABC123-DEF456|Settlement||aaaaaaaa-bbbb-cccc-dddd-eeeeeeeeeeee|2400.00|null|null|2400.00|USDT|2026-12-18T10:00:00.1234567+00:00|0xabc||["0xabc","0xdef"]|Northstar Studio|Acme & Co|',
    digest: 'ddbc61a25d6cbcca7b598a65d1987b9d24b92a7f6f8bd648c1ed67d23b7a5806',
  },
];

for (const testCase of cases) {
  const canonical = buildReceiptHashInput(testCase.receipt);
  assert.equal(canonical, testCase.canonical, `${testCase.name}: canonical input`);
  assert.equal(
    await sha256Hex(canonical),
    testCase.digest,
    `${testCase.name}: digest`,
  );
  console.log(`✓ ${testCase.name}`);
}
