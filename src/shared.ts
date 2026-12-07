// Shared between server (Mac) and client (Car Thing).

/** One Claude session that is waiting on Mason. Written by hook/waiting-status.py. */
export type WaitingSession = {
  session: string;
  project: string;
  /** "done": the turn ended. "asking": Claude raised a notification (permission, idle prompt). */
  reason: "done" | "asking";
  /** Unix seconds when it started waiting. */
  since: number;
};

/** Time with Claude, computed by server/activity.ts from ~/.claude/activity.jsonl. */
export type ActivityStats = {
  /** Minutes in the current unbroken stretch; 0 when on a break. */
  sinceBreakMin: number;
  /** Minutes with Claude since 5am. */
  todayMin: number;
  /** Today's minutes per session, largest first. title = the sidebar title, else the folder name. */
  segments: { session: string; project: string; title: string; minutes: number }[];
  /** Unix seconds of the last turn's end, or null if none logged. */
  lastActiveAt: number | null;
};

/** Server -> client. */
export type ToClient =
  | { type: "sessions"; payload: WaitingSession[]; request?: string }
  | { type: "activity"; payload: ActivityStats; request?: string };

/** Client -> server: ask for the current state (on load). */
export type ToServer = { type: "get"; request: "sessions"; payload?: undefined };
