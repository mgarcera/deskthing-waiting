import React, { useEffect, useState } from "react";
import { createDeskThing } from "@deskthing/client";
import type { ToClient, ToServer, WaitingSession } from "./shared";

const DeskThing = createDeskThing<ToClient, ToServer>();

/**
 * Layout B (picked 2026-12-07 from three drawings: list, card, bars): one
 * session fills the screen, the dial flips to the next. Selection follows the
 * session id, so a new arrival doesn't move you off the one you are reading.
 * Presets and back keep their DeskThing defaults, so leaving the app works.
 */

const ASKING = "#F0997B";

const ago = (since: number, now: number) => {
  const m = Math.max(0, Math.floor((now - since) / 60));
  if (m < 1) return "just now";
  if (m < 60) return `${m} minute${m === 1 ? "" : "s"} ago`;
  const h = Math.floor(m / 60);
  const rest = m % 60;
  return rest ? `${h}h ${rest}m ago` : `${h} hour${h === 1 ? "" : "s"} ago`;
};

const App: React.FC = () => {
  const [sessions, setSessions] = useState<WaitingSession[]>([]);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [now, setNow] = useState(() => Date.now() / 1000);

  useEffect(() => {
    const off = DeskThing.on("sessions", (data) => setSessions(data.payload ?? []));
    DeskThing.send({ type: "get", request: "sessions" });
    const tick = setInterval(() => setNow(Date.now() / 1000), 30_000);
    return () => {
      off();
      clearInterval(tick);
    };
  }, []);

  const found = sessions.findIndex((s) => s.session === selectedId);
  const index = found >= 0 ? found : 0;
  const current = sessions[index];

  // The dial: take it from DeskThing's volume default while this app is open.
  useEffect(() => {
    DeskThing.overrideKeys(["wheel"]);
    const onWheel = (e: WheelEvent) => {
      const d = e.deltaY || e.deltaX;
      if (!d || !sessions.length) return;
      const next = Math.min(Math.max(index + (d > 0 ? 1 : -1), 0), sessions.length - 1);
      setSelectedId(sessions[next].session);
    };
    window.addEventListener("wheel", onWheel);
    return () => {
      window.removeEventListener("wheel", onWheel);
      DeskThing.restoreKeys(["wheel"]);
    };
  }, [sessions, index]);

  if (!current) {
    return (
      <div className="w-screen h-screen bg-black text-neutral-500 flex items-center justify-center text-4xl">
        Nothing waiting on you
      </div>
    );
  }

  const asking = current.reason === "asking";

  return (
    <div className="w-screen h-screen bg-black text-white flex flex-col px-10 py-8 overflow-hidden">
      <div className="flex items-center justify-between">
        <span className="text-2xl text-neutral-400">
          {index + 1} of {sessions.length}
        </span>
        <span className="flex gap-3">
          {sessions.map((s, i) => (
            <span
              key={s.session}
              onClick={() => setSelectedId(s.session)}
              className="w-3 h-3 rounded-full"
              style={{
                background:
                  i === index ? (s.reason === "asking" ? ASKING : "#fff") : "#555",
              }}
            />
          ))}
        </span>
      </div>

      <div className="text-6xl font-semibold mt-8 leading-tight truncate">{current.project}</div>
      <div className="text-3xl mt-2" style={{ color: asking ? ASKING : "#8a8a8a" }}>
        {asking ? "asking for you" : "finished"} {ago(current.since, now)}
      </div>

      {current.summary && (
        <div className="text-3xl text-neutral-300 mt-8 leading-snug line-clamp-5">
          {current.summary}
        </div>
      )}
    </div>
  );
};

export default App;
