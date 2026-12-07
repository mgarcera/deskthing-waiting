import { createDeskThing } from "@deskthing/server";
import { DESKTHING_EVENTS } from "@deskthing/types";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import type { ToClient, ToServer, WaitingSession } from "../src/shared";

const DeskThing = createDeskThing<ToServer, ToClient>();

/** Folder the Claude hook writes into, one JSON file per waiting session. */
const DIR = path.join(os.homedir(), ".claude", "waiting");

/**
 * Hide sessions that have waited longer than this. A session you walked away from
 * (never answered, never closed) would otherwise sit on the screen forever.
 */
const STALE_AFTER_S = 12 * 60 * 60;

let watcher: fs.FSWatcher | null = null;
let pollStop: (() => void) | null = null;
let debounce: NodeJS.Timeout | null = null;
let lastSent = "";

const readSessions = (): WaitingSession[] => {
  let names: string[] = [];
  try {
    names = fs.readdirSync(DIR).filter((n) => n.endsWith(".json"));
  } catch {
    return [];
  }
  const now = Date.now() / 1000;
  const out: WaitingSession[] = [];
  for (const name of names) {
    try {
      const s = JSON.parse(fs.readFileSync(path.join(DIR, name), "utf8")) as WaitingSession;
      if (now - s.since <= STALE_AFTER_S) out.push(s);
    } catch {
      // half-written or malformed: skip, the next change re-reads it
    }
  }
  return out.sort((a, b) => b.since - a.since);
};

const push = (force = false) => {
  const sessions = readSessions();
  const key = JSON.stringify(sessions);
  if (!force && key === lastSent) return;
  lastSent = key;
  DeskThing.send({ type: "sessions", payload: sessions });
};

const schedulePush = () => {
  if (debounce) clearTimeout(debounce);
  debounce = setTimeout(() => push(), 150);
};

const start = async () => {
  fs.mkdirSync(DIR, { recursive: true });
  try {
    watcher = fs.watch(DIR, schedulePush);
  } catch (err) {
    console.warn(`Could not watch ${DIR}: ${String(err)}`);
  }
  // Backstop: fs.watch can miss events, and staleness needs a clock anyway.
  pollStop = DeskThing.setInterval(async () => push(), 30_000);
  push(true);
};

const stop = async () => {
  watcher?.close();
  watcher = null;
  pollStop?.();
  pollStop = null;
  if (debounce) clearTimeout(debounce);
};

DeskThing.on("get", (data) => {
  if (data.request === "sessions") push(true);
});

DeskThing.on(DESKTHING_EVENTS.START, start);
DeskThing.on(DESKTHING_EVENTS.STOP, stop);
