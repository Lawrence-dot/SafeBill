import { normalizeFooterDesign } from '../../lib/receiptFooterDesigns';

interface Props {
  design: string | null | undefined;
  color: string;
  className?: string;
}

/**
 * Decorative footer artwork. Keep these paths in sync with BuildFooterSvg in
 * ReceiptPdfService so the web receipt, PDF, and print all carry the same mark.
 */
export function ReceiptFooterArt({ design, color, className = '' }: Props) {
  const normalized = normalizeFooterDesign(design);
  if (normalized === 'none') return null;

  const shared = {
    fill: 'none',
    stroke: 'currentColor',
    strokeLinecap: 'round' as const,
    strokeLinejoin: 'round' as const,
  };

  return (
    <svg
      viewBox="0 0 320 24"
      preserveAspectRatio="none"
      aria-hidden="true"
      focusable="false"
      className={`receipt-footer-art ${className}`}
      style={{ color }}
    >
      {normalized === 'wave' && (
        <>
          <path
            d="M0 16C30 3 60 3 90 16S150 29 180 16S240 3 270 16S305 25 320 13"
            {...shared}
            strokeWidth="2"
            opacity=".9"
          />
          <path
            d="M0 21C35 9 70 9 105 21S175 33 210 21S275 9 320 20"
            {...shared}
            strokeWidth="1.2"
            opacity=".4"
          />
        </>
      )}

      {normalized === 'arch' && (
        <>
          <path
            d="M24 24C70 2 250 2 296 24"
            {...shared}
            strokeWidth="2"
            opacity=".9"
          />
          <path
            d="M96 24C121 9 199 9 224 24"
            {...shared}
            strokeWidth="1.2"
            opacity=".45"
          />
          <circle cx="160" cy="20" r="2.2" fill="currentColor" />
        </>
      )}

      {normalized === 'dots' &&
        [0, 1, 2].flatMap((row) => {
          const y = 6 + row * 8;
          const radius = row === 1 ? 1.6 : 1.1;
          const opacity = row === 1 ? 0.85 : row === 0 ? 0.55 : 0.28;
          const offset = row === 1 ? 16 : 8;
          const dots = [];

          for (let x = offset; x <= 320 - offset; x += 16) {
            dots.push(
              <circle
                key={`${row}-${x}`}
                cx={x}
                cy={y}
                r={radius}
                fill="currentColor"
                opacity={opacity}
              />,
            );
          }

          return dots;
        })}

      {normalized === 'steps' && (
        <>
          <path
            d="M0 22H32V17H64V12H96V7H128V2H192V7H224V12H256V17H288V22H320"
            {...shared}
            strokeWidth="2"
            opacity=".9"
          />
          <path
            d="M0 12H64V7H128V12H192V7H256V12H320"
            {...shared}
            strokeWidth="1.2"
            opacity=".4"
          />
        </>
      )}

      {normalized === 'hatch' &&
        Array.from({ length: Math.ceil(344 / 12) }, (_, index) => {
          const x = -12 + index * 12;
          return (
            <path
              key={x}
              d={`M${x} 24L${x + 12} 0`}
              {...shared}
              strokeWidth="1.2"
              opacity={index % 3 === 0 ? 0.7 : 0.3}
            />
          );
        })}
    </svg>
  );
}
