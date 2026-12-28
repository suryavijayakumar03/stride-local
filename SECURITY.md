# Security and responsible use

Stride is an early desktop-control prototype. Use it with non-sensitive test tasks first. It is not a sandbox for hostile documents or websites.

## Controls implemented

- Local server bound to 127.0.0.1, not 0.0.0.0.
- Random per-launch API token, strict Host and Origin checks, no permissive CORS.
- No arbitrary static-file paths, no remote Ollama URL setting, no proxy forwarding.
- Installed local models only; known cloud and remote model metadata rejected.
- Sandboxed Electron renderer, context isolation, no renderer Node integration.
- Model text rendered with textContent. No HTML or Markdown execution.
- One typed, validated action per single-use approval; no automatic action chain.
- Foreground and screen-change checks, bounded step count, repeat detection.
- Stop invalidates pending approvals; late model responses cannot resume a stopped task.

## Important limitations

Screen content can contain prompt injection. A malicious page can influence a model into proposing an unwanted action. The system prompt is not an enforcement boundary. A click, paste, or Enter key can delete, send, purchase, or run something depending on the target app. Do not approve operations in terminals, developer consoles, payment flows, password fields, or destructive dialogs.

The current adapter is not application-allowlisted and does not have reliable semantic knowledge of buttons. The screenshot comparison is heuristic. macOS app identity is process-level, not a guarantee of the same document window. Stop cannot undo an input already dispatched.

Typing temporarily uses the system clipboard. Text is restored when possible, but rich formats are not. Other local applications may observe clipboard contents. Do not type secrets through this beta.

Local authentication protects against ordinary cross-origin browser requests; it does not defend against malicious software already running as the same OS user. Do not expose the server through a proxy, public tunnel, or remote binding.

## Before a paid public release

Complete independent security review, platform testing, app allowlists, consent/error-path testing, dependency review, signing/notarization, support and incident handling. Review all release-bundled dependency licences. CI source tests are not a penetration test.

## Reporting an issue

For security vulnerabilities, use the repository’s private **Security → Report a vulnerability** feature. For ordinary bugs, open a GitHub issue. Do not include private screenshots, secrets, or customer information in public reports.

