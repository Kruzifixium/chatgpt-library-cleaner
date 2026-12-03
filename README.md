# Vault Clean for ChatGPT

> **Vault Clean** is a high-performance, modular, and security-hardened Chrome Extension (Manifest V3) designed to clean and manage ChatGPT Library items safely, reliably, and efficiently.

---

## 📖 Overview

Vault Clean replaces fragile browser automation prototypes with a modern, production-grade architecture. Built from the ground up by applying senior software engineering practices, Vault Clean provides a resilient floating interface directly on the ChatGPT Library page (`https://chatgpt.com/library`).

It captures authentic request headers in volatile memory without ever saving sensitive auth tokens to disk, dynamically throttles API requests with exponential backoff, and executes library operations securely inside a host-isolated Shadow DOM.

---

## ✨ Features

- **🛡️ Secure Token Interception**: Authenticates cross-world communication (`MAIN` execution world ↔ `ISOLATED` content script) using cryptographic single-use session tokens (`crypto.randomUUID()`).
- **⚡ High-Performance REST Engine**: Executes direct asynchronous batch operations with adaptive rate limiting to prevent `HTTP 429` blocks, with zero UI thread blocking.
- **🎨 Isolated Shadow DOM Overlay**: Renders a dark/light responsive interface hosted entirely inside a closed Shadow DOM (`attachShadow({ mode: 'closed' })`), rendering it completely immune to host CSS overrides and malicious DOM scraping. Anchored intuitively to the bottom-right of the screen for non-intrusive access.
- **🔄 SPA Route Aware Lifecycle**: Automatically detects Single Page Application (SPA) route changes across execution worlds, cleanly mounting/unmounting UI elements and aborting pending background operations without memory leaks.
- **⏸️ Native AbortController Cancellation**: Allows immediate, clean user-triggered pauses or cancellations of all active network operations without leaving orphan requests in flight.
- **📈 Cumulative Deletion Metrics**: Persists total cleaning statistics across browser restarts using `chrome.storage.local`.
- **🪵 Structured Execution Log**: Real-time scrolling log viewer providing granular operational feedback (DEBUG, INFO, WARN, ERROR).

---

## 🏗️ Architecture

Vault Clean is architected with strict adherence to the **Single Responsibility Principle (SRP)**, **High Cohesion**, and **Low Coupling**.

### Native ES Module Implementation (Manifest V3)

Vault Clean utilizes **Native ES Modules** without the need for complex external bundlers (Webpack/Rollup). To comply with Chrome Manifest V3 statically declared content script limitations, the extension utilizes dynamic classic script loaders (`main-loader.js`, `isolated-loader.js`) that securely `import()` the modular application tree via `web_accessible_resources`.

### Folder Structure

```
vault-clean/
├── manifest.json                 # Extension manifest (MV3) with web_accessible_resources
├── README.md                     # Comprehensive documentation
├── LICENSE                       # License information
│
├── assets/
│   └── icons/                    # Extension action icons
│       ├── icon-16.png
│       ├── icon-48.png
│       └── icon-128.png
│
├── css/
│   ├── components.css            # Modular UI component styles
│   └── vault-clean.css           # Design tokens, variables & layout reset
│
├── src/
│   ├── config/                   # Constants, timings, selectors, flags
│   ├── core/                     # State store, pub/sub event bus, messaging schemas, secure bridge
│   ├── services/                 # REST client, rate limiters, storage abstractions, task queues
│   ├── observers/                # SPA Route interceptors & DOM mutation observers
│   ├── ui/                       # Shadow DOM components, modal dialogs, status cards
│   └── utils/                    # XSS-proof DOM builders, crypto nonces, async delays
│
└── entrypoints/
    ├── isolated-loader.js        # MV3 dynamic ES module loader for the isolated world
    ├── main-hook.js              # MAIN world network request interceptor & SPA route hook
    └── isolated-content.js       # ISOLATED world application bootstrapper
```

---

