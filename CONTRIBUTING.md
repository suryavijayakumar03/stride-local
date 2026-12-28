# Contributing

Use Python 3.12 and Node.js LTS. Run the setup script, then the backend and UI tests described in README.md.

When adding a desktop action:

1. Add a narrow schema and server-side validation.
2. Keep explicit, single-use approval.
3. Test cancellation, stale approvals, changed screens, unsupported values, and repeat behavior.
4. Test on both operating systems before advertising support.
5. Document any new permission, storage, clipboard, or network behavior.

Never add `eval`, arbitrary shell execution, or untrusted model HTML to make a task easier. Do not commit screenshots of real user desktops, credentials, model weights, or customer data. Use the disposable practice page for tests.

