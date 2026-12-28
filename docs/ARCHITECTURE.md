> This page describes v0.1. See [the 0.2 guide](STUDIO.md) for new features, storage and limits.

# Architecture

## How a task works

```mermaid
flowchart LR
  U[User prompt] --> UI[Local interface]
  UI --> S[Loopback Python server]
  S --> O[Local Ollama model]
  O --> V[Validate one action]
  V --> R[User reviews proposal]
  R --> G[Check foreground and screen]
  G --> D[Desktop input adapter]
  D --> N[User requests next step]
  N --> S
```

The Electron shell starts a local Python sidecar. The same UI can run in a browser. Port 47831 is the stable default so localStorage survives restarts; the session token is still randomized each launch. No cloud account or remote inference service is implemented.

## Files

| File | Responsibility |
|---|---|
| `stride/server.py` | HTTP routes, loopback binding, session-token authentication, origin/host checks, CSP. |
| `stride/engine.py` | Task lifecycle, explicit approval, cancellation, step limits, repeat detection. |
| `stride/ollama_client.py` | Fixed local Ollama endpoint, installed-model check, remote-model rejection. |
| `stride/policy.py` | Validate typed JSON actions independently of the model’s schema. |
| `stride/desktop.py` | Primary-screen capture, foreground identity, change check, input execution. |
| `desktop/main.cjs` | Sidecar process, sandboxed window, conceal/reveal, emergency shortcut. |
| `ui/` | Plain HTML/CSS/JavaScript. No external fonts, scripts, CDNs, or trackers. |
| `tests/` | State-machine, API, model-policy, and browser tests. |

## Screen-mode state machine

`checking → countdown → thinking → review → countdown → ready`

The user explicitly requests the next look. A model can also return `ask` (question), `done`, or an invalid action (error). Stop revokes the current approval and discards late model output. Only one worker runs at a time. An old approval ID cannot be reused.

The model sees the current screenshot and the last eight performed actions. It does not receive previous screenshots. Images are downscaled to fit 1280 × 900 before sending; context is capped at 8192 tokens and generation at 1000 output tokens. These are practical starting limits, not guarantees of low latency.

## Coordinate and focus behavior

The model uses a normalized 0–1000 coordinate system. The executor maps this into PyAutoGUI’s primary-screen coordinate system, avoiding the fail-safe corners. macOS foreground identity uses NSWorkspace; Windows uses the active window handle. The image comparison checks a downsampled mean color difference and foreground identity before executing.

This reduces common stale-screen mistakes. It cannot guarantee that an unchanged-looking button has the same meaning. Small target changes, animation, time-of-check/time-of-use races, unusual display scaling, or adversarial UI remain possible. Approval is necessary but not a complete security solution.

## What the model cannot directly access

There is no shell-execution API, arbitrary file-read/write API, plugin loader, network-fetch tool, or unrestricted keyboard-chord API. However, GUI actions can still have powerful effects inside the target app. Prompts instruct the model to avoid consoles and sensitive workflows; this is not enforcement of semantic intent.

## Persistence

Python keeps task content in memory. Recipes and the selected model are stored in browser/Electron localStorage. Export is user-initiated. No screenshots are written by the application. Operating-system swap/crash dumps and Ollama behavior are outside this guarantee. A packaged app uses Electron’s normal per-user application-data location for its UI profile.

## Next engineering investments

Add operating-system accessibility trees for accurate controls; app allowlists; foreground-target binding stricter than a process identity on Mac; local redaction regions; cancellable inference transport; and a hardware benchmark suite. Do not remove explicit approval until task-specific controls and evaluations justify it.

