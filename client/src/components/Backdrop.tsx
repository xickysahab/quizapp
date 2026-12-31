// Thin lines from the site: rings that echo the arc of the logo, and slow waves.
const rings = [250, 330, 420, 520, 640];
const waves = Array.from({ length: 7 }, (_, i) => {
  const y = 330 + i * 52;
  const lift = 70 + i * 12;
  return `M-40 ${y}C260 ${y - lift} 520 ${y + lift} 840 ${y - i * 12}S1380 ${y - lift * 1.6} 1660 ${y - lift}`;
});

export default function Backdrop() {
  return (
    <div className="backdrop" aria-hidden="true">
      <svg viewBox="0 0 1600 900" preserveAspectRatio="xMidYMid slice">
        {rings.map((r, i) => (
          <circle key={r} cx="1250" cy="60" r={r} strokeWidth={i === 1 ? 4 : 1.3} opacity={0.17 - i * 0.025} />
        ))}
        {waves.map((d, i) => (
          <path key={d} d={d} strokeWidth="1.1" opacity={0.2 - i * 0.02} />
        ))}
      </svg>
    </div>
  );
}
