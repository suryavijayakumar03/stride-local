> This page describes v0.1. See [the 0.2 guide](STUDIO.md) for new features, storage and limits.

# Setup in simple English

## What you need

- A Mac or Windows laptop with a normal desktop session.
- A local model. Start with Qwen3-VL 2B or 4B. A vision model can handle both writing and screen tasks.
- Free disk space for the model, Python, and Electron. Allow several GB beyond the download size.
- For source setup: Python 3.12 and Node.js LTS. Python 3.11–3.13 is the intended source range; 3.12 is the tested version.

The source targets current macOS and Windows 10/11. Hardware compatibility and performance are not certified. This build does not support Linux desktop actions. Windows ARM, Intel Mac, Retina scaling, and different GPU combinations need additional testing.

## Mac: first setup

1. Install Ollama from <https://ollama.com/download>. Open it.
2. Open Terminal. Run `ollama pull qwen3-vl:4b`.
3. Install Python 3.12 from python.org and Node.js LTS from nodejs.org.
4. Put the Stride folder somewhere convenient, such as Documents.
5. Double-click **Setup Mac.command**. It creates a private Python environment in this folder and installs the app dependencies. It does not modify your system Python packages.
6. When it finishes, double-click **Start Mac.command**.
7. Choose **Refresh**, then choose the model you downloaded.

If Finder will not run the script, open Terminal, type `cd `, drag the Stride folder into Terminal, and press Enter. Then run:

```sh
bash "Setup Mac.command"
bash "Start Mac.command"
```

## Windows: first setup

1. Install and open Ollama.
2. Open PowerShell and run `ollama pull qwen3-vl:4b`.
3. Install Python **3.12** from python.org. Select the Python launcher and **Add Python to PATH**.
4. Install Node.js LTS. Close and reopen any terminal windows afterward.
5. Extract the Stride ZIP. Do not run the scripts from inside the ZIP viewer.
6. Double-click **Setup Windows.cmd** and wait for it to finish.
7. Double-click **Start Windows.cmd**.
8. Choose **Refresh**, then choose your model.

The scripts use Command Prompt and do not require changing PowerShell’s execution policy. Do not run Stride as administrator.

## Allow screen access on Mac

Writing tasks do not need screen access. Screen tasks need permission to capture and control your desktop.

1. Open **System Settings → Privacy & Security**.
2. Open **Screen Recording** (the wording may include System Audio on your macOS version).
3. Enable access for the app or terminal launching Stride. macOS may identify Electron, Python, Terminal, or the packaged app depending on how you launched it.
4. Open **Accessibility** and enable the relevant app/terminal.
5. Quit and restart Stride after changing permissions.

If macOS does not show the app yet, start a screen task once, then check again. Stride never grants these permissions itself.

## Two task modes

**Write & plan:** Enter your question. Select **Let’s do this**. Your prompt goes to your local model; there is no screen capture. Answers are plain text, so model-generated HTML cannot run in the app.

**Help on my screen:** Open the target app on your primary monitor, behind Stride. Start a task and accept the capture prompt. Stride hides, captures the screen, and returns. Read the proposed action. Approve it only if the target and content are right. Choose **Take a fresh look** for the next step.

In browser mode, switch to the target app yourself during each four-second countdown. Keep the same app and window in place. A large change or different foreground app blocks execution and asks you to capture again.

## A practice page

The local server includes `/practice.html`. In browser mode, change the address from `http://127.0.0.1:PORT/` to `http://127.0.0.1:PORT/practice.html` in a second window. Use the actual port shown in your terminal. This pad has a text field and a button; it does not send or save content.

## Common problems

| What you see | What to do |
|---|---|
| Ollama is unavailable | Open Ollama. If it is not running as an app, run `ollama serve` in a separate terminal. Do not start a second server if one is already running. |
| No models found | Run `ollama pull qwen3-vl:4b`, wait for completion, and press Refresh. |
| Screen tasks need a vision model | Select Qwen3-VL. A text-only model such as Qwen2.5 works only in Write & plan. |
| A black or incomplete screenshot | Check Mac screen permissions, restart the launching app, and try an unprotected window. DRM-protected content may not capture. |
| Clicks do nothing | Check Mac Accessibility permission. On Windows, use a non-admin app outside UAC or secure desktops. |
| Screen changed | Put the same app back in front and use Take a fresh look. Do not approve an old screenshot. |
| Repeated action paused | Make the task more specific or complete that step manually. The app intentionally stops repeated clicks. |
| Very slow answers | Try 2B, close large apps, keep the laptop powered, and inspect `ollama ps`. Speed depends on model and GPU/RAM. |
| Stop still says finishing | No further action will run, but an in-flight Ollama request can take up to its timeout to return. Stop does not instantly unload the model. |
| Unsupported shortcut | The action vocabulary is intentionally small. Complete that operation manually. |
| Clipboard content changed | Typing uses paste. Plain-text clipboard contents are restored when possible; rich clipboard formats are not preserved. |
| npm or Python not found | Install the prerequisites, close the terminal, and reopen it. Read the setup error rather than repeatedly rerunning it. |

## Smaller and larger models

```sh
ollama pull qwen3-vl:2b
ollama pull qwen3-vl:4b
# Optional, for more capable hardware:
ollama pull qwen3-vl:8b
```

Only download what you need. `ollama list` shows installed models. To remove a model you no longer want, run `ollama rm MODEL_NAME` yourself. Stride does not automatically install, delete, or update models.

Qwen3-VL’s library page lists a minimum Ollama version of 0.12.7; use a current stable Ollama build. See <https://ollama.com/library/qwen3-vl>.

For Ollama’s own local-only setting and troubleshooting, see <https://docs.ollama.com/faq> and <https://docs.ollama.com/troubleshooting>. Stride does not change your Ollama configuration.

## Browser-only launch

Node.js is optional if you only want the browser interface. After Python setup:

```sh
# Mac
.venv/bin/python -m stride
```

```bat
REM Windows
.venv\Scripts\python.exe -m stride
```

The server binds to 127.0.0.1 on port 47831 by default. A stable port keeps browser recipes available across restarts. A custom `--port` uses separate local storage. If the port is occupied, close the other Stride instance before launching. It is not a website to expose publicly or share across a network. Close the terminal or press Ctrl+C to stop it. Browser mode has no global keyboard stop shortcut; use the Stop button or mouse-corner fail-safe.

