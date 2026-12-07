import React, { useEffect, useRef, useState } from "react";
import { createDeskThing } from "@deskthing/client";
import type { ActivityStats, ToClient, ToServer, WaitingSession } from "./shared";
import Lantern from "./Lantern";
import Scene, { useTimeOfDay } from "./Scene";

const DeskThing = createDeskThing<ToClient, ToServer>();

/**
 * Time with Claude (2026-12-07, prototyped as "since a break + today"; the
 * chat display before it was dropped as redundant with the screen).
 *
 * Left: the lantern, getting sleepier the longer you go without a break
 * (lids at 1h, yawns at 2h, nodding off at 3h). It sleeps while you are on a
 * break. It still hops when a session finishes and fidgets while one asks.
 * Right: time since a break, large; today's total and a bar split by project.
 * Counting rules live in server/activity.ts.
 *
 * Controls: tap the lantern to pet it; turn the dial while it sleeps to stir
 * it. Presets and back keep their DeskThing defaults.
 */

const CREAM = "#FAF9F5";
const SOFT = "rgba(250, 249, 245, 0.75)";
const SEGMENT_OPACITY = [1, 0.7, 0.5, 0.35, 0.25];

const fmt = (min: number) => {
  const m = Math.floor(min);
  const h = Math.floor(m / 60);
  return h ? `${h}h ${String(m % 60).padStart(2, "0")}m` : `${m}m`;
};

const drowsiness = (min: number): 0 | 1 | 2 | 3 => (min < 60 ? 0 : min < 120 ? 1 : min < 180 ? 2 : 3);

const App: React.FC = () => {
  const [sessions, setSessions] = useState<WaitingSession[]>([]);
  const [stats, setStats] = useState<ActivityStats | null>(null);
  const [hopAt, setHopAt] = useState(0);
  const [petAt, setPetAt] = useState(0);
  const [stirAt, setStirAt] = useState(0);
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

  const sinceBreak = stats?.sinceBreakMin ?? 0;
  const onBreak = sinceBreak <= 0;
  const asking = sessions.some((s) => s.reason === "asking");
  const drowsy = drowsiness(sinceBreak);

  // The dial stirs it while it sleeps.
  useEffect(() => {
    DeskThing.overrideKeys(["wheel"]);
    const onWheel = (e: WheelEvent) => {
      if ((e.deltaY || e.deltaX) && onBreak) setStirAt(performance.now());
    };
    window.addEventListener("wheel", onWheel);
    return () => {
      window.removeEventListener("wheel", onWheel);
      DeskThing.restoreKeys(["wheel"]);
    };
  }, [onBreak]);

  const today = stats?.todayMin ?? 0;
  const segments = stats?.segments ?? [];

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
          {onBreak ? (
            <div className="text-7xl font-semibold leading-none">on a break</div>
          ) : (
            <>
              <div className="font-semibold leading-none" style={{ fontSize: 112, letterSpacing: -2 }}>
                {fmt(sinceBreak)}
              </div>
              <div className="text-3xl mt-3" style={{ color: SOFT }}>
                without a break
              </div>
            </>
          )}

          <div className="text-3xl mt-12">{fmt(today)} with Claude today</div>
          <div
            className="flex mt-4 rounded-full overflow-hidden"
            style={{ height: 14, background: "rgba(0, 0, 0, 0.18)" }}
          >
            {segments.map((seg, i) => (
              <div
                key={seg.project}
                style={{
                  width: `${today ? (seg.minutes / today) * 100 : 0}%`,
                  background: CREAM,
                  opacity: SEGMENT_OPACITY[Math.min(i, SEGMENT_OPACITY.length - 1)],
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
