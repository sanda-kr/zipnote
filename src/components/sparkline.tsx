export function Sparkline({
  points,
  wide = false,
}: {
  points: number[];
  wide?: boolean;
}) {
  if (points.length < 2) return null;
  const min = Math.min(...points),
    span = Math.max(...points) - min || 1;
  const width = wide ? 420 : 145,
    height = wide ? 140 : 44;
  const coords = points
    .map(
      (point, index) =>
        `${(index * width) / (points.length - 1)},${height - 8 - ((point - min) / span) * (height - 16)}`,
    )
    .join(" ");
  return (
    <svg
      viewBox={`0 0 ${width} ${height}`}
      className={wide ? "wide-chart" : "sparkline"}
      role="img"
      aria-label="서비스 설명용 가상 가격 흐름"
    >
      {wide &&
        [0.2, 0.5, 0.8].map((y) => (
          <line
            key={y}
            x1="0"
            x2={width}
            y1={height * y}
            y2={height * y}
            stroke="#e9ede8"
            strokeDasharray="3 5"
          />
        ))}
      <polyline
        points={coords}
        fill="none"
        stroke="currentColor"
        strokeWidth={wide ? 2.5 : 2}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <circle
        cx={width}
        cy={height - 8 - ((points.at(-1)! - min) / span) * (height - 16)}
        r={wide ? 3.5 : 3}
        fill="currentColor"
      />
    </svg>
  );
}
