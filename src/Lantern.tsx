import React, { useEffect, useState } from "react";

/**
 * The lantern companion (picked 2026-12-07 from three drawn characters:
 * pebble, lantern, sprout). An original character: ink body, cream eyes and
 * clay cheeks straight on it, no face panel (2026-12-07, chosen over a white
 * face panel). SVG, so it stays sharp and animates without image files.
 *
 * Moods (prototyped 2026-12-07; the separate "asking" look with brows was
 * dropped, asking took over the fidget that was drawn for "waiting 30m+"):
 *   hop     a session just finished: one jump, happy eyes, smile
 *   asking  shifts foot to foot and looks toward you; antenna light yellow
 *   asleep  nothing waiting: eyes shut, no feet, slow breathing
 *   pet     tapped: squish, happy eyes, a heart floats up
 *   stir    dial turned while asleep: one eye opens, a wobble
 *   yawn    after midnight, now and then while awake
 *   drowsy  time without a break (2026-12-07): 1 = lids lower (1h),
 *           2 = droopy and yawning (2h), 3 = nodding off (3h)
 * The antenna light is always fully opaque, no halo (2026-12-07).
 *
 * One clock drives everything, ticking only while something moves. Blink is a
 * swap between eye shapes, never a fade (an eyelid has no in-between). The
 * antenna sways on its own hinge inside the body's motion, so it hangs.
 */

export const CLAY = "#D97757";
const INK = "#141413";
const CREAM = "#FAF9F5";
const ASK_LIGHT = "#FAC775"; // orange vanished on the clay background, so asking is yellow

const HOP_S = 0.7;
const HAPPY_S = 2.2;
const PET_S = 1.1;
const STIR_S = 1.6;
const YAWN_S = 1.4;

type Props = {
  talking: boolean;
  asking: boolean;
  asleep?: boolean;
  /** performance.now() of the last finish / pet / dial stir; 0 = never. */
  hopAt?: number;
  petAt?: number;
  stirAt?: number;
  /** After midnight: yawns now and then while awake. */
  late?: boolean;
  /** 0-3, from time without a break: lids lower, yawns, nods off. */
  drowsy?: 0 | 1 | 2 | 3;
  size?: number;
};

const since = (at: number | undefined, now: number) => (at ? (now - at) / 1000 : Infinity);

