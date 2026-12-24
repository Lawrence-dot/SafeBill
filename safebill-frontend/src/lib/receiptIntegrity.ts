import type { Receipt } from '../api/receipts';

export type ReceiptIntegrityStatus = 'verified' | 'mismatch' | 'missing';

export interface ReceiptIntegrityResult {
  status: ReceiptIntegrityStatus;
  /** SHA-256 digest of the core receipt fields, as computed in this browser. */
  computedHash: string | null;
  /** The digest returned with the receipt by the API. */
  recordedHash: string | null;
  checkedAt: Date;
  /**
   * The API computes its fingerprint using the server's current culture.
   * Most deployments use a period, but a comma decimal separator is also
   * accepted so a locale change on the server does not break verification.
   */
  matchedDecimalSeparator: '.' | ',' | null;
}

/**
 * Mirrors ReceiptService.ComputeHash on the API, which is the source of truth
 * for this format. Keep this function in sync if the backend payload changes.
 *
 * C# formats each decimal with "F2", nullable values with the literal "null",
 * and DateTimeOffset with "O" (seven fractional digits plus an offset).
 *
 * The API returns `kind` in lowercase for display, but the backend hashes the
 * enum value before mapping it (`Payment`, `Settlement`). Preserve that casing
 * here — it is part of the canonical input.
 */
export function buildReceiptHashInput(
  receipt: Receipt,
  decimalSeparator: '.' | ',' = '.',
): string {
  const decimal = (value: number) =>
    formatFixed2(value, decimalSeparator);

  const optionalDecimal = (value: number | null) =>
    value === null ? 'null' : decimal(value);

  return [
    receipt.receiptNumber,
    csharpEnumName(receipt.kind),
    lowercaseGuid(receipt.paymentEventId) ?? '',
    lowercaseGuid(receipt.invoiceId),
    decimal(receipt.amount),
    optionalDecimal(receipt.relayFee),
    optionalDecimal(receipt.netAmount),
    decimal(receipt.invoiceAmount),
    receipt.currency,
    formatDotNetRoundTrip(receipt.paidAt),
    receipt.vaultAddress,
    receipt.txHash ?? '',
    receipt.paymentTxHashes ?? '',
    receipt.issuerName,
    receipt.clientName,
    receipt.borderColor ?? '',
  ].join('|');
}

function csharpEnumName(kind: string): string {
  return `${kind.charAt(0).toUpperCase()}${kind.slice(1).toLowerCase()}`;
}

export async function verifyReceiptIntegrity(
  receipt: Receipt,
): Promise<ReceiptIntegrityResult> {
  const checkedAt = new Date();
  const recordedHash = normalizeHash(receipt.contentHash);

  if (!recordedHash) {
    return {
      status: 'missing',
      computedHash: null,
      recordedHash: null,
      checkedAt,
      matchedDecimalSeparator: null,
    };
  }

  let firstComputedHash: string | null = null;

  for (const separator of ['.', ','] as const) {
    const computedHash = await sha256Hex(
      buildReceiptHashInput(receipt, separator),
    );
    firstComputedHash ??= computedHash;

    if (computedHash === recordedHash) {
      return {
        status: 'verified',
        computedHash,
        recordedHash,
        checkedAt,
        matchedDecimalSeparator: separator,
      };
    }
  }

  return {
    status: 'mismatch',
    computedHash: firstComputedHash,
    recordedHash,
    checkedAt,
    matchedDecimalSeparator: null,
  };
}

export async function sha256Hex(input: string): Promise<string> {
  if (!globalThis.crypto?.subtle) {
    throw new Error('This browser does not expose the Web Crypto API.');
  }

  const bytes = new TextEncoder().encode(input);
  const digest = await globalThis.crypto.subtle.digest('SHA-256', bytes);

  return Array.from(new Uint8Array(digest))
    .map((byte) => byte.toString(16).padStart(2, '0'))
    .join('');
}

function lowercaseGuid(value: string | null): string | null {
  return value === null ? null : value.toLowerCase();
}

function normalizeHash(value: string | null): string | null {
  if (!value) return null;

  const normalized = value
    .trim()
    .toLowerCase()
    .replace(/^sha256:/, '');

  return normalized === '' ? null : normalized;
}

function formatFixed2(
  value: number,
  decimalSeparator: '.' | ',',
): string {
  if (!Number.isFinite(value)) return String(value);

  const absolute = Math.abs(value);
  const rounded = Math.round((absolute + Number.EPSILON) * 100) / 100;
  const fixed = rounded.toFixed(2);

  return `${value < 0 ? '-' : ''}${fixed.replace('.', decimalSeparator)}`;
}

/**
 * C# DateTimeOffset.ToString("O") emits seven fractional digits and an explicit
 * offset. The API usually sends UTC ("Z" or "+00:00"), but preserving another
 * offset here keeps the check accurate for any DateTimeOffset value.
 */
export function formatDotNetRoundTrip(value: string): string {
  const match = value.match(
    /^(\d{4}-\d{2}-\d{2})[T ](\d{2}:\d{2}:\d{2})(?:\.(\d+))?(Z|[+-]\d{2}:\d{2})?$/,
  );

  if (match) {
    const [, date, time, fraction = '', suppliedOffset] = match;
    const offset = suppliedOffset === 'Z' || !suppliedOffset
      ? '+00:00'
      : suppliedOffset;
    const sevenDigits = (fraction + '0000000').slice(0, 7);

    return `${date}T${time}.${sevenDigits}${offset}`;
  }

  // Fallback for any ISO-8601 form that Date can still parse.
  const parsed = new Date(value);
  if (Number.isNaN(parsed.getTime())) return value;

  return parsed
    .toISOString()
    .replace(/\.(\d{3})Z$/, '.$10000+00:00');
}
