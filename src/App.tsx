import React, { useEffect, useRef, useState } from "react";
import { createDeskThing } from "@deskthing/client";
import type { ActivityStats, ToClient, ToServer, WaitingSession } from "./shared";
import Lantern from "./Lantern";
import Scene, { useTimeOfDay } from "./Scene";

const DeskThing = createDeskThing<ToClient, ToServer>();

/**
 * Time with Claude (2026-12-07). Today's total, large, and a bar split by
 * session. "Since a break" was tried and dropped the same night for this
 * simpler screen; the chat display before that was dropped as redundant.
 *
 * Left: the lantern. It sleeps after 15 minutes with no activity, gets sleepier
 * as today's total grows (lids at 2h, yawns at 4h, nodding off at 6h), hops
 * when a session finishes and fidgets while one asks.
 *
 * Controls: turn the dial to step through the bar one session at a time; the
 * caption shows that session's sidebar title and time, and the screen returns
 * to the plain total 5 seconds after the last turn. Tap the lantern to pet it.
 * The dial also stirs it while it sleeps.
 */

const CREAM = "#FAF9F5";
const SOFT = "rgba(250, 249, 245, 0.75)";
const SEGMENT_OPACITY = [1, 0.7, 0.5, 0.35, 0.25];

const fmt = (min: number) => {
  const m = Math.floor(min);
  const h = Math.floor(m / 60);
  return h ? `${h}h ${String(m % 60).padStart(2, "0")}m` : `${m}m`;
};

const drowsiness = (min: number): 0 | 1 | 2 | 3 => (min < 120 ? 0 : min < 240 ? 1 : min < 360 ? 2 : 3);
const HIGHLIGHT_MS = 5000;

const App: React.FC = () => {
  const [sessions, setSessions] = useState<WaitingSession[]>([]);
  const [stats, setStats] = useState<ActivityStats | null>(null);
  const [hopAt, setHopAt] = useState(0);
  const [petAt, setPetAt] = useState(0);
  const [stirAt, setStirAt] = useState(0);
  const [picked, setPicked] = useState<number | null>(null);
  const clearPick = useRef<ReturnType<typeof setTimeout> | null>(null);
  const seen = useRef<Set<string> | null>(null);
  const tod = useTimeOfDay();

  useEffect(() => {
    const offS = DeskThing.on("sessions", (data) => setSessions(data.payload ?? []));
    const offA = DeskThing.on("activity", (data) => data.payload && setStats(data.payload));
    DeskThing.send({ type: "get", request: "sessions" });
    return () => {
      offS();
      offA();
    };
  }, []);

  // A session that finishes while the app is open makes the lantern hop.
  useEffect(() => {
    const keys = sessions.map((s) => `${s.session}:${s.since}`);
    if (!seen.current) {
      seen.current = new Set(keys);
      return;
    }
    const fresh = sessions.find((s) => !seen.current!.has(`${s.session}:${s.since}`));
    keys.forEach((k) => seen.current!.add(k));
    if (fresh?.reason === "done") setHopAt(performance.now());
  }, [sessions]);

  const onBreak = (stats?.sinceBreakMin ?? 0) <= 0; // 15 minutes with no activity
  const asking = sessions.some((s) => s.reason === "asking");
  const today = stats?.todayMin ?? 0;
  const segments = stats?.segments ?? [];
  const drowsy = drowsiness(today);
  const count = segments.length;

  // The dial steps through the sessions; it also stirs the lantern while it sleeps.
  useEffect(() => {
    DeskThing.overrideKeys(["wheel"]);
    const onWheel = (e: WheelEvent) => {
      const d = e.deltaY || e.deltaX;
      if (!d) return;
      if (onBreak) setStirAt(performance.now());
      if (!count) return;
      const step = d > 0 ? 1 : -1;
      setPicked((p) => (p === null ? (step > 0 ? 0 : count - 1) : (p + step + count) % count));
      if (clearPick.current) clearTimeout(clearPick.current);
      clearPick.current = setTimeout(() => setPicked(null), HIGHLIGHT_MS);
    };
    window.addEventListener("wheel", onWheel);
    return () => {
      window.removeEventListener("wheel", onWheel);
      DeskThing.restoreKeys(["wheel"]);
    };
  }, [onBreak, count]);
  useEffect(() => () => {
    if (clearPick.current) clearTimeout(clearPick.current);
  }, []);

  const pick = picked !== null && picked < count ? segments[picked] : null;

  return (
    <div className="relative w-screen h-screen overflow-hidden">
      <Scene tod={tod} />
      <div className="relative w-full h-full flex items-center gap-10 px-12">
        <div className="relative shrink-0" onClick={() => setPetAt(performance.now())}>
          <Lantern
            talking={false}
            asking={asking}
            asleep={onBreak && !asking}
            drowsy={drowsy}
            hopAt={hopAt}
            petAt={petAt}
            stirAt={stirAt}
            late={tod === "late"}
            size={230}
          />
          {((onBreak && !asking) || drowsy >= 3) && (
            <>
              <span className="absolute z-float text-4xl font-semibold" style={{ color: CREAM, right: -24, top: 40 }}>
                z
              </span>
              <span
                className="absolute z-float text-2xl font-semibold"
                style={{ color: CREAM, right: -44, top: 14, animationDelay: "1.2s" }}
              >
                z
              </span>
            </>
          )}
        </div>

        <div className="flex-1 min-w-0" style={{ color: CREAM }}>
          <div className="font-semibold leading-none" style={{ fontSize: 112, letterSpacing: -2 }}>
            {fmt(today)}
          </div>
          <div
            className="text-3xl mt-3"
            style={{
              color: pick ? CREAM : SOFT,
              lineHeight: 1.25,
              // Wraps to two lines (2026-12-07, treatment A): one line cut off most session titles.
              display: "-webkit-box",
              WebkitBoxOrient: "vertical",
              WebkitLineClamp: 2,
              overflow: "hidden",
            }}
          >
            {pick
              ? `${pick.title} · ${fmt(pick.minutes)}`
              : `with Claude today, across ${count} ${count === 1 ? "session" : "sessions"}`}
          </div>
          <div
            className="flex mt-6 rounded-full overflow-hidden"
            style={{ height: 14, background: "rgba(0, 0, 0, 0.18)" }}
          >
            {segments.map((seg, i) => (
              <div
                key={seg.session}
                style={{
                  width: `${today ? (seg.minutes / today) * 100 : 0}%`,
                  background: CREAM,
                  opacity: pick ? (i === picked ? 1 : 0.25) : SEGMENT_OPACITY[Math.min(i, SEGMENT_OPACITY.length - 1)],
                  marginRight: 3,
                }}
              />
            ))}
          </div>
        </div>
      </div>
    </div>
  );
};

export default App;
