/** Original illustrations for ranges that do not have photography yet. */
export function Art({ kind }: { kind: "threads" | "weave" }) {
  if (kind === "weave") {
    return (
      <svg viewBox="0 0 400 300" preserveAspectRatio="xMidYMid slice" className="h-full w-full" aria-hidden>
        <defs>
          <pattern id="weave" width="14" height="14" patternUnits="userSpaceOnUse">
            <rect width="14" height="14" fill="#17233a" />
            <rect x="1" y="1" width="5" height="12" rx="2" fill="#24344f" />
            <rect x="8" y="1" width="5" height="12" rx="2" fill="#1f2d47" transform="rotate(90 10.500 7)" />
          </pattern>
        </defs>
        <rect width="400" height="300" fill="url(#weave)" />
        <g transform="rotate(-8 200 150)">
          <rect x="85" y="95" width="230" height="110" rx="6" fill="#efe9dc" />
          <rect x="97" y="107" width="206" height="86" rx="3" fill="none" stroke="#d2a80c" strokeWidth="2.500" strokeDasharray="9 6" />
          <text x="200" y="158" textAnchor="middle" fontSize="34" fontFamily="Georgia, serif" fill="#1b1918" letterSpacing="6">YOURS</text>
          <text x="200" y="180" textAnchor="middle" fontSize="11" fill="#2f6f66" letterSpacing="4">WOVEN LABEL</text>
        </g>
      </svg>
    );
  }
  const spools = [["#2b4a7c", 70], ["#d2a80c", 160], ["#2f6f66", 250], ["#a8432b", 340]] as const;
  return (
    <svg viewBox="0 0 400 300" preserveAspectRatio="xMidYMid slice" className="h-full w-full" aria-hidden>
      <rect width="400" height="300" fill="#efe9dc" />
      <path d="M0 210 C 80 184, 120 240, 210 214 S 340 184, 400 216" fill="none" stroke="#2b4a7c" strokeWidth="2" />
      {spools.map(([colour, x]) => (
        <g key={x} transform={`translate(${x - 30} 34)`}>
          <path d="M8 14 H52 L60 150 H0 Z" fill={colour} />
          {Array.from({ length: 15 }, (_, i) => <path key={i} d={`M${7 - i * 0.45} ${26 + i * 8} L${53 + i * 0.45} ${20 + i * 8}`} stroke="#fff" strokeOpacity="0.220" strokeWidth="1.500" />)}
          <rect x="6" y="2" width="48" height="12" rx="3" fill="#1b1918" />
          <rect x="-4" y="150" width="68" height="12" rx="3" fill="#1b1918" />
        </g>
      ))}
    </svg>
  );
}
