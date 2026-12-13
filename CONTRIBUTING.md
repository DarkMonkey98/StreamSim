# Contributing to StreamSim

Thanks for helping make the fake crowd feel more real.

## Ground rules

- **Simulated means simulated.** StreamSim is for practice, entertainment, and
  testing overlays. Don't add features that create fake accounts, post to
  Twitch/Kick/YouTube as made-up people, inflate real viewer counts, or remove
  the overlay's "AI SIMULATED CHAT" label. PRs that do will be closed.
- **Local first.** The default experience must work offline with no API key.
  Cloud AI stays optional and bring-your-own-key.
- **No real people's usernames.** The generator mimics naming *patterns*; it
  must never scrape or ship lists of real users' names.

## Project map

- `server.js` — zero-dependency Node server: static UI, OBS RTMP ingest via
  ffmpeg (HLS preview + snapshot), overlay relay, AI proxy, Kick lookup.
- `public/app.js` — the crowd: personas, 5-minute memory, chat engine,
  sources (RTMP/camera/screen/demo), mic listener, AI brain, platform sync.
- `public/overlay.html` — transparent OBS Browser Source.
- `public/dock.html` — compact OBS dock with chat + controls.
- `tests/memory.test.js` — headless logic tests. Run before every PR:
  `node tests/memory.test.js`

## Releases

Bump the version (search for the old version string), commit, then tag:
`git tag v1.2.0 && git push --tags`. The Release workflow runs the tests,
builds `streamsim-vX.Y.Z.zip`, and publishes it on the Releases page.

**Every build, no exceptions:** update the GitHub repo description to match
what the program does now, and update/add README images explaining the new
parts (docs/*.png + demo.gif). A release whose page still describes the old
version is not done.
