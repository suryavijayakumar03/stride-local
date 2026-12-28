# Stride Local 0.2 • Local tools

> **Data-safety warning (28 Dec 2026):** File sorting and undo are **temporarily disabled** in the current source due to an unresolved data-loss race (TOCTOU between link and unlink). **Old packaged builds may not be protected** — they may still contain the unguarded sort/undo code. **Already-running instances may not be protected** — they may have old module code loaded in memory. Do not use the sort or undo operations in any build or running process until a verified safe design is implemented, the app is rebuilt from guarded source, and the resulting package is independently verified. A newly started process loading the current guarded source will refuse sort/undo at the entry point; this does not by itself prove a rebuilt package is safe — the package must be verified separately.

Open the Apple Silicon DMG, drag Stride Local into Applications and launch it. This development build is unsigned and may be blocked by macOS. The source setup in SETUP.md is an alternative. On Windows use the source setup or build NSIS with the existing build workflow. Ollama and its models are separate installs. Open Ollama and run `ollama pull qwen3-vl:2b` if you need a small vision model.

From Workspace, choose **Show tools**. Use the desktop app for native file tools, pinning and dictation.

![Studio controls](studio.png)

## Read and write

- Choose **Open document or email**. Pick a text PDF, Word DOCX, CSV, Excel XLSX, TXT, Markdown or plain-text EML message. Edit the suggested question and start a writing task. Ask follow-up questions while the file stays attached. Each request includes the same extract without previous answers. Choose **Remove document** when finished.
- Only the first 6,000 extracted characters are used. PDFs use up to 30 pages. Scans need separate OCR. Word uses body paragraphs. Email attachments and HTML-only mail are excluded. No mailbox login or sending.
- **Clean Excel or CSV** trims spaces, removes blank and repeated rows, adds filters and a summary. Pick a new filename. Only the first sheet is copied, as text. Dates, formulas, styles and charts are not preserved. Formula cells use cached values when available. Use UTF-8 CSV. Limits are 16 MB input, 10,000 rows and 100 columns. Use trusted documents.
- **Reply language** and **Remember my preferences** add instructions to ordinary prompts. Try “Tamil” and “Keep answers under 80 words”. Quality depends on your model. Clear fields to forget them. Keep private information out of saved settings.

## Control the workspace

- **Dictate** uses six seconds of microphone audio. Download a compatible language pack from [Vosk models](https://alphacephei.com/vosk/models), check its licence and extract it. Choose the folder containing am and conf. Confirm recording, allow microphone access and speak. Review the transcript in the task box. Restart to switch speech packs. This feature is experimental. First load can delay recording.
- **Pin window** keeps Stride above other apps. Press Cmd or Ctrl + Shift + Space to bring it forward when the shortcut is available.
- **Suggest a model** uses installed RAM to recommend a size. It does not benchmark your GPU.
- **Hide a screen area** accepts left, top, right and bottom percentages. Enter 0,0,100,15 to conceal the top 15 percent. The full display is captured in memory for comparison. The rectangle is blacked out in the image sent to Ollama and in the preview. It does not block clicks or recognize secrets. Start a new screen task after editing the mask.
- **Sort folder & find duplicates** — **temporarily disabled** pending resolution of a data-safety issue in the file-move subsystem (TOCTOU race between link and unlink can cause data loss to concurrent processes). The source code guard (`SORT_DISABLED=true` in `desktop/tools.cjs`) blocks scan and undo at the entry point. Existing packaged builds that predate this guard may not be protected. Already-running instances may still have old module code loaded in memory. A newly started process running directly from the current guarded source will refuse sort/undo; a rebuilt package requires separate verification that the guard is present and effective. The feature will be re-enabled only after a validated safe design is implemented and verified. When eventually re-enabled: scans up to 500 visible regular files in one folder. Compare the preview before moving. Duplicate detection compares files up to 64 MB each. All copies are retained. The app creates folders by extension. Filesystems without hard links may skip moves. **Undo folder sort** restores unchanged files if their old names are available. Undo lasts until another confirmed sort or exit. Empty folders may remain.

## Automate a writing routine

1. In Write & plan, enter “Draft a proposal for a three-day website project”. Select **Add current prompt**.
2. Replace it with “Turn this proposal into a short client email”. Add that step too.
3. Choose a model and select **Run steps**. Each step receives up to 5,500 characters from the prior result. Only the final answer remains. Include necessary details in your prompts. Attachments and personal preferences are excluded from workflows.
4. To repeat daily, set a local time and enable the schedule. Keep Stride open and the computer awake. A busy app can skip the run. Missed runs are not retried. Scheduled output can replace the previous result. Disable the schedule before leaving your workspace if needed.
5. Clear steps when finished. The workflow holds up to six prompts. It records writing instructions only. Desktop actions still require approval.

## Validation and release limits

31 Python and 8 browser tests pass on the development Mac (28 Dec 2026, macOS 27.2.1, Apple Silicon, Python 3.12, Electron 45.8.2). Sorting and undo are **temporarily disabled** in source (see above); historical caller tests covering the scan/undo code paths (6/6 pre-guard, 28 Dec 2026) are archived as evidence but no longer exercise the guarded production tree. Guard behavioral tests (11/11, `test_guard.cjs`) verify the entry points return the unavailable message with zero instrumented dialog/worker/fs.link/fs.unlink/fs.mkdir calls; this instruments a subset of fs mutations, not all possible ones. Production move() regression tests (7 actual calls + 1 filesystem demonstration + 4 caller-replica simulations, `test_move.cjs`) and fault-injection tests (5/5 including TOCTOU data-loss race characterization, `test_move_fault.cjs`) pass. The workflow test used simulated model responses. Voice, actual scheduled execution, mask positioning, real-world document quality, Windows builds, packaged-app behavior and already-running-instance coverage still need validation. No signing, billing, paid access controls or public v0.2 release are included. The original demo and v0.1 validation record cover the earlier version. The TOCTOU data-loss race in the file-move subsystem is an unresolved release blocker; the source guard does not fix existing packaged builds or already-running instances.
