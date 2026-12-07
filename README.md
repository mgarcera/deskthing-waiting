# Waiting on You

A DeskThing app for the Spotify Car Thing: a lantern companion that shows how long you have gone without a break from Claude Code, and your total for the day. It gets sleepier the longer you go, hops when a session finishes, and fidgets while one is asking for you.

## How it works

- `hook/waiting-status.py` is a Claude Code hook. It appends each turn's start and finish to `~/.claude/activity.jsonl`, and keeps `~/.claude/waiting/` in step with which sessions are waiting.
- `server/activity.ts` turns the log into time since a break (15 quiet minutes is a break) and today's total (the day starts at 5am). `server/index.ts` runs inside DeskThing on the Mac and sends both to the device.
- `src/App.tsx` is the screen.

Session data stays on the Mac. Nothing in this repo reads or sends it anywhere else.

## Release

```bash
./release.sh
```
