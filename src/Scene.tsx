import React, { useEffect, useState } from "react";

/**
 * The backdrop behind the lantern, following the Mac's clock (prototyped
 * 2026-12-07): clay by day, deeper at dusk, dark with stars at night, and a
 * moon after midnight. Clouds drift slowly in every phase.
 */

export type TimeOfDay = "day" | "dusk" | "night" | "late";

const BG: Record<TimeOfDay, string> = { day: "#D97757", dusk: "#B9573A", night: "#5C2E22", late: "#3E2019" };
const CLOUD: Record<TimeOfDay, string> = { day: "#E8977A", dusk: "#D07656", night: "#74402F", late: "#55302A" };

const phase = (h: number): TimeOfDay => (h < 7 ? "late" : h < 17 ? "day" : h < 20 ? "dusk" : "night");

export const useTimeOfDay = (): TimeOfDay => {
  const [tod, setTod] = useState(() => phase(new Date().getHours()));
  useEffect(() => {
    const iv = setInterval(() => setTod(phase(new Date().getHours())), 60_000);
    return () => clearInterval(iv);
  }, []);
  return tod;
};

const STARS: [number, number][] = [
  [60, 50], [150, 96], [230, 30], [400, 44], [520, 70], [560, 150], [90, 160], [330, 90],
];

const Scene: React.FC<{ tod: TimeOfDay }> = ({ tod }) => (
  <svg
    className="absolute inset-0"
    width="800"
    height="480"
    viewBox="0 0 600 360"
    preserveAspectRatio="xMidYMid slice"
    aria-hidden="true"
    style={{ background: BG[tod] }}
  >
    {(tod === "night" || tod === "late") &&
      STARS.map(([x, y], i) => (
        <circle
          key={i}
          className="twinkle"
          cx={x}
          cy={y}
          r={i % 3 ? 2 : 2.6}
          fill="#FAF9F5"
          style={{ animationDelay: `${(i * 0.37) % 2.8}s` }}
        />
      ))}
    {tod === "late" && <path d="M500 40 a30 30 0 1 0 26 48 a25 25 0 1 1 -26 -48Z" fill="#FAF9F5" />}
    <g className="cloud-drift" fill={CLOUD[tod]}>
      <ellipse cx="110" cy="80" rx="54" ry="20" />
      <ellipse cx="140" cy="68" rx="34" ry="22" />
      <ellipse cx="440" cy="110" rx="62" ry="20" />
      <ellipse cx="472" cy="96" rx="36" ry="22" />
      <ellipse cx="300" cy="46" rx="40" ry="14" />
    </g>
  </svg>
);

export default Scene;
