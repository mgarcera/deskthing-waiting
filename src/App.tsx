import React, { useEffect, useRef, useState } from "react";
import { createDeskThing } from "@deskthing/client";
import type { ToClient, ToServer, WaitingSession } from "./shared";
import Lantern from "./Lantern";
import Scene, { useTimeOfDay } from "./Scene";

const DeskThing = createDeskThing<ToClient, ToServer>();

/**
 * Companion layout (picked 2026-12-07, version "1 · mascot and chat only"):
 * the lantern on the clay background, a speech bubble with the session's last
 * message, nothing else on screen. No project name, count or age: the antenna
 * light carries asking vs finished.
 *
 * Controls (2026-12-07): turning the dial scrolls the message, pressing the
 * dial goes to the next session (wrapping). Tapping the lantern pets it,
 * tapping the bubble replays the speech, and turning the dial while it sleeps
 * makes it stir. A newly finished session makes it hop before it talks. The
 * backdrop follows the clock (Scene.tsx); after midnight it yawns.
 * Presets and back keep their DeskThing defaults, so leaving the app works.
 *
 * The lantern types the message out once when a session comes into view, then
 * rests and blinks. Long messages type faster so the speech ends in about four
 * seconds. With nothing waiting it sleeps, no bubble.
 */

const BUBBLE = "#FAF9F5";
const TICK_MS = 45;
const SPEECH_TICKS = 90; // ~4 s of talking, whatever the length
const SCROLL_STEP = 70;
const HOP_MS = 700; // speech waits for the hop to land

const App: React.FC = () => {
  const [sessions, setSessions] = useState<WaitingSession[]>([]);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [shown, setShown] = useState(0);
  const [replay, setReplay] = useState(0);
  const [moreBelow, setMoreBelow] = useState(false);
  const [hopAt, setHopAt] = useState(0);
  const [petAt, setPetAt] = useState(0);
  const [stirAt, setStirAt] = useState(0);
  const bubbleRef = useRef<HTMLDivElement>(null);
  const seen = useRef<Set<string> | null>(null);
  const tod = useTimeOfDay();

  useEffect(() => {
    const off = DeskThing.on("sessions", (data) =>
      setSessions(data.payload ?? []),
    );
    DeskThing.send({ type: "get", request: "sessions" });
    return () => off();
  }, []);

  const found = sessions.findIndex((s) => s.session === selectedId);
  const index = found >= 0 ? found : 0;
  const current = sessions[index];
  const text = current?.summary || (current ? "Done. Your turn." : "");
  // Replays when a different session comes up or the same one says something new.
  const speechKey = current ? `${current.session}:${current.since}` : "";

  // Messages that arrive while the app is open hop first; ones already
  // waiting when it opened, and dial presses between sessions, don't.
  useEffect(() => {
    const keys = sessions.map((s) => `${s.session}:${s.since}`);
    if (!seen.current) {
      seen.current = new Set(keys);
      return;
    }
    const fresh = sessions.find(
      (s) => !seen.current!.has(`${s.session}:${s.since}`),
    );
    keys.forEach((k) => seen.current!.add(k));
    if (fresh) {
      setSelectedId(fresh.session);
      if (fresh.reason === "done") setHopAt(performance.now());
    }
  }, [sessions]);

  useEffect(() => {
    setShown(0);
    if (bubbleRef.current) bubbleRef.current.scrollTop = 0;
    if (!text) return;
    const step = Math.max(2, Math.ceil(text.length / SPEECH_TICKS));
    let iv: ReturnType<typeof setInterval>;
    const hopping = performance.now() - hopAt < HOP_MS;
    const start = setTimeout(
      () => {
        iv = setInterval(() => {
          setShown((n) => {
            const next = Math.min(n + step, text.length);
            if (next >= text.length) clearInterval(iv);
            return next;
          });
        }, TICK_MS);
      },
      hopping ? HOP_MS : 0,
    );
    return () => {
      clearTimeout(start);
      clearInterval(iv);
    };
  }, [speechKey, text, replay, hopAt]);

  const updateMore = () => {
    const el = bubbleRef.current;
    setMoreBelow(!!el && el.scrollTop + el.clientHeight < el.scrollHeight - 4);
  };
  useEffect(updateMore, [shown]);

  // Dial turn scrolls, dial press (Enter) goes to the next session.
  useEffect(() => {
    DeskThing.overrideKeys(["wheel", "Enter"]);
    const onWheel = (e: WheelEvent) => {
      const d = e.deltaY || e.deltaX;
      if (!d) return;
      if (!sessions.length) {
        setStirAt(performance.now());
        return;
      }
      const el = bubbleRef.current;
      if (!el) return;
      el.scrollTop += d > 0 ? SCROLL_STEP : -SCROLL_STEP;
      updateMore();
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.code !== "Enter" || !sessions.length) return;
      setSelectedId(sessions[(index + 1) % sessions.length].session);
    };
    window.addEventListener("wheel", onWheel);
    window.addEventListener("keydown", onKey);
    return () => {
      window.removeEventListener("wheel", onWheel);
      window.removeEventListener("keydown", onKey);
      DeskThing.restoreKeys(["wheel", "Enter"]);
    };
  }, [sessions, index]);

  if (!current) {
    return (
      <div className="relative w-screen h-screen overflow-hidden">
        <Scene tod={tod} />
        <div
          className="absolute inset-0 flex items-center justify-center pt-16"
          onClick={() => setPetAt(performance.now())}
        >
          <Lantern
            talking={false}
            asking={false}
            asleep
            petAt={petAt}
            stirAt={stirAt}
            size={230}
          />
        </div>
        <span
          className="absolute z-float text-4xl font-semibold"
          style={{ color: "#FAF9F5", left: 470, top: 170 }}
        >
          z
        </span>
        <span
          className="absolute z-float text-2xl font-semibold"
          style={{
            color: "#FAF9F5",
            left: 494,
            top: 140,
            animationDelay: "1.2s",
          }}
        >
          z
        </span>
      </div>
    );
  }

  const talking = shown < text.length;

  return (
    <div className="relative w-screen h-screen overflow-hidden">
      <Scene tod={tod} />
      <div className="relative w-full h-full flex items-center gap-8 px-10">
        <div className="shrink-0" onClick={() => setPetAt(performance.now())}>
          <Lantern
            talking={talking}
            asking={current.reason === "asking"}
            hopAt={hopAt}
            petAt={petAt}
            late={tod === "late"}
            size={230}
          />
        </div>
        <div
          className="relative flex-1 rounded-3xl"
          style={{ background: BUBBLE, height: 400 }}
          onClick={() => setReplay((r) => r + 1)}
        >
          <span
            className="absolute"
            style={{
              left: -11,
              top: "50%",
              marginTop: -12,
              width: 24,
              height: 24,
              background: BUBBLE,
              transform: "rotate(45deg)",
            }}
          />
          <div
            ref={bubbleRef}
            onScroll={updateMore}
            className="relative h-full overflow-hidden px-8 py-7 rounded-3xl"
          >
            <p
              className="text-3xl leading-snug"
              style={{ color: "#141413", whiteSpace: "pre-line" }}
            >
              {text.slice(0, shown)}
            </p>
          </div>
          {moreBelow && (
            <div
              className="absolute left-0 right-0 bottom-0 rounded-b-3xl pointer-events-none"
              style={{
                height: 70,
                background: `linear-gradient(rgba(250,249,245,0), ${BUBBLE})`,
              }}
            />
          )}
        </div>
      </div>
    </div>
  );
};

export default App;
