# Third-party components

Original Stride code uses the MIT licence in `LICENSE`. That does not relicense dependencies, model weights, or third-party trademarks.

## Components used

| Component | Purpose | Licence / reference |
|---|---|---|
| Ollama | Separately installed local model runtime | [MIT](https://github.com/ollama/ollama/blob/main/LICENSE). Not bundled. |
| Qwen3-VL | Recommended separately downloaded vision model | Check the exact model’s [licence](https://ollama.com/library/qwen3-vl:4b/license) and upstream model card. The referenced 4B tag presents Apache 2.0. No weights are included. |
| Python | Sidecar runtime | Python Software Foundation licence; included with the runtime distribution. |
| Electron | Desktop shell | MIT plus bundled Chromium and other third-party notices. Preserve the notices supplied by Electron. |
| PyAutoGUI | Mouse and keyboard input | BSD-3-Clause. |
| MSS | Screen capture | MIT. |
| Pillow | Image resizing and comparison | HPND. |
| pyperclip | Unicode paste and text clipboard handling | BSD-3-Clause. |
| PyObjC components | macOS bridge | MIT. |
| Playwright | Development browser tests | Apache 2.0. Not part of the runtime UI. |
| Electron Builder | Development packaging | MIT; its transitive dependencies have separate notices. |
| PyInstaller | Development bundling | GPL with the project’s bootloader exception; review its distribution terms. |

The installed Python distribution inventory is in [docs/python-dependencies.json](docs/python-dependencies.json). Available package licence files were copied to [docs/dependency-licenses](docs/dependency-licenses). `requirements.lock` and `package-lock.json` record versions used for repeatable dependency installation. Generated packages preserve Electron’s own licence resources.

This inventory is a starting point, not a legal audit. Before public distribution, check the exact release artifact, its complete dependency tree, and any platform-specific libraries. If you bundle models later, preserve their required licence, attribution, and notice files and check redistribution terms. Keep the model publisher’s licence distinct from Ollama’s runtime licence.

No OpenAI code, logo, recordings, or model weights are included. The UI uses system fonts and original CSS/SVG artwork. The product name is a working name and has not been trademark-cleared.

