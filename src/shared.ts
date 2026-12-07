// Shared between server (Mac) and client (Car Thing).

/** One Claude session that is waiting on Mason. Written by ~/.claude/hooks/waiting-status.py. */
export type WaitingSession = {
  session: string;
  project: string;
  cwd: string;
  /** "done": the turn ended. "asking": Claude raised a notification (permission, idle prompt). */
  reason: "done" | "asking";
  summary: string;
  /** Unix seconds when it started waiting. */
  since: number;
};

/** Server -> client: the full list, newest first. */
export type ToClient = { type: "sessions"; payload: WaitingSession[]; request?: string };

/** Client -> server: ask for the list (on load). */
export type ToServer = { type: "get"; request: "sessions"; payload?: undefined };
