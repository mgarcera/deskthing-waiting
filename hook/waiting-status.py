#!/usr/bin/env python3
"""Feeds the DeskThing companion (~/Downloads/deskthing-waiting) from Claude Code hooks.

Two outputs, both local to this Mac:

1. ~/.claude/activity.jsonl: one line per turn boundary, for time-with-Claude.
     UserPromptSubmit -> {"t", "session", "project", "e": "start"}
     Stop             -> {"t", "session", "project", "e": "stop"}
   The server turns these into "since a break" and "today" (server/activity.ts).

2. ~/.claude/waiting/<session>.json: which sessions are waiting, for the
   lantern's moods (hop when one finishes, fidget when one is asking).
     Stop, Notification     -> write it
     UserPromptSubmit,
     SessionEnd             -> delete it
   It no longer carries the message text: the chat display was dropped on
   2026-12-07 ("redundant when I'm looking at my screen already").

Wired in ~/.claude/settings.json for Stop, Notification, UserPromptSubmit and
SessionEnd. Never blocks Claude: every failure exits 0 silently.
"""
import json
import os
import sys
import time

DIR = os.path.expanduser("~/.claude/waiting")
LOG = os.path.expanduser("~/.claude/activity.jsonl")
LOG_MAX_BYTES = 1_000_000  # past this, keep only the last 3 days
KEEP_S = 3 * 24 * 3600


def log_turn(sid, project, kind, now):
    with open(LOG, "a") as f:
        f.write(json.dumps({"t": now, "session": sid, "project": project, "e": kind}) + "\n")
    if os.path.getsize(LOG) > LOG_MAX_BYTES:
        with open(LOG) as f:
            keep = [l for l in f if json.loads(l).get("t", 0) > now - KEEP_S]
        tmp = LOG + ".tmp"
        with open(tmp, "w") as f:
            f.writelines(keep)
        os.replace(tmp, LOG)


def main():
    data = json.load(sys.stdin)
    event = data.get("hook_event_name", "")
    sid = data.get("session_id", "")
    if not sid:
        return
    now = int(time.time())
    cwd = data.get("cwd") or ""
    project = os.path.basename(cwd.rstrip("/")) or "session"
    path = os.path.join(DIR, f"{sid}.json")

    if event == "UserPromptSubmit":
        log_turn(sid, project, "start", now)
    elif event == "Stop":
        log_turn(sid, project, "stop", now)

    if event in ("UserPromptSubmit", "SessionEnd"):
        try:
            os.remove(path)
        except FileNotFoundError:
            pass
        return

    if event not in ("Stop", "Notification"):
        return

    record = {
        "session": sid,
        "project": project,
        "reason": "done" if event == "Stop" else "asking",
        "since": now,
    }
    os.makedirs(DIR, exist_ok=True)
    tmp = path + ".tmp"
    with open(tmp, "w") as f:
        json.dump(record, f)
    os.replace(tmp, path)


if __name__ == "__main__":
    try:
        main()
    except Exception:
        pass
    sys.exit(0)
