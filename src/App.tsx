import React, { useEffect, useMemo, useState } from "react";
import { createDeskThing } from "@deskthing/client";
import type { ToClient, ToServer, WaitingSession } from "./shared";

const DeskThing = createDeskThing<ToClient, ToServer>();

/**
 * Plain list, on purpose: the plumbing is proven first, the look is chosen
 * from drawings afterwards. The dial moves the selection; the selected row
 * shows its full summary. Presets and back keep their DeskThing defaults,
 * so leaving the app works as usual.
 */

const age = (since: number, now: number) => {
  const m = Math.max(0, Math.floor((now - since) / 60));
  if (m < 1) return "now";
  if (m < 60) return `${m}m`;
  const h = Math.floor(m / 60);
  return `${h}h ${m % 60}m`;
};

const App: React.FC = () => {
  const [sessions, setSessions] = useState<WaitingSession[]>([]);
  const [selected, setSelected] = useState(0);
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

  // The dial: take it from DeskThing's volume default while this app is open.
  useEffect(() => {
    DeskThing.overrideKeys(["wheel"]);
    const onWheel = (e: WheelEvent) => {
      const d = e.deltaY || e.deltaX;
      if (!d) return;
      setSelected((i) => i + (d > 0 ? 1 : -1));
    };
    window.addEventListener("wheel", onWheel);
    return () => {
      window.removeEventListener("wheel", onWheel);
      DeskThing.restoreKeys(["wheel"]);
    };
  }, []);

  const index = useMemo(
    () => (sessions.length ? Math.min(Math.max(selected, 0), sessions.length - 1) : 0),
    [selected, sessions.length]
  );
  useEffect(() => {
    if (index !== selected) setSelected(index);
  }, [index, selected]);

  if (!sessions.length) {
    return (
      <div className="w-screen h-screen bg-black text-neutral-500 flex items-center justify-center text-4xl">
        Nothing waiting on you
      </div>
    );
  }

  return (
    <div className="w-screen h-screen bg-black text-white flex flex-col p-6 gap-3 overflow-hidden">
      <div className="text-neutral-400 text-2xl">
        {sessions.length} waiting on you
      </div>
      {sessions.map((s, i) => {
        const on = i === index;
        return (
          <div
            key={s.session}
            onClick={() => setSelected(i)}
            className={`rounded-xl px-5 py-3 ${on ? "bg-neutral-800" : ""}`}
          >
            <div className="flex items-baseline justify-between gap-4">
              <span className="text-3xl font-semibold truncate">{s.project}</span>
              <span className="text-2xl text-neutral-400 shrink-0">
                {s.reason === "asking" ? "asking · " : ""}
                {age(s.since, now)}
              </span>
            </div>
            {on && s.summary && (
              <div className="text-xl text-neutral-300 mt-2 line-clamp-4">{s.summary}</div>
            )}
          </div>
        );
      })}
    </div>
  );
};

export default App;
