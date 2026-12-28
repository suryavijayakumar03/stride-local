> This page describes v0.1. See [the 0.2 guide](STUDIO.md) for new features, storage and limits.

# Customer problems and product direction

Research date: 28 December 2026. This is a rapid desk-research brief, not a representative global survey. Sources include public user reports and official product documentation. Reports may concern older versions or already-fixed bugs. Their value is evidence of a problem pattern, not proof that a competitor is currently broken. No paid interviews, sales experiments, or country-level demand measurements were conducted.

## The useful opportunity

**Hypothesis:** some freelancers and small-business users want local desktop help without managing API billing, and will pay for an easy setup plus dependable support. “Everyone” is a broad long-term audience; it is not a practical first advertising segment. Start with one routine workflow on one hardware profile.

## What people report

| Pain point | Evidence | Our response | Confidence / limit |
|---|---|---|---|
| Local vision models consume more memory than expected | An Ollama issue describes RAM growth and GPU-loading problems with vision models. [Issue 14312](https://github.com/ollama/ollama/issues/14312) | Small-model choices, bounded context, image downscaling, plain hardware guidance. | Direct anecdotal report; not a prevalence estimate. |
| A model already loaded can still respond slowly | An Ollama report describes repeated loading overhead with a large vision model. [Issue 9311](https://github.com/ollama/ollama/issues/9311) | Display actual response duration; keep the selected model warm briefly. | Model/version-specific. No claim all current models behave this way. |
| Hardware acceleration can be confusing | A Windows user reports incomplete GPU use and slower responses. [Issue 17971](https://github.com/ollama/ollama/issues/17971) | Link to Ollama diagnostics; avoid “works smoothly on every laptop.” | One closed issue; performance requires local measurement. |
| Installation fails before users reach value | A Windows installer report describes a missing architecture property. [OpenInterpreter issue 1821](https://github.com/openinterpreter/openinterpreter/issues/1821) | Checked source setup, explicit prerequisites, browser fallback, error guidance. | Reported against another project’s installer. |
| Package names and launch commands confuse newcomers | Users discuss how to start Open Interpreter on Windows. [Issue 81](https://github.com/openinterpreter/openinterpreter/issues/81) | Double-click start files and simple-English steps. | Older report; still a testable usability hypothesis. |
| Agents repeat actions instead of finishing | A Browser Use report describes an endless action loop. [Issue 875](https://github.com/browser-use/browser-use/issues/875) | Repeat detection, a step limit, one action at a time, a visible trail. | One task/model configuration; not a benchmark comparison. |

## What official documentation establishes

1. **Skydive already supports real-time steering and interruption.** Do not market basic interruption as a new invention. [Skydive guide](https://learn.chatgpt.com/docs/features/skydive)
2. **Access can depend on plan, region, and usage allowance.** A local alternative may appeal to users who prefer hardware-based costs, but their willingness to pay remains untested. [Skydive availability](https://help.openai.com/en/articles/20001745-using-skydive-on-mac-and-windows)
3. **Ollama supports structured responses, including vision inputs.** This makes constrained action proposals practical; it does not make the model’s decisions correct. [Structured outputs](https://docs.ollama.com/capabilities/structured-outputs)
4. **Qwen3-VL offers multiple model sizes.** Its published library supports a useful small/medium/large setup path. [Model library](https://ollama.com/library/qwen3-vl)
5. **PyAutoGUI’s documented primary-monitor limitation constrains this prototype.** Multi-monitor behavior is not advertised. [PyAutoGUI FAQ](https://pyautogui.readthedocs.io/en/latest/index.html)

## Differentiation worth testing

| Proposal | Included now? | Positioning evidence |
|---|---|---|
| User-selected local Ollama models, no hosted inference fee from Stride | Yes | A concrete implementation choice; not proof nobody else offers it. |
| Recipe export/import without replaying old coordinates | Yes | Lets users share instructions while re-evaluating the current screen. |
| Per-task response timing and an exportable action trail | Yes | Makes troubleshooting more observable. |
| Hardware-fit wizard with measured task success and latency | No, next | Would directly address memory/speed uncertainty. |
| User-drawn private zones excluded from screenshots | No, next | Privacy hypothesis; needs careful coordinate and redaction design. |
| Accessibility-tree actions instead of screenshot-only clicks | No, next | Could improve targeting accuracy and reduce inference cost. |
| Local multilingual voice and push-to-talk | No, later | Attractive for India and other multilingual markets; requires separate model, language, latency, and licence testing. |

We have **not** verified that these features are absent from every Skydive version or competitor. Market them as what Stride does, not as unsupported exclusivity claims.

## Geographic limits

Public GitHub issues do not reliably identify a person’s country. We did not infer nationality from names or language. This research cannot establish demand in the US, UK, EU, India, Japan, the Middle East, or Africa separately.

For country-specific evidence, recruit testers in the actual countries you plan to serve. Compare hardware, language, supported apps, payment preferences, setup time, and support needs. Do not treat “EMEA” as one customer segment.

## Smallest useful validation study

Recruit 10 people: 5 Windows users and 5 Mac users, with more than one RAM tier. Start with freelancers who already write follow-ups or use unfamiliar business software.

Ask them to complete three tasks without coaching:

1. Install, connect, and generate a short writing result.
2. Use a screen task to find a setting in an app.
3. Save and reuse a recipe the following day.

Record install completion, time to first result, task success, incorrect actions proposed, intervention count, response latency, and whether the same user returns. Ask what they would pay only after they experience the product. A paid pilot is stronger evidence than compliments.

Do not buy broad paid traffic until users can install successfully and finish the advertised workflow. A few anecdotes justify investigation, not revenue forecasts.

