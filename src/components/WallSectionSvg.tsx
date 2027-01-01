interface WallSectionSvgProps {
  description: string;
  members: number;
  plyWidthIn?: number;
}

function inferPlyWidthIn(description: string, members: number): number {
  const upper = description.toUpperCase();
  if (upper.includes('PSL') && upper.includes('5 1/4')) return 5.25;
  if (upper.includes('PSL') && upper.includes('3 1/2')) return 3.5;
  if (upper.includes('LVL') || upper.includes('1 3/4')) return 1.75;
  if (upper.includes('2X')) return 1.5;
  return members === 1 ? 3.5 : 1.5;
}

function formatIn(val: number): string {
  const rounded = Math.round(val * 100) / 100;
  return `${rounded}"`;
}

export function WallSectionSvg({ description, members, plyWidthIn }: WallSectionSvgProps) {
  const wallDepthIn = 5.5;
  const actualPlyW = plyWidthIn ?? inferPlyWidthIn(description, members);
  const totalHeaderW = Math.min(wallDepthIn, members * actualPlyW);
  const cavityW = Math.max(0, wallDepthIn - totalHeaderW);

  // Drawing geometry inside SVG viewBox
  const wallX = 24;
  const wallY = 16;
  const wallPxW = 220;
  const wallPxH = 38;
  const pxPerIn = wallPxW / wallDepthIn;
  const plyPxW = actualPlyW * pxPerIn;
  const headerTotalPxW = Math.min(wallPxW, members * plyPxW);
  const cavityPxW = Math.max(0, wallPxW - headerTotalPxW);

  return (
    <div className="wall-section-card" aria-label={`2x6 wall cross-section: ${formatIn(cavityW)} insulation cavity`}>
      <div className="wall-section-head">
        <span>2×6 Wall Section (Plan Cut)</span>
        <span className="mono wall-section-badge">
          {cavityW > 0.05 ? `${formatIn(cavityW)} cavity` : 'Full width'}
        </span>
      </div>
      <svg
        viewBox="0 0 268 74"
        width="100%"
        height="74"
        role="img"
        aria-label={`${members} ply header (${formatIn(totalHeaderW)}) inside 5.5 inch wall leaving ${formatIn(cavityW)} insulation cavity`}
      >
        {/* Exterior / Interior drywall ticks */}
        <rect x={wallX - 6} y={wallY} width="6" height={wallPxH} fill="#cbd5e1" rx="1" />
        <rect x={wallX + wallPxW} y={wallY} width="6" height={wallPxH} fill="#cbd5e1" rx="1" />

        {/* Wall cavity background */}
        <rect
          x={wallX}
          y={wallY}
          width={wallPxW}
          height={wallPxH}
          fill="#f8f7f4"
          stroke="#94a3b8"
          strokeWidth="1.2"
        />

        {/* Remaining insulation cavity */}
        {cavityPxW > 2 && (
          <g>
            <rect
              x={wallX + headerTotalPxW}
              y={wallY + 1}
              width={cavityPxW - 1}
              height={wallPxH - 2}
              fill="#e0f2fe"
            />
            {cavityPxW > 34 && (
              <text
                x={wallX + headerTotalPxW + cavityPxW / 2}
                y={wallY + wallPxH / 2 + 3.5}
                textAnchor="middle"
                fontSize="9"
                fontWeight="600"
                fill="#0369a1"
                fontFamily="Inter, sans-serif"
              >
                Insul.
              </text>
            )}
          </g>
        )}

        {/* Header plies */}
        {Array.from({ length: members }).map((_, idx) => {
          const px = wallX + idx * plyPxW;
          const w = Math.max(4, Math.min(plyPxW, wallX + wallPxW - px));
          return (
            <g key={idx}>
              <rect
                x={px + 0.5}
                y={wallY + 1}
                width={w - 1}
                height={wallPxH - 2}
                fill="#fef3c7"
                stroke="#b45309"
                strokeWidth="1.1"
              />
              <line
                x1={px + 2}
                y1={wallY + 3}
                x2={px + w - 2}
                y2={wallY + wallPxH - 3}
                stroke="rgba(180,83,9,0.28)"
                strokeWidth="1"
              />
            </g>
          );
        })}

        {/* Dimension labels */}
        <line x1={wallX} y1={63} x2={wallX + wallPxW} y2={63} stroke="#64748b" strokeWidth="1" />
        <line x1={wallX} y1={59} x2={wallX} y2={67} stroke="#64748b" strokeWidth="1" />
        <line
          x1={wallX + wallPxW}
          y1={59}
          x2={wallX + wallPxW}
          y2={67}
          stroke="#64748b"
          strokeWidth="1"
        />
        <text
          x={wallX + wallPxW / 2}
          y={72}
          textAnchor="middle"
          fontSize="9"
          fontWeight="600"
          fill="#475569"
          fontFamily="JetBrains Mono, monospace"
        >
          5.5&quot; wall ({formatIn(totalHeaderW)} hdr · {formatIn(cavityW)} insul.)
        </text>

        <text
          x={wallX + headerTotalPxW / 2}
          y={11}
          textAnchor="middle"
          fontSize="8.5"
          fontWeight="600"
          fill="#92400e"
          fontFamily="Inter, sans-serif"
        >
          {members}× ply
        </text>
      </svg>
    </div>
  );
}
