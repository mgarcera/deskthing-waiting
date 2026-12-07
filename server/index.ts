import { createDeskThing } from "@deskthing/server";
import { DESKTHING_EVENTS } from "@deskthing/types";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import type { ToClient, ToServer, WaitingSession } from "../src/shared";
import { computeActivity, type ActivityEvent } from "./activity";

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
let lastActivity = "";

/** Turn log the hook appends to; see server/activity.ts for how it is counted. */
const LOG = path.join(os.homedir(), ".claude", "activity.jsonl");

const readEvents = (): ActivityEvent[] => {
  let raw = "";
  try {
    raw = fs.readFileSync(LOG, "utf8");
  } catch {
    return [];
  }
  const out: ActivityEvent[] = [];
  for (const line of raw.split("\n")) {
    if (!line) continue;
    try {
      out.push(JSON.parse(line) as ActivityEvent);
    } catch {
      // a half-written last line: the next read gets it
    }
  }
  return out;
};

/**
 * A session's sidebar title, read from its transcript: the last "custom-title"
 * (a rename) or "ai-title" line. Cached by file size, since a transcript only grows.
 */
const PROJECTS = path.join(os.homedir(), ".claude", "projects");
const titleCache = new Map<string, { size: number; title: string | null }>();
const TITLE_RE = /"(?:customTitle|aiTitle)":"((?:[^"\\]|\\.)*)"/g;

const findTranscript = (session: string): string | null => {
  try {
    for (const dir of fs.readdirSync(PROJECTS)) {
      const f = path.join(PROJECTS, dir, `${session}.jsonl`);
      if (fs.existsSync(f)) return f;
    }
  } catch {
    // no projects folder
  }
  return null;
};

const sessionTitle = (session: string): string | null => {
  const file = findTranscript(session);
  if (!file) return null;
  let size = 0;
  try {
    size = fs.statSync(file).size;
  } catch {
    return null;
  }
  const hit = titleCache.get(session);
  if (hit && hit.size === size) return hit.title;
  let title: string | null = null;
  try {
    const raw = fs.readFileSync(file, "utf8");
    for (const m of raw.matchAll(TITLE_RE)) title = JSON.parse(`"${m[1]}"`);
  } catch {
    // unreadable: fall back to the folder name
  }
  titleCache.set(session, { size, title });
  return title;
};

const pushActivity = (force = false) => {
  const stats = computeActivity(readEvents(), Date.now() / 1000);
  for (const seg of stats.segments) seg.title = sessionTitle(seg.session) ?? seg.project;
  const key = JSON.stringify(stats);
  if (!force && key === lastActivity) return;
  lastActivity = key;
  DeskThing.send({ type: "activity", payload: stats });
};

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

const pushAll = (force = false) => {
  push(force);
  pushActivity(force);
};

const schedulePush = () => {
  if (debounce) clearTimeout(debounce);
  debounce = setTimeout(() => pushAll(), 150);
};

const start = async () => {
  fs.mkdirSync(DIR, { recursive: true });
  try {
    watcher = fs.watch(DIR, schedulePush);
  } catch (err) {
    console.warn(`Could not watch ${DIR}: ${String(err)}`);
  }
  // Backstop for missed watch events, and the clock for the minute counters.
  pollStop = DeskThing.setInterval(async () => pushAll(), 15_000);
  pushAll(true);
};

const stop = async () => {
  watcher?.close();
  watcher = null;
  pollStop?.();
  pollStop = null;
  if (debounce) clearTimeout(debounce);
};

DeskThing.on("get", (data) => {
  if (data.request === "sessions") pushAll(true);
});

DeskThing.on(DESKTHING_EVENTS.START, start);
DeskThing.on(DESKTHING_EVENTS.STOP, stop);
