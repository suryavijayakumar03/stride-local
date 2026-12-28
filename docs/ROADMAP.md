> This page describes v0.1. See [the 0.2 guide](STUDIO.md) for new features, storage and limits.

# Roadmap

## v0.1: delivered foundation

- Local model connection and useful text assistance.
- Reviewed screenshot-driven desktop actions.
- Saved, shareable prompt recipes.
- Task log and model-response timing.
- Small action vocabulary, repeat protection, stopping, stale-screen checks.
- Mac/Windows source setup, tests, and packaging workflow.

This is an engineering prototype. It is not yet a broadly validated consumer release.

## v0.2: make the first task dependable

1. Run a real-device matrix: Apple Silicon, Intel Mac, Windows with NVIDIA, Windows integrated graphics, common display scales.
2. Measure 20 representative tasks per supported app/model pair; publish success rates and median/p95 latency.
3. Add a hardware-fit wizard that runs an actual benchmark instead of guessing from RAM alone.
4. Improve foreground/window binding and explicit app allowlists.
5. Add signed Mac and Windows installers and test clean installs without Python/Node preinstalled.
6. Add an inference transport that can close a live request promptly after Stop.

Acceptance goal (proposed, not achieved): at least 8 of 10 pilot users reach their first useful result without live support, and no unapproved action occurs in the evaluation suite.

## v0.3: differentiated daily value

- Accessibility-tree targeting for named controls.
- Private screen regions with clear visual masking.
- Local push-to-talk with language packs; no always-on microphone by default.
- Recipe variables and an app-specific recipe library tested against current UI versions.
- Local task-result checks, with explicit uncertainty rather than assumed completion.

## Later, only after reliability improves

- Bounded multi-step execution in allowlisted apps.
- Multiple monitors and display-scaling calibration.
- Optional team recipe sharing with an explicit data model.
- Scheduling and unattended tasks with scoped permissions.

Do not add a large feature list to compensate for weak installation or poor action accuracy. Test whether users repeatedly finish one valuable task first.

