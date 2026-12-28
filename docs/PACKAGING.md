# Packaging and distribution

Source launch uses Python and Node.js. A packaged application bundles the Python sidecar and Electron, so a recipient should only need Ollama plus a model. Clean-machine verification is still required.

## Build on the target operating system

```sh
# Use .venv\Scripts\python.exe on Windows
.venv/bin/python -m pip install pyinstaller
.venv/bin/python scripts/build_server.py
npm ci
npm run dist
```

The Python builder creates `dist/stride-server/`. Electron Builder adds that folder to the desktop application. Installers go into `release/`.

For an unpacked local app without an installer:

```sh
npm run pack
```

Build Mac packages on Mac and Windows packages on Windows. A build uses the architecture of the runner/toolchain. Do not label an ARM Mac build universal. The included GitHub workflow provides a starting point for each OS, not proof of runtime compatibility.

## Release requirements

- Use your own bundle identifier, product name, and icons after checking naming rights.
- Configure Apple Developer ID signing and notarization for public Mac distribution.
- Configure Windows code signing and test SmartScreen/install behavior.
- Run clean-install and uninstall tests on every advertised architecture and supported OS version.
- Test screen permissions, Accessibility, different DPI scales, multiple keyboard layouts, and emergency stopping.
- Review complete bundled dependency notices and licences. Preserve Electron/Chromium and Python library notices in distributions.
- Publish supported models and the hardware on which workflows were measured.
- Do not bypass Gatekeeper, SmartScreen, or organizational security policy to market a “one-click” experience.

These credentials and commercial signing steps are not included. The local package, if supplied, is a development/beta artifact and is not notarized for public sale.

