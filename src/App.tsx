import React, { useEffect, useState } from "react";
import { createDeskThing } from "@deskthing/client";
import type { ToClient, ToServer, WaitingSession } from "./shared";
import Lantern from "./Lantern";

const DeskThing = createDeskThing<ToClient, ToServer>();

/**
 * Companion layout (picked 2026-12-07, version "1 · mascot and chat only"):
 * the lantern on the left, a speech bubble with the session's last message on
 * the right, nothing else on screen. No project name, count or age: the
 * antenna light carries asking vs finished, and the dial flips sessions.
 *
 * The lantern types the message out once when a session comes into view (new
 * arrival, a new message, or a dial turn), then rests and blinks. Nothing
 * loops in the corner of your eye. With nothing waiting it sleeps, no bubble.
 * Presets and back keep their DeskThing defaults, so leaving the app works.
 */

const BG = "#F0EEE6";
const CHARS_PER_TICK = 2;
const TICK_MS = 45;

const App: React.FC = () => {
  const [sessions, setSessions] = useState<WaitingSession[]>([]);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [shown, setShown] = useState(0);
  const [replay, setReplay] = useState(0);

  useEffect(() => {
    const off = DeskThing.on("sessions", (data) => setSessions(data.payload ?? []));
    DeskThing.send({ type: "get", request: "sessions" });
    return () => off();
  }, []);

  const found = sessions.findIndex((s) => s.session === selectedId);
  const index = found >= 0 ? found : 0;
  const current = sessions[index];
  const text = current?.summary || (current ? "Done. Your turn." : "");
  // Replays when a different session comes up or the same one says something new.
  const speechKey = current ? `${current.session}:${current.since}` : "";

  useEffect(() => {
    setShown(0);
    if (!text) return;
    const iv = setInterval(() => {
      setShown((n) => {
        const next = Math.min(n + CHARS_PER_TICK, text.length);
        if (next >= text.length) clearInterval(iv);
        return next;
      });
    }, TICK_MS);
    return () => clearInterval(iv);
  }, [speechKey, text, replay]);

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
      <div className="w-screen h-screen flex items-center justify-center" style={{ background: BG }}>
        <Lantern talking={false} asking={false} asleep size={260} />
      </div>
    );
  }

  const talking = shown < text.length;

  return (
    <div
      className="w-screen h-screen flex items-center gap-8 px-10 overflow-hidden"
      style={{ background: BG }}
      onClick={() => setReplay((r) => r + 1)}
    >
      <div className="shrink-0">
        <Lantern talking={talking} asking={current.reason === "asking"} size={230} />
      </div>
      <div
        className="relative flex-1 rounded-3xl px-8 py-7"
        style={{ background: "#FAF9F5", border: "2px solid #D9D6CC" }}
      >
        <span
          className="absolute"
          style={{
            left: -13,
            top: "50%",
            marginTop: -12,
            width: 24,
            height: 24,
            background: "#FAF9F5",
            borderLeft: "2px solid #D9D6CC",
            borderBottom: "2px solid #D9D6CC",
            transform: "rotate(45deg)",
          }}
        />
        <p className="text-3xl leading-snug line-clamp-6" style={{ color: "#141413", minHeight: "3.5em" }}>
          {text.slice(0, shown)}
        </p>
      </div>
    </div>
  );
};

export default App;
