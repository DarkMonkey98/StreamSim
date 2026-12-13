# StreamSim — your own audience

![StreamSim banner](docs/banner.png)

**Stream OBS into it. A simulated crowd watches, remembers the last 5 minutes, and chats like it means it.**

StreamSim is a local program that gives you as many simulated viewers as you
want, with a chat full of personalities who react to what's happening on
stream, talk about you, share their hopes/wants/dreams, answer your
questions, and remember what happened a few minutes ago. Practice streaming,
test your overlay, rehearse a launch, or just enjoy the vibe — no account, no
cloud, nothing posted anywhere.

![StreamSim main window (illustration)](docs/screenshot.png)

> **Practice, not pretend.** StreamSim is for rehearsing, testing layouts, and
> entertainment. The overlay carries an "AI SIMULATED CHAT" label — keep it
> visible on public streams. It never creates accounts, never posts to
> Twitch/Kick/YouTube, and never inflates real viewer counts. Passing a fake
> chat off as real is fake engagement and will get your channel in trouble.

## Download

Grab the latest zip from the **[Releases page](../../releases)** — unzip,
double-click `start.bat` (Windows) or `./start.sh` (macOS/Linux). First run
downloads private copies of Node.js and ffmpeg if you don't have them. Your
browser opens to http://localhost:8787 and chat is already filing in.

Docker works too: `docker compose up` (ports bound to localhost only).

## Feed it your stream

In OBS: **Settings → Stream**

- Service: **Custom…**
- Server: `rtmp://localhost:1935/live`
- Stream key: `stream`

Hit **Start Streaming** — that feed stays on your machine. For the snappiest
preview use an H.264 encoder and keyframe interval 1s (HEVC/AV1 senders:
start the server with `STREAMSIM_TRANSCODE=1`).

Other sources: **OBS Virtual Camera**, **screen/window share**, or the
built-in **Demo scene** to test chat with zero setup.

## What the crowd does

- **Watches for real** — motion, scene changes, dark/bright moments, volume,
  and how long you've been quiet or talking.
- **Remembers 5 minutes** — big plays, fails, what you said, your questions,
  current topics. Chat calls back to it: *"still thinking about that play a
  couple minutes ago."* A memory panel shows exactly what they're working from.
- **Answers questions** — type in chat or ask out loud (mic listener).
  "Chat, did you see that?" gets answered from memory; "X or Y?" gets a vote.
- **Has regulars** — 220+ persistent personalities with realistic usernames,
  badges, dreams of their own. Regulars are remembered between streams, and
  you can add your own crowd by name.
- **Lives the streamer life** — follows, subs, bits, raids, hype trains,
  chants, polls, predictions, channel-point redeems, chat commands
  (`!lurk`, `!uptime`, `!dream`, …), sound alerts, optional TTS.
- **Scales** — viewer slider from 0 to ~200,000; chat speed and alerts scale
  with it. Chaos slider from wholesome to feral.

## Themes & profile

Twitch, YouTube, Kick, and Midnight themes re-skin the whole page, chat, and
overlay. Set your stream title above your name, upload a profile picture, and
tell chat who you are and what your dream is — they'll root for you by name.

![StreamSim themes](docs/themes.png)

## OBS overlay & dock

Add a **Browser Source** in OBS:

```
http://localhost:8787/overlay.html?theme=twitch
```

Transparent background, simulated chat, alerts, pinned messages, viewer
count, and the simulated-chat label. There's also a compact control dock for
OBS: `http://localhost:8787/dock.html` (View → Docks → Custom Browser Dock).

![StreamSim overlay (illustration)](docs/overlay.png)

## Real chat, synced in

Connect your **Twitch**, **Kick**, or **YouTube** channel and real viewers'
messages appear in StreamSim and the overlay, mixed with the simulated crowd,
who greet real chatters by name. Read-only — no login for Twitch/Kick
(YouTube needs a free Data API key), and StreamSim never posts back.

## Optional AI brain

Out of the box the crowd runs locally in your browser — no model, no key, no
cloud. Point the AI brain at a vision model and bots actually *see* each
frame, with the full 5-minute timeline as context. Free/local: install
[Ollama](https://ollama.com) (`ollama pull moondream`) or LM Studio. Or bring
an OpenAI / Gemini / OpenRouter key. You control how often it looks.

## Configuration

Environment variables: `STREAMSIM_WEB_PORT` (8787), `STREAMSIM_RTMP_PORT`
(1935), `STREAMSIM_RTMP_BIND` (127.0.0.1 — set `0.0.0.0` only if OBS runs on
another machine on your network), `STREAMSIM_TRANSCODE=1` for HEVC/AV1.

Settings, regulars, and your profile picture are stored only in your browser
on this PC. API keys likewise — they're sent only to the endpoint you pick.

## Development

Zero npm dependencies. `node server.js` runs everything; `node
tests/memory.test.js` runs the logic tests. See
[CONTRIBUTING.md](CONTRIBUTING.md) — including the ground rules that keep
StreamSim simulated-and-labeled. Releases are automated: pushing a `v*` tag
builds the zip and publishes it on the Releases page.

## License

[MIT](LICENSE). Not affiliated with Twitch, YouTube, or Kick.
