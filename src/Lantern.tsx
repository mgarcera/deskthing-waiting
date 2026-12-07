import React, { useEffect, useState } from "react";

/**
 * The lantern companion (picked 2026-12-07 from three drawn characters:
 * pebble, lantern, sprout). An original character, drawn as an ink body with
 * cream eyes and clay cheeks straight on it, no face panel, for the clay
 * background (2026-12-07: white face panel first, then this "no panel" variant
 * chosen over it). SVG, so it stays sharp and animates without image files.
 *
 * Motion is driven by props, not a loop: it talks only while `talking` is
 * true, then rests and blinks. Blink is a swap between two eye shapes, never
 * a fade (an eyelid has no in-between). The antenna sways on its own hinge at
 * the base of the stalk, inside the body's bob, so it hangs rather than sticks.
 */

export const CLAY = "#D97757";
const INK = "#141413";
const CREAM = "#FAF9F5";
const ASK_LIGHT = "#FAC775"; // orange vanished on the clay background, so asking glows yellow
const SHADOW = "#B8613F";

type Props = {
  /** Mouth moves, body bobs, antenna sways. */
  talking: boolean;
  /** Antenna light: glowing yellow when a session is asking, cream when it finished. */
  asking: boolean;
  /** Eyes closed, no blinking: nothing is waiting. */
  asleep?: boolean;
  size?: number;
};

const Lantern: React.FC<Props> = ({ talking, asking, asleep = false, size = 250 }) => {
  const [t, setT] = useState(0);
  const [blinking, setBlinking] = useState(false);
  const [glow, setGlow] = useState(0);

  // Talking tick: drives mouth, bob and sway together, so they stay in step.
  useEffect(() => {
    if (!talking) {
      setT(0);
      return;
    }
    const iv = setInterval(() => setT((n) => n + 1), 70);
    return () => clearInterval(iv);
  }, [talking]);

  // Blink every 3 to 6 seconds while awake.
  useEffect(() => {
    if (asleep) return;
    let timer: ReturnType<typeof setTimeout>;
    const schedule = () => {
      timer = setTimeout(() => {
        setBlinking(true);
        timer = setTimeout(() => {
          setBlinking(false);
          schedule();
        }, 120);
      }, 3000 + Math.random() * 3000);
    };
    schedule();
    return () => clearTimeout(timer);
  }, [asleep]);

  // Slow pulse on the antenna light while asking.
  useEffect(() => {
    if (!asking) return;
    const iv = setInterval(() => setGlow((g) => g + 1), 80);
    return () => clearInterval(iv);
  }, [asking]);

  const mouthOpen = talking && t % 3 !== 0;
  const bob = talking ? Math.sin(t / 2.2) * 3 : 0;
  const sway = talking ? Math.sin(t / 3) * 9 : 0;
  const eyesShut = asleep || blinking;
  const glowOpacity = 0.25 + Math.abs(Math.sin(glow * 0.12)) * 0.4;

  return (
    <svg width={size} height={(size * 200) / 170} viewBox="0 0 170 200" aria-hidden="true">
      <ellipse cx="85" cy="186" rx="44" ry="7" fill={SHADOW} />
      <g transform={`translate(0 ${bob.toFixed(1)})`}>
        <g transform={`rotate(${sway.toFixed(1)} 85 60)`}>
          <line x1="85" y1="60" x2="85" y2="26" stroke={INK} strokeWidth="5" strokeLinecap="round" />
          {asking && <circle cx="85" cy="22" r="15" fill={ASK_LIGHT} opacity={glowOpacity} />}
          <circle cx="85" cy="22" r="9" fill={asking ? ASK_LIGHT : CREAM} opacity={asleep ? 0.55 : 1} />
        </g>
        <rect x="28" y="58" width="114" height="112" rx="36" fill={INK} />
        {eyesShut ? (
          <>
            <rect x="56" y="101" width="18" height="5" rx="2.5" fill={CREAM} />
            <rect x="96" y="101" width="18" height="5" rx="2.5" fill={CREAM} />
          </>
        ) : (
          <>
            <rect x="58" y="92" width="14" height="22" rx="7" fill={CREAM} />
            <rect x="98" y="92" width="14" height="22" rx="7" fill={CREAM} />
          </>
        )}
        <ellipse cx="50" cy="122" rx="8" ry="5" fill={CLAY} opacity="0.6" />
        <ellipse cx="120" cy="122" rx="8" ry="5" fill={CLAY} opacity="0.6" />
        {mouthOpen ? (
          <rect x="77" y="121" width="16" height="13" rx="6.5" fill={CREAM} />
        ) : (
          <rect x="77" y="126" width="16" height="5" rx="2.5" fill={CREAM} />
        )}
        {/* Asleep: no feet (2026-12-07, after three posed sleeps kept misplacing them). */}
        {!asleep && (
          <>
            <rect x="46" y="168" width="20" height="14" rx="6" fill={INK} />
            <rect x="104" y="168" width="20" height="14" rx="6" fill={INK} />
          </>
        )}
      </g>
    </svg>
  );
};

export default Lantern;
