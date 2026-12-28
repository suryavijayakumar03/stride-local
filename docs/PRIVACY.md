> This page describes v0.1. See [the 0.2 guide](STUDIO.md) for new features, storage and limits.

# Privacy behavior of this prototype

This is a technical description, not a ready-made legal privacy policy for your business.

| Data | Where it goes | How long Stride keeps it |
|---|---|---|
| Writing prompt | Local Ollama at 127.0.0.1:11434 | Current process memory. |
| Screen image | Local Ollama after you start a screen task | Current frame/preview in memory until replaced, stopped, or closed. |
| Model answer and action details | Local UI and Python memory | Current task / process. |
| Saved recipe | Your browser/Electron profile’s local storage | Until you remove it or clear saved data. |
| Selected model | Local storage | Until cleared. |
| Exported recipe or log | File destination you choose | Until you delete the file. |

Stride has no analytics SDK, telemetry endpoint, user account, advertising pixel, or hosted inference path. It does not write prompt/screenshot logs to disk. The app does not control Ollama’s own caches, OS swap/crash records, or network requests performed by the applications you use.

The screen permission prompt covers the primary display, not just a selected window. Close private windows before starting. Screen tasks can expose every visible item on that display to the local model. No image redaction feature is implemented yet.

The Stop button clears the active screenshot preview and revokes pending actions. Starting a new task replaces the prior task state. Stop is not a secure-memory-erasure function.

If you add checkout, support email, crash reporting, updates, or analytics, document those additional data flows and applicable retention/rights procedures. A commercial privacy policy must describe the real business, not only this local app.

