<div align="center">

<img src="docs/icon.png" width="128" height="128" alt="TalkFlowBy icon">

# TalkFlowBy

**The free, open-source AI meeting notes app that records, transcribes and summarizes your calls on your own computer.**

Record both sides of your Teams or Google Meet call without a bot joining,
transcribe it on your own computer, and get a clean summary with decisions and next steps,
saved as a plain Markdown file you own.

A private alternative to **Notion AI Meeting Notes**, **Otter.ai**, **Fireflies**, **Granola** and other paid note takers.

[![Latest release](https://img.shields.io/github/v/release/ebrandes/TalkFlowBy?label=download&color=5b3fa8)](https://github.com/ebrandes/TalkFlowBy/releases/latest)
[![Build](https://img.shields.io/github/actions/workflow/status/ebrandes/TalkFlowBy/build.yml?branch=main)](https://github.com/ebrandes/TalkFlowBy/actions)
[![Platforms](https://img.shields.io/badge/platform-macOS%20%7C%20Windows-1c2220)](#download)
[![License: MIT](https://img.shields.io/badge/license-MIT-2f6b45)](LICENSE)

<a href="https://www.buymeacoffee.com/ebrandes"><img src="https://cdn.buymeacoffee.com/buttons/v2/default-yellow.png" alt="Buy Me a Coffee" height="44"></a>

<img src="docs/give-me-a-star.gif" width="540" alt="Click Star on GitHub if TalkFlowBy saves you a subscription">

</div>

---

![TalkFlowBy with a meeting note open](docs/screenshot-light.png)

## Why TalkFlowBy

Most AI meeting notes are a monthly subscription, send a bot into your call, and keep your
transcripts on someone else's server. TalkFlowBy does the useful part on your machine:

- **No bot in the call.** It records your microphone and your computer's audio, so nobody
  sees an extra participant.
- **Transcription stays local.** [whisper.cpp](https://github.com/ggml-org/whisper.cpp) runs
  on your computer. Audio never leaves it.
- **Summaries with your own Claude.** Claude Haiku turns the transcript into topics,
  decisions and next steps, using your existing Claude subscription (through Claude Code) or
  an Anthropic API key. No TalkFlowBy account, no TalkFlowBy server.
- **Plain Markdown files.** Every meeting is a readable `.md` file in a normal folder,
  organized by year and month. Open it in Obsidian, VS Code or any text editor.
- **A notepad too.** A simple block editor (type `/` for headings, lists and checkboxes) for
  meeting notes and free notes.
- **Asks at the right time.** When Teams or Google Meet starts using your microphone,
  a small prompt asks if you want to record. One click and it stays out of your way.
- **Named after the meeting.** The note takes the meeting's name from the Teams window or the
  Meet tab, so you find it by the name on your calendar. With no name there (Zoom, a quick
  call), the summary writes one. Rename it any time.
- **Stops by itself.** Recording ends when the call ends, or after a few minutes of silence
  (adjustable), so a forgotten recording never runs all day.
- **Never loses a recording.** If the app is closed mid-recording or mid-transcription, it
  picks up where it left off the next time it opens.
- **Send it to Claude.** One click copies the note or just the transcript, or opens Claude with
  the note ready to ask follow-up questions.
- **Clean up fast.** Select several meetings and move them to the Trash at once.
- **Draws the workflow.** When a meeting describes a process ("first this, then that, if it
  fails go back"), a diagram of it goes at the end of the note. With the
  [fireworks-tech-graph](https://github.com/yizhiyanhua-ai/fireworks-tech-graph) skill installed
  it is drawn as an image; without it, as a [Mermaid](https://mermaid.js.org) diagram that GitHub
  and Obsidian render.
- **Finds anything.** Search looks inside every note, not just titles, ignoring accents.
- **Built for years of meetings.** The list opens with Today, Yesterday and This week; older
  months fold up with their count and open with a click. Only the rows on screen are drawn, and
  the app keeps what it already read, so the list and search stay fast with thousands of notes.
- **Play the moment.** Hover a line of the transcript and click ▶ to hear that part of the
  meeting, both sides mixed, while the audio is kept (30 days by default).
- **Remembers voices.** Name "Others 1" once and the same person shows up by name in your next
  meetings. The voiceprint stays on your computer; forget it any time in Settings.
- **Tags.** Tag meetings and notes by project or client (`tags: [acme]` in the note header,
  like Obsidian), filter the list by tag and ask Claude only about one tag. The bar shows your
  most used tags; "+N" opens the rest, with a box to find one.
- **Lives in your vault.** Point the notes folder at your Obsidian vault in Settings.
- **Stays up to date.** Checks GitHub for new versions; on Windows it downloads and installs
  on restart.

## Download

| System | File |
| --- | --- |
| macOS, Apple Silicon (M1 and newer) | `TalkFlowBy-x.y.z-mac-arm64.dmg` |
| macOS, Intel | `TalkFlowBy-x.y.z-mac-x64.dmg` |
| Windows 10 / 11 (64-bit) | `TalkFlowBy-x.y.z-windows-setup.exe` |

Get them from the [latest release](https://github.com/ebrandes/TalkFlowBy/releases/latest).

**First launch.** The installers are not signed yet ([how to sign them](docs/SIGNING.md)), so
the system warns you once:

- **macOS:** open the app, then go to *System Settings → Privacy & Security* and click
  *Open Anyway*. Or right-click the app and choose *Open*.
- **Windows:** on the SmartScreen warning, click *More info → Run anyway*.

On first launch TalkFlowBy offers to download the transcription model, once (574 MB on Apple
Silicon Macs, 190 MB on Windows and Intel Macs).
On macOS it asks for two permissions: **Microphone** (your voice) and
**Screen & System Audio Recording** (macOS requires it to capture the call audio; no image
of your screen is recorded).

## How it works

```mermaid
flowchart LR
    A[Your microphone] -->|track 1: You| C[Two audio tracks]
    B[Call audio<br/>Teams, Meet, Zoom] -->|track 2: Others| C
    C --> D[Speech detection<br/>ffmpeg]
    D --> E[Transcription<br/>whisper.cpp, local]
    E --> F[Merge by time<br/>You / Others]
    F --> G[Summary<br/>Claude Haiku]
    G --> H[Markdown note<br/>Meetings/2026/11/...]
```

1. **Record.** TalkFlowBy records two separate tracks: your microphone and the system audio
   (CoreAudio Tap on macOS, WASAPI loopback on Windows). Keeping them apart is how the
   transcript knows who said what, without guessing voices.
2. **Find the speech.** Silence is skipped before transcription, which keeps timestamps
   right and stops Whisper from inventing words in quiet parts.
3. **Transcribe locally.** `whisper.cpp` with the `large-v3-turbo` model runs on your CPU or
   GPU (Metal on Apple Silicon).
4. **Summarize.** The transcript text, never the audio, goes to Claude Haiku with a fixed
   structure: subject, short summary, topics, decisions and tasks.
5. **Write the note.** The app writes the Markdown itself from that structure, so every
   note has the same clean format. The file is named after the date, time and subject.

A note looks like this:

```markdown
---
date: 2026-11-17 14:30
duration: 42 min
source: Google Meet (Chrome)
tags: [launch, acme]
---

# Q4 launch plan

> The team agreed on a December 2 launch and moved the pricing page review to Friday.

## Topics

### Launch date

- Launch moves to December 2, after the payment provider migration.

## Decisions

- Pricing page review happens before the press kit.

## Next steps

- Send the updated timeline to sales — Ana
- Prepare the press kit

## Transcript

**00:00 · You:** Let's start with the launch date...

**00:12 · Others:** The migration finishes on the 28th, so December 2 works.
```

![Recording in progress, dark theme](docs/screenshot-dark.png)

<p align="center"><img src="docs/meeting-prompt.png" width="360" alt="Meeting prompt asking whether to record"></p>

## Requirements

- **macOS 14.2 or newer** (Apple Silicon or Intel), or **Windows 10/11 64-bit**.
- About 1 GB of free space for the app and the transcription model.
- For summaries, one of:
  - [Claude Code](https://github.com/anthropics/claude-code) installed and signed in
    with your Claude account (uses your subscription, no extra cost). On Windows, use the
    native installer (`claude.exe`); the npm version is not detected. Or
  - an [Anthropic API key](https://console.anthropic.com/) (pay per use; a meeting costs cents).
  - or [GitHub Copilot CLI](https://docs.github.com/copilot/concepts/agents/about-copilot-cli)
    (`npm install -g @github/copilot`), signed in with `copilot login` or with a fine-grained
    GitHub token ("Copilot Requests" permission) saved in Settings.

  In Settings you can also pick the model for each option. For Copilot, the app lists the
  models your GitHub sign-in can use (it reads them with the saved token, a `GH_TOKEN` /
  `GITHUB_TOKEN` variable or `gh auth token`) and you can still type any model name. A sign-in
  made only with `copilot login` is kept in the system keychain, which the app cannot read:
  save a token in Settings or sign in with `gh auth login` to get the list.

  Without either, you still get the full transcript; only the summary is skipped.

## Privacy

- Audio is recorded and transcribed on your computer and deleted after the note is ready
  (you can choose to keep it).
- Only the transcript text is sent to Anthropic to write the summary, through Claude Code
  or your API key. Nothing else is sent anywhere, and there is no telemetry.
- Your API key is stored with the operating system's secure storage.
- The app checks GitHub for new versions every few hours (you can turn this off in Settings).
- Notes live in `Documents/TalkFlowBy`.

**Recording conversations can require everyone's consent where you live.** The meeting
prompt reminds you to tell the other participants.

## Good to know

- The interface is available in **English** and **Brazilian Portuguese**, picked from your
  system language and changeable in Settings. Notes, section titles and folder names follow
  the same choice. Transcription and summaries work in the language spoken in the meeting
  (English, Portuguese, Spanish, or automatic detection).
- Meeting detection recognizes Microsoft Teams, Zoom and Google Meet in Chrome, Edge,
  Safari, Arc, Firefox and Brave. By default it **records on its own**, from the moment the
  call opens the microphone until it ends. You can always start a recording manually.
  - On Windows it also reads the titles of the Teams meeting window and the Meet tab, so it
    knows *which* meeting is open: leave one meeting and join another and you get two
    separate notes, named after each meeting.
  - While the meeting window stays open, a dropped connection does not stop the recording,
    even if Teams lets go of the microphone while reconnecting.
  - In a browser it records on its own only when it sees a meeting tab (Meet or Teams on the
    web); otherwise it asks, so a voice message in WhatsApp Web is not recorded.
  - Automatic recordings of a few seconds, or with nobody speaking, are moved to the
    trash instead of becoming empty notes.
  - Turn off "Record on its own" in Settings to be asked before every meeting.
- Windows support is new. If something does not work on your machine, please
  [open an issue](https://github.com/ebrandes/TalkFlowBy/issues). There is a short
  [Windows test checklist](docs/TESTING-WINDOWS.md) if you want to help.
- Transcription quality is adjustable in Settings: **Best** (Whisper large-v3-turbo, 574 MB),
  **Balanced** (Whisper small, about 4x faster, 190 MB) or **Fastest** (Whisper base, 60 MB).
  Macs with Apple Silicon use the graphics chip and default to Best; Windows and Intel Macs
  transcribe on the CPU and default to Balanced.

- **Sync between computers (optional).** In Settings, paste the address of an empty private
  Git repository (on GitHub, for example). The app turns the notes folder into a repository and
  syncs it when it opens, after each new note, a minute after you edit and every 10 minutes.
  It uses the Git already installed on the computer and its sign-in (macOS Keychain, Git
  Credential Manager on Windows or an SSH key). Before the first sync it copies the whole
  folder to a backup in the app's data folder. Recording audio is never synced. If the same
  note was edited on two computers, this computer's version stays and the other is saved next
  to it as `<note> (conflito …).md`, so nothing is lost. Paste the address and press Enter (or
  click Connect). The app cannot ask for a password, so first run `git ls-remote <address>` once
  in a terminal and sign in, on each computer.
- **Spoken notice.** When a recording starts the app says "Your meeting is being recorded", and
  "Your meeting has ended" when it stops, using the voices of the operating system. Turn it off
  in Settings.

## FAQ

**Is TalkFlowBy a free alternative to Otter.ai, Fireflies, Granola or Notion AI Meeting Notes?**
It covers the core of what they do: record a meeting, transcribe it, and turn it into a
summary with decisions and action items. It is free and open source, runs on your computer,
and never sends a bot into your call. It has no cloud of its own, team workspaces or
integrations, but it can sync your notes between your computers through a private Git
repository you own (see below).

**Does it work with Zoom, Microsoft Teams and Google Meet?**
Yes. It records your microphone and your computer's audio, so it works with any call app.
It also detects Teams, Zoom and Google Meet (in Chrome, Edge, Safari, Arc, Firefox and Brave)
and records them on its own (or asks first, if you prefer).

**Does it work offline?**
Recording and transcription work fully offline. Only the summary step needs internet, to
reach Claude. If the internet is down when a meeting ends, the note is saved with the
transcript and the summary is added on its own once the connection is back.

**Do I need to pay for anything?**
No subscription for TalkFlowBy. Summaries use your existing Claude subscription through
Claude Code, or an Anthropic API key billed per use.

**Where are my notes?**
In `Documents/TalkFlowBy`, as plain Markdown files organized by year and month. You can
open them with Obsidian, Logseq, VS Code or any editor.

## Build from source

```bash
git clone https://github.com/ebrandes/TalkFlowBy.git
cd TalkFlowBy
npm install
npm run build:micwatch   # macOS only: helper that detects meetings
npm run dev
```

To work on the interface only, with example data in the browser: `npm run dev:ui`.

On macOS, `whisper-cli` from Homebrew (`brew install whisper-cpp`) is used during
development. Installers:

```bash
npm run dist:mac -- --arm64   # or --x64; needs cmake and Xcode Command Line Tools
npm run dist:win              # run on Windows
```

Tests:

```bash
npm test
```

| Part | Where |
| --- | --- |
| Call audio capture | `src/main/capture.ts` |
| Two-track recording | `src/renderer/src/recorder.ts`, `src/main/recording.ts` |
| Speech detection and Whisper | `src/main/pipeline/chunks.ts`, `whisper.ts` |
| Summary (subscription or API key) | `src/main/pipeline/summarize.ts` |
| Markdown format | `src/main/pipeline/markdown.ts` |
| Meeting detection | `src/main/detector/`, `native/mac/micwatch.swift` |
| Design system | `DESIGN.md` |

Built with Electron, React, TypeScript, [Milkdown](https://milkdown.dev),
[whisper.cpp](https://github.com/ggml-org/whisper.cpp), ffmpeg and
[Lucide](https://lucide.dev) icons.

## Support the project

If TalkFlowBy saves you a subscription, a ⭐ on GitHub helps other people find it, and a
coffee keeps it going.

<a href="https://www.buymeacoffee.com/ebrandes"><img src="https://cdn.buymeacoffee.com/buttons/v2/default-yellow.png" alt="Buy Me a Coffee" height="44"></a>

## License

[MIT](LICENSE)
