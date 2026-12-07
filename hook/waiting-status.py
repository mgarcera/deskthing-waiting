#!/usr/bin/env python3
"""Keeps ~/.claude/waiting/ in step with which Claude sessions are waiting on Mason.

Read by the DeskThing "waiting on you" app (~/Downloads/deskthing-waiting).
One JSON file per session id. Wired in ~/.claude/settings.json:
  Stop, Notification     -> write the file (session is waiting on you)
  UserPromptSubmit,
  SessionEnd             -> delete it (you answered, or it closed)
Never blocks Claude: every failure exits 0 silently.
"""
import json
import os
import re
import sys
import time

DIR = os.path.expanduser("~/.claude/waiting")


def last_assistant_text(transcript_path):
    """Text of the last assistant message in the session transcript."""
    try:
        with open(transcript_path, "rb") as f:
            f.seek(0, 2)
            f.seek(max(0, f.tell() - 200_000))
            lines = f.read().decode("utf-8", "ignore").splitlines()
    except OSError:
        return ""
    for line in reversed(lines):
        try:
            entry = json.loads(line)
        except ValueError:
            continue
        if entry.get("type") != "assistant":
            continue
        content = (entry.get("message") or {}).get("content") or []
        if isinstance(content, str):
            content = [{"type": "text", "text": content}]
        texts = [c.get("text", "") for c in content if c.get("type") == "text"]
        text = "\n\n".join(t.strip() for t in texts if t.strip())
        if text:
            return text
    return ""


MAX_CHARS = 2000  # the device scrolls with the dial, so keep most of the message


def plain(text):
    """Markdown to readable plain text for a small screen, keeping line breaks."""
    lines = []
    for line in str(text).splitlines():
        line = re.sub(r"^\s*#+\s*", "", line)          # headings
        line = re.sub(r"^\s*[-*]\s+\[[ xX]\]\s*", "- ", line)  # checkboxes
        line = re.sub(r"\*\*|__|`", "", line)            # bold, code ticks
        line = re.sub(r"\[([^\]]+)\]\([^)]+\)", r"\1", line)  # [label](link)
        lines.append(" ".join(line.split()))
    out = re.sub(r"\n{3,}", "\n\n", "\n".join(lines)).strip()
    if len(out) > MAX_CHARS:
        out = out[:MAX_CHARS].rstrip() + "…"
    return out


def main():
    data = json.load(sys.stdin)
    event = data.get("hook_event_name", "")
    sid = data.get("session_id", "")
    if not sid:
        return
    path = os.path.join(DIR, f"{sid}.json")

    if event in ("UserPromptSubmit", "SessionEnd"):
        try:
            os.remove(path)
        except FileNotFoundError:
            pass
        return

    if event not in ("Stop", "Notification"):
        return

    cwd = data.get("cwd") or ""
    if event == "Stop":
        summary = data.get("last_assistant_message") or last_assistant_text(
            data.get("transcript_path", "")
        )
        reason = "done"
    else:
        summary = data.get("message", "")
        reason = "asking"

    record = {
        "session": sid,
        "project": os.path.basename(cwd.rstrip("/")) or "session",
        "cwd": cwd,
        "reason": reason,
        "summary": plain(summary),
        "since": int(time.time()),
        # Where the device sends a reply. Set by Claude Code for every session
        # with cross-session messaging on (desktop sessions included).
        "socket": os.environ.get("CLAUDE_CODE_MESSAGING_SOCKET", ""),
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
