# Waiting on You

A DeskThing app for the Spotify Car Thing: a lantern companion that shows your time with Claude Code today, split by session. Turn the dial to step through the sessions by their sidebar titles. The lantern gets sleepier as the day's total grows, sleeps after 15 quiet minutes, hops when a session finishes, and fidgets while one is asking for you.

## How it works

- `hook/waiting-status.py` is a Claude Code hook. It appends each turn's start and finish to `~/.claude/activity.jsonl`, and keeps `~/.claude/waiting/` in step with which sessions are waiting.
- `server/activity.ts` turns the log into today's total per session (the day starts at 5am; gaps under 15 minutes count). `server/index.ts` runs inside DeskThing on the Mac, adds each session's sidebar title from its transcript, and sends it to the device.
- `src/App.tsx` is the screen.

Session data stays on the Mac. Nothing in this repo reads or sends it anywhere else.

## Release

```bash
./release.sh
```
