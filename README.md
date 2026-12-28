# Stride Local 0.2

**[Start with the new local tools guide](docs/STUDIO.md)** for offline dictation, documents, email drafts, spreadsheet cleanup, masks and scheduled writing workflows. **Folder sorting and undo are temporarily disabled** in the current source due to a data-safety issue; old packaged builds and already-running instances are not protected by the source guard. See [docs/STUDIO.md](docs/STUDIO.md) for details. The video below shows v0.1.

**Your desktop, a little easier.** A local AI assistant for writing, planning, and taking one reviewed step at a time in your apps.

![Stride Local workspace](docs/workspace.png)

**Early-access prototype · macOS + Windows targets · Ollama · No Stride account**

[Watch the 36-second demo](docs/demo.mp4) · [Setup guide](docs/SETUP.md) · [Report a bug](https://github.com/suryavijayakumar03/stride-local/issues)

> This is a working starter product, not a finished Skydive replacement. Writing and planning use a real local model. Screen mode proposes and executes one approved action at a time. See [what was tested](docs/TESTING.md) before distributing it to customers.

## Start here

1. Install [Ollama](https://ollama.com/download) and open it.
2. Open Terminal on Mac or PowerShell on Windows. Run:

   ```sh
   ollama pull qwen3-vl:4b
   ```

   This downloads about 3.3 GB. A smaller option is `qwen3-vl:2b`. Model files are not included in this repository.
3. Install [Python 3.12](https://www.python.org/downloads/) and a current [Node.js LTS](https://nodejs.org/). On Windows, enable **Add Python to PATH** during installation.
4. Download or clone this repository into a folder you can write to.

   ```sh
   git clone https://github.com/suryavijayakumar03/stride-local.git
   cd stride-local
   ```
5. Run the setup file for your computer:
   - **Mac:** double-click `Setup Mac.command`.
   - **Windows:** double-click `Setup Windows.cmd`.
6. Launch:
   - **Mac:** double-click `Start Mac.command`.
   - **Windows:** double-click `Start Windows.cmd`.
7. In Stride, choose **Refresh**, select your model, and try **Write & plan** first.

If a Mac script cannot be opened, run it from Terminal: `bash "Setup Mac.command"`. Do not disable your computer’s security protections. See the [full setup guide](docs/SETUP.md) for permissions, errors, and the browser fallback.

## What you can do

| Feature | What it does today |
|---|---|
| Write & plan | Draft text, explain something, or make a plan with a local Ollama model. No screenshot. |
| Help on my screen | Capture the primary display, propose one action, and wait for your approval. |
| Reviewed desktop actions | Click, double-click, paste text, use selected shortcuts, scroll, or wait. |
| Task recipes | Save prompts on your device; import or export them as JSON. No blind coordinate replay. |
| Clear activity trail | See proposed and performed steps; export the current task log yourself. |
| Local engine check | See installed models, connection errors, and actual model response time. |
| Stop controls | Stop button, mouse-corner fail-safe, and Ctrl/Cmd + Shift + . in the desktop app. |
| Loop guard | Stop on a third identical proposed action and after 12 performed steps. |

## Your first screen task

1. Open a simple app, such as TextEdit or Notepad, on your **primary monitor**. Create a blank document yourself.
2. Place that app behind Stride. Choose **Help on my screen**.
3. Type: `Click the blank document, then type Hello, Stride. Do not save or send it.`
4. Choose **Let’s do this** and accept the screen-capture prompt.
5. Stride hides for capture, then returns with a proposal. Check the screenshot and proposed action.
6. Choose **Approve this step**. Stride hides, checks the screen has not materially changed, and performs one action.
7. Choose **Take a fresh look** to continue. Repeat until the result is correct.

The browser version does not hide itself. Switch to your target app during each four-second countdown. The target app must be the same app you captured. The screen comparison is a best-effort check, not a security guarantee.

## Local does not mean zero hardware cost

Local models do not need a hosted per-token API payment. They use your RAM, disk, CPU/GPU, battery, and electricity. Installation and model downloads need internet. Stride makes runtime AI requests only to `127.0.0.1:11434`. Your browser, operating system, Ollama, and apps being controlled may have their own network behavior.

Start with a small model and measure it on your actual laptop. Suggested starting points, **not benchmark guarantees**:

| Computer | Starting model |
|---|---|
| 8 GB RAM | Try `qwen3-vl:2b`; expect limits and potentially slow responses. |
| 16 GB RAM or more | Try `qwen3-vl:4b`. |
| 24–32 GB RAM or more | Evaluate `qwen3-vl:8b` after the smaller model works. |

Text-only models work in Write & plan. Screen mode requires a model that reports Ollama’s `vision` capability. Smaller models can make more mistakes. CPU-only inference can be slow.

## What is not included yet

- Continuous voice control or wake words.
- Unattended desktop clicks and background scheduling when closed.
- Multiple monitors, remote desktops, mobile devices, or Linux desktop support.
- Guaranteed task completion, universal app compatibility, or automatic undo.
- Signed/notarized commercial installers, auto-updates, checkout, or licence-key billing.

The model is instructed to hand off payments, passwords, destructive actions, and sending messages to the user. That instruction is **not a reliable semantic security boundary**. Always inspect every action. The low-level input system cannot know what a button or pasted text will do in every application.

## Development

```sh
# After setup
npm start

# Backend tests
.venv/bin/python -m unittest discover -s tests -v

# Browser tests (first run downloads Chromium)
npx playwright install chromium
npm run test:ui

# Browser-only mode: no Node.js needed
.venv/bin/python -m stride
```

On Windows, replace `.venv/bin/python` with `.venv\Scripts\python.exe`.

Read [architecture](docs/ARCHITECTURE.md), [security](SECURITY.md), and [packaging](docs/PACKAGING.md) before changing the action system.

## Research and launch notes

- [Customer pain points and source links](docs/RESEARCH.md)
- [Product roadmap and differentiation hypotheses](docs/ROADMAP.md)
- [A practical first-sales plan](docs/LAUNCH.md)
- [Setup and troubleshooting](docs/SETUP.md)
- [Privacy behavior](docs/PRIVACY.md)
- [Licences and dependencies](THIRD_PARTY_NOTICES.md)
- [GitHub publishing steps](docs/GITHUB.md)

The working name **Stride Local** has not been cleared for trademark availability. This project is independent of OpenAI and is not an official Skydive product. Research does not prove willingness to pay or guarantee sales.

## Licence

Original project code is MIT licensed. Model weights and dependencies have their own licences. Read [LICENSE](LICENSE) and [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md). Models are downloaded separately by the user.

