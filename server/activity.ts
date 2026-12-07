import type { ActivityStats } from "../src/shared";

/**
 * Time with Claude, from ~/.claude/activity.jsonl (written by the hook).
 *
 * Rules (adopted 2026-12-07):
 * - A turn counts from your message ("start") to the session finishing ("stop").
 * - Gaps under 15 minutes between turns, in any session, still count: that is
 *   you reading or thinking. A gap of 15 minutes or more is a break.
 * - "Since a break" runs from the start of the current unbroken stretch. Within
 *   15 minutes of the last turn you are still in it; after that it reads 0.
 * - "Today" starts at 5am, not midnight, so a 6pm-to-4am night is one day.
 * - Gap time is credited to the session whose turn came before it.
 */

export const BREAK_S = 15 * 60;
const DAY_STARTS_AT_HOUR = 5;
const STALE_RUNNING_S = 2 * 3600; // a "start" with no "stop" this old was abandoned

export type ActivityEvent = { t: number; session: string; project: string; e: "start" | "stop" };

type Turn = { start: number; end: number; project: string };

export const dayStart = (nowS: number): number => {
  const d = new Date(nowS * 1000);
  const start = new Date(d);
  start.setHours(DAY_STARTS_AT_HOUR, 0, 0, 0);
  if (start > d) start.setDate(start.getDate() - 1);
  return Math.floor(start.getTime() / 1000);
};

const toTurns = (events: ActivityEvent[], nowS: number): Turn[] => {
  const open = new Map<string, ActivityEvent>();
  const turns: Turn[] = [];
  for (const ev of [...events].sort((a, b) => a.t - b.t)) {
    if (ev.e === "start") {
      open.set(ev.session, ev);
    } else {
      const s = open.get(ev.session);
      open.delete(ev.session);
      turns.push({ start: s ? s.t : ev.t, end: ev.t, project: ev.project });
    }
  }
  for (const s of open.values()) {
    if (nowS - s.t < STALE_RUNNING_S) turns.push({ start: s.t, end: nowS, project: s.project });
  }
  return turns.sort((a, b) => a.start - b.start);
};

export const computeActivity = (events: ActivityEvent[], nowS: number): ActivityStats => {
  const turns = toTurns(events, nowS);
  const today = dayStart(nowS);
  const perProject = new Map<string, number>();
  const credit = (project: string, from: number, to: number) => {
    const a = Math.max(from, today);
    const b = Math.min(to, nowS);
    if (b > a) perProject.set(project, (perProject.get(project) ?? 0) + (b - a));
  };

  let stretchStart: number | null = null;
  let reach = -Infinity; // latest end so far
  let reachProject = "";
  for (const turn of turns) {
    if (stretchStart === null || turn.start - reach >= BREAK_S) {
      stretchStart = turn.start;
    } else if (turn.start > reach) {
      credit(reachProject, reach, turn.start); // a short gap: reading or thinking
    }
    credit(turn.project, Math.max(turn.start, reach), turn.end);
    if (turn.end > reach) {
      reach = turn.end;
      reachProject = turn.project;
    }
  }

  const inStretch = stretchStart !== null && nowS - reach < BREAK_S;
  if (inStretch && nowS > reach) credit(reachProject, reach, nowS);

  const segments = [...perProject.entries()]
    .map(([project, s]) => ({ project, minutes: s / 60 }))
    .sort((a, b) => b.minutes - a.minutes);

  return {
    sinceBreakMin: inStretch ? (nowS - (stretchStart as number)) / 60 : 0,
    todayMin: segments.reduce((sum, s) => sum + s.minutes, 0),
    segments,
    lastActiveAt: Number.isFinite(reach) ? reach : null,
  };
};