const Lantern: React.FC<Props> = ({
  talking,
  asking,
  asleep = false,
  hopAt,
  petAt,
  stirAt,
  late = false,
  drowsy = 0,
  size = 230,
}) => {
  const [now, setNow] = useState(() => performance.now());
  const [blinkUntil, setBlinkUntil] = useState(0);
  const [yawnAt, setYawnAt] = useState(0);

  const hopE = since(hopAt, now);
  const petE = since(petAt, now);
  const stirE = since(stirAt, now);
  const yawnE = since(yawnAt, now);

  const moving =
    talking ||
    (asking && !asleep) ||
    asleep ||
    drowsy >= 3 ||
    hopE < HAPPY_S ||
    petE < PET_S ||
    stirE < STIR_S ||
    yawnE < YAWN_S;

  // The clock: ~30 fps while anything moves, idle otherwise.
  useEffect(() => {
    if (!moving) return;
    const iv = setInterval(() => setNow(performance.now()), 33);
    return () => clearInterval(iv);
  }, [moving]);
  // Restart the clock the moment a trigger arrives.
  useEffect(() => setNow(performance.now()), [hopAt, petAt, stirAt]);

  // Blink every 3 to 6 seconds while awake.
  useEffect(() => {
    if (asleep) return;
    let timer: ReturnType<typeof setTimeout>;
    const schedule = () => {
      timer = setTimeout(() => {
        setBlinkUntil(performance.now() + 120);
        setNow(performance.now());
        timer = setTimeout(() => {
          setNow(performance.now());
          schedule();
        }, 130);
      }, 3000 + Math.random() * 3000);
    };
    schedule();
    return () => clearTimeout(timer);
  }, [asleep]);

  // A yawn every 20 to 40 seconds while awake, after midnight or once drowsy.
  const yawny = (late || drowsy >= 2) && !asleep;
  useEffect(() => {
    if (!yawny) return;
    let timer: ReturnType<typeof setTimeout>;
    const schedule = () => {
      timer = setTimeout(() => {
        setYawnAt(performance.now());
        schedule();
      }, 20000 + Math.random() * 20000);
    };
    schedule();
    return () => clearTimeout(timer);
  }, [yawny]);

  const s = now / 1000;
  let dx = 0;
  let dy = 0;
  let rot = 0;
  let squash = 1;
  let sway = 0;
  let eyes: "open" | "shut" | "happy" | "one" = "open";
  let mouth: "line" | "open" | "smile" | "yawn" = "line";
  let look = 0;
  const lid = asleep ? 0 : [0, 7, 11, 14][drowsy];

  if (talking) {
    dy = Math.sin(s * 14) * 3;
    sway = Math.sin(s * 10) * 9;
    mouth = Math.floor(s * 14) % 3 !== 0 ? "open" : "line";
  }
  if (asking && !asleep) {
    const c = s % 3;
    if (c < 1.2) {
      rot = Math.sin((c / 1.2) * Math.PI * 2) * 5;
      dx = Math.sin((c / 1.2) * Math.PI * 2) * 4;
    }
    look = 2;
  }
  if (hopE < HAPPY_S) {
    if (hopE < HOP_S) {
      dy = -Math.sin((hopE / HOP_S) * Math.PI) * 34;
      sway = Math.sin(hopE * 12) * 8;
    }
    eyes = "happy";
    if (!talking) mouth = "smile";
  }
  if (drowsy >= 3 && !asleep) {
    const c = s % 5;
    if (c < 1.6) rot = Math.sin((c / 1.6) * Math.PI) * 10; // nodding off
  }
  if (asleep) {
    eyes = "shut";
    squash = 1 + Math.sin(s * 1.75) * 0.025;
    if (stirE < STIR_S) {
      eyes = stirE < 1.2 ? "one" : "shut";
      rot = Math.sin(stirE * 8) * 3 * (1 - stirE / STIR_S);
    }
  }
  if (petE < PET_S) {
    if (petE < 0.25) squash = 1 - 0.12 * Math.sin((petE / 0.25) * Math.PI);
    rot += Math.sin(petE * 14) * 4 * (1 - petE / PET_S);
    eyes = "happy";
    mouth = "smile";
  }
  if (yawnE < YAWN_S) {
    eyes = "shut";
    mouth = "yawn";
  }
  if (eyes === "open" && now < blinkUntil) eyes = "shut";

  const rosy = petE < PET_S || hopE < HAPPY_S;
  const shadowRx = 44 * (1 - Math.min(-dy, 34) / 80);
  const sx = 2 - squash;

  return (
    <svg width={size} height={(size * 200) / 170} viewBox="0 0 170 200" aria-hidden="true" overflow="visible">
      <ellipse cx="85" cy="186" rx={shadowRx.toFixed(1)} ry="7" fill="#000" opacity="0.18" />
      <g
        transform={`translate(${dx.toFixed(1)} ${dy.toFixed(1)}) rotate(${rot.toFixed(1)} 85 182) translate(85 182) scale(${sx.toFixed(3)} ${squash.toFixed(3)}) translate(-85 -182)`}
      >
        <g transform={`rotate(${sway.toFixed(1)} 85 60)`}>
          <line x1="85" y1="60" x2="85" y2="26" stroke={INK} strokeWidth="5" strokeLinecap="round" />
          <circle cx="85" cy="22" r="9" fill={asking ? ASK_LIGHT : CREAM} />
        </g>
        <rect x="28" y="58" width="114" height="112" rx="36" fill={INK} />

        {eyes === "open" && (
          <>
            <rect x="58" y={92 + look + lid} width="14" height={22 - lid} rx={Math.min(7, (22 - lid) / 2)} fill={CREAM} />
            <rect x="98" y={92 + look + lid} width="14" height={22 - lid} rx={Math.min(7, (22 - lid) / 2)} fill={CREAM} />
          </>
        )}
        {eyes === "shut" && (
          <>
            <rect x="56" y="101" width="18" height="5" rx="2.5" fill={CREAM} />
            <rect x="96" y="101" width="18" height="5" rx="2.5" fill={CREAM} />
          </>
        )}
        {eyes === "happy" && (
          <>
            <path d="M56 106 Q65 92 74 106" stroke={CREAM} strokeWidth="5" fill="none" strokeLinecap="round" />
            <path d="M96 106 Q105 92 114 106" stroke={CREAM} strokeWidth="5" fill="none" strokeLinecap="round" />
          </>
        )}
        {eyes === "one" && (
          <>
            <rect x="56" y="101" width="18" height="5" rx="2.5" fill={CREAM} />
            <rect x="99" y="96" width="12" height="14" rx="6" fill={CREAM} />
          </>
        )}

        <ellipse cx="50" cy="122" rx="8" ry="5" fill={CLAY} opacity={rosy ? 0.95 : 0.6} />
        <ellipse cx="120" cy="122" rx="8" ry="5" fill={CLAY} opacity={rosy ? 0.95 : 0.6} />

        {mouth === "line" && <rect x="77" y="126" width="16" height="5" rx="2.5" fill={CREAM} />}
        {mouth === "open" && <rect x="77" y="121" width="16" height="13" rx="6.5" fill={CREAM} />}
        {mouth === "smile" && (
          <path d="M76 124 Q85 134 94 124" stroke={CREAM} strokeWidth="4.5" fill="none" strokeLinecap="round" />
        )}
        {mouth === "yawn" && (
          <ellipse
            cx="85"
            cy="130"
            rx="9"
            ry={(4 + 9 * Math.sin(Math.min(yawnE / YAWN_S, 1) * Math.PI)).toFixed(1)}
            fill={CREAM}
          />
        )}

        {/* Asleep: no feet (2026-12-07, after three posed sleeps kept misplacing them). */}
        {!asleep && (
          <>
            <rect x="46" y={168 - (asking && rot > 0 ? 4 : 0)} width="20" height="14" rx="6" fill={INK} />
            <rect x="104" y={168 - (asking && rot < 0 ? 4 : 0)} width="20" height="14" rx="6" fill={INK} />
          </>
        )}
      </g>

      {petE < PET_S && (
        <path
          transform={`translate(150 ${(40 - petE * 50).toFixed(1)}) scale(1.4)`}
          opacity={(1 - petE / PET_S).toFixed(2)}
          d="M0 4 C0 -2 8 -2 8 4 C8 9 0 13 0 13 C0 13 -8 9 -8 4 C-8 -2 0 -2 0 4Z"
          fill={CREAM}
        />
      )}
    </svg>
  );
};

export default Lantern;