## 🚀 Installation & Setup

No external build tools or transpilers are strictly required—Vault Clean uses native ES Modules supported out-of-the-box by modern Chromium browsers.

1. **Clone or Download** this repository to your local machine.
2. Open Google Chrome and navigate to `chrome://extensions/`.
3. Enable **Developer mode** using the toggle in the upper-right corner.
4. Click **Load unpacked**.
5. Select the `chatgpt-library-cleaner` project directory.
6. Open your browser and navigate to `https://chatgpt.com/library`.

---

## 🔒 Permissions & Security Model

Vault Clean adheres strictly to the **Principle of Least Privilege**.

### Required Permissions

| Permission | Purpose |
| :--- | :--- |
| `storage` | Used exclusively to save and retrieve the cumulative total number of cleaned items across browser sessions. |

### Host Permissions

| Host Match | Purpose |
| :--- | :--- |
| `https://chatgpt.com/*` | Required to inject content scripts into the ChatGPT library interface and intercept authorization headers locally. |

### Security Guarantees
- **No Background Service Worker**: Operates strictly within active tab content script contexts to prevent persistent memory overhead.
- **Volatile Credential Handling**: Authorization headers captured from network traffic are stored in volatile JavaScript memory (`MemoryStore`) with a Time-To-Live (TTL) expiration. They are **never** written to disk or extension storage.
- **XSS Immunity**: UI elements are constructed programmatically using safe DOM APIs (`document.createElement`, `textContent`). The use of `innerHTML` is strictly forbidden.
- **Message Integrity**: Inter-world messages are validated against origin checks and single-use UUID signature tokens.

---

## ⚙️ Configuration & Customization

All operational parameters are centralized within `src/config/`:

- **`timings.js`**: Adjust request concurrency, delay ranges, max retries, and exponential backoff multipliers.
- **`selectors.js`**: Update DOM selectors if ChatGPT modifies its UI structure.
- **`flags.js`**: Toggle verbose logging (`DEBUG` level) or switch execution strategies.
- **`endpoints.js`**: Configure REST API template paths.

---

## 🛠️ Development & Debugging Guide

### Enabling Debug Logs
To enable detailed diagnostic logs in the browser console or the floating UI log viewer:
1. Open `src/config/flags.js`.
2. Set `DEBUG_MODE: true` and `LOG_LEVEL: 'DEBUG'`.
3. Reload the extension at `chrome://extensions/`.

---

## ❓ Troubleshooting

| Issue | Cause | Solution |
| :--- | :--- | :--- |
| Overlay panel does not appear | Path does not match `/library`. | Ensure you are on `https://chatgpt.com/library`. The extension unmounts automatically on non-library routes. |
| Status indicates "Waiting for Token..." | Network credentials haven't been captured yet or have expired. | Perform a single manual file click or refresh the page to let `main-hook.js` intercept fresh headers. |
| Rate-limit warnings in log | API request limit reached. | The extension automatically triggers adaptive exponential backoff. Sit back and allow it to resume naturally. |
| Syntax Error: import statement | Missing loaders in Manifest. | Ensure you are using the modern MV3 dynamic loaders in `manifest.json`. Do not point the manifest directly to ES modules. |

---

## 🗃️ Local Archive Organizer

Vault Clean also ships a small, dependency-free Python CLI for the local ChatGPT Library archive built outside the browser extension.

Default database:

```
~/Library/Archive/ChatGPT/Library-Archive/DB/archive.db
```

Examples:

```bash
python3 tools/library_archive.py stats
python3 tools/library_archive.py search PianoX --limit 20
python3 tools/library_archive.py list --category image --limit 100
python3 tools/library_archive.py locate <sha256>
python3 tools/library_archive.py verify
```

The archive database and asset files are intentionally **not** stored in GitHub. GitHub stores the organizer code, tests and documentation; the local machine stores the actual library content.

## 📄 License

Distributed under the MIT License. See `LICENSE` for details.
