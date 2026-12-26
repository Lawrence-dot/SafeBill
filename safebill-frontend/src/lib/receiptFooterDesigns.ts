export const RECEIPT_FOOTER_DESIGNS = [
  { id: 'none', label: 'None', hint: 'No footer artwork' },
  { id: 'wave', label: 'Wave', hint: 'Two flowing lines' },
  { id: 'arch', label: 'Arch', hint: 'Concentric gateway' },
  { id: 'dots', label: 'Dots', hint: 'Three dot rows' },
  { id: 'steps', label: 'Steps', hint: 'Geometric staircase' },
  { id: 'hatch', label: 'Hatch', hint: 'Fine diagonal lines' },
] as const;

export type ReceiptFooterDesign =
  (typeof RECEIPT_FOOTER_DESIGNS)[number]['id'];

export function normalizeFooterDesign(
  value: string | null | undefined,
): ReceiptFooterDesign {
  return RECEIPT_FOOTER_DESIGNS.some((design) => design.id === value)
    ? (value as ReceiptFooterDesign)
    : 'none';
}
