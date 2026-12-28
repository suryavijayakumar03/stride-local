# Stride Local 0.2 • Local tools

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
- **Sort folder & find duplicates** scans up to 500 visible regular files in one folder. Compare the preview before moving. Duplicate detection compares files up to 64 MB each. All copies are retained. The app creates folders by extension. Filesystems without hard links may skip moves. **Undo folder sort** restores unchanged files if their old names are available. Undo lasts until another confirmed sort or exit. Empty folders may remain.

## Automate a writing routine

1. In Write & plan, enter “Draft a proposal for a three-day website project”. Select **Add current prompt**.
2. Replace it with “Turn this proposal into a short client email”. Add that step too.
3. Choose a model and select **Run steps**. Each step receives up to 5,500 characters from the prior result. Only the final answer remains. Include necessary details in your prompts. Attachments and personal preferences are excluded from workflows.
4. To repeat daily, set a local time and enable the schedule. Keep Stride open and the computer awake. A busy app can skip the run. Missed runs are not retried. Scheduled output can replace the previous result. Disable the schedule before leaving your workspace if needed.
5. Clear steps when finished. The workflow holds up to six prompts. It records writing instructions only. Desktop actions still require approval.

## Validation and release limits

31 Python and 8 browser tests passed on the development Mac. A bundled app test used temporary files and automated dialog choices to check RAM detection, CSV reading, XLSX creation, sorting and undo. The workflow test used simulated model responses. Voice, actual scheduled execution, mask positioning, real-world document quality and Windows builds still need validation. No signing, billing, paid access controls or public v0.2 release are included. The original demo and v0.1 validation record cover the earlier version.
