# Third-party notices

Pixel's own code is MIT licensed. It bundles or depends on the following
components, each under its own license; the summary below is provided for
convenience and is not a substitute for the license files shipped with the
packages.

| Component | Use | License | Project |
| --- | --- | --- | --- |
| castLabs Electron for Content Security (ECS) | Desktop runtime (bundled Chromium + Node, Widevine support) | MIT (castLabs distribution) | https://github.com/castlabs/electron-releases |
| Google Widevine CDM | DRM component downloaded at runtime by Chromium's component updater; not bundled | Proprietary (Google/castLabs terms) | https://www.widevine.com |
| Chromium | Browser engine inside Electron | BSD-style and other open-source licenses | https://www.chromium.org |
| React / React DOM | Renderer UI | MIT | https://github.com/facebook/react |
| Vite | Build tool and dev server | MIT | https://github.com/vitejs/vite |
| TypeScript | Type checking and build tooling | Apache-2.0 | https://github.com/microsoft/TypeScript |
| Lucide | UI icons | ISC | https://github.com/lucide-icons/lucide |
| @ghostery/adblocker-electron | Privacy Shield filter engine | MPL-2.0 | https://github.com/ghostery/adblocker |
| prebuilt Ghostery/EasyList-compatible filter lists | Ad/tracker blocking rules | See Ghostery adblocker distribution | https://github.com/ghostery/adblocker |
| Fontsource — Inter Variable | Self-hosted Inter typeface | SIL Open Font License 1.1 (font); MIT (package) | https://fontsource.org/fonts/inter |
| Fontsource — Space Grotesk Variable | Self-hosted Space Grotesk typeface | SIL Open Font License 1.1 (font); MIT (package) | https://fontsource.org/fonts/space-grotesk |
| electron-builder | Desktop packaging (build-time) | MIT | https://github.com/electron-userland/electron-builder |
| electron-updater | GitHub Releases update checking and in-app update flow | MIT | https://github.com/electron-userland/electron-builder |
| castLabs EVS | Build-time Widevine VMP signing (not distributed) | Free castLabs service | https://github.com/castlabs/electron-releases/wiki/EVS |

Notes:

- The Privacy Shield's network/CSP/cosmetic filtering logic comes from
  Ghostery's adblocker project, which is distributed under the Mozilla Public
  License 2.0. The engine is bundled inside the packaged app; its package
  `LICENSE` file is included inside the app archive as well.
- The prebuilt filter lists are fetched and cached locally by the adblocker
  engine. They are separate from Pixel's own source code and may carry their
  own attribution terms.
- castLabs Electron's own `LICENSE.electron.txt` and Chromium's
  `LICENSES.chromium.html` are included alongside the runtime in the packaged
  application.
- The updater is built on electron-updater, part of the electron-builder
  project, and its MIT license.
- The Electron runtime is the castLabs Electron for Content Security fork. The
  Widevine CDM is not bundled with Pixel; it is downloaded into the user data
  directory by Chromium's component updater under Google's/castLabs' terms.
- Transitive dependencies not listed here remain under their respective
  licenses; their package metadata and license files are available in the
  dependency tree.
