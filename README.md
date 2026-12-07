# Waiting on You

A DeskThing app for the Spotify Car Thing that shows which Claude Code sessions are waiting on you, one per screen. Turn the dial to flip between them.

## How it works

- `hook/waiting-status.py` is a Claude Code hook. Each session writes a small JSON file to `~/.claude/waiting/` when it finishes a turn or asks for something, and deletes it when you reply or the session ends.
- `server/index.ts` runs inside DeskThing on the Mac, watches that folder, and sends the list to the device.
- `src/App.tsx` is the screen.

Session data stays on the Mac. Nothing in this repo reads or sends it anywhere else.

## Release

```bash
./release.sh
```
