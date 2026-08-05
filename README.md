# Vault Clean for ChatGPT

> **Vault Clean** is a high-performance, modular, and security-hardened Chrome Extension (Manifest V3) designed to clean and manage ChatGPT Library items safely, reliably, and efficiently.

---

## 📖 Overview

Vault Clean replaces fragile browser automation prototypes with a modern, production-grade architecture. Built from the ground up by applying senior software engineering practices, Vault Clean provides a resilient floating interface directly on the ChatGPT Library page (`https://chatgpt.com/library`).

It captures authentic request headers in volatile memory without ever saving sensitive auth tokens to disk, dynamically throttles API requests with exponential backoff, and executes library operations securely inside a host-isolated Shadow DOM.

---

## ✨ Features

- **🛡️ Secure Token Interception**: Authenticates cross-world communication (`MAIN` execution world $\leftrightarrow$ `ISOLATED` content script) using cryptographic single-use session tokens (`crypto.randomUUID()`).
- **⚡ High-Performance REST Engine**: Executes direct asynchronous batch operations with adaptive rate limiting and zero UI thread blocking.
- **🎨 Isolated Shadow DOM Overlay**: Renders a dark/light responsive interface hosted entirely inside a closed Shadow DOM (`attachShadow({ mode: 'closed' })`), rendering it completely immune to host CSS overrides and scripts.
- **🔄 SPA Route Aware Lifecycle**: Automatically detects Single Page Application (SPA) route changes (`pushState`, `popState`), cleanly mounting/unmounting UI elements and aborting pending background operations without memory leaks.
- **⏸️ Native AbortController Cancellation**: Allows immediate, clean user-triggered pauses or cancellations of all active network operations without leaving orphan requests.
- **📈 Cumulative Deletion Metrics**: Persists total cleaning statistics across browser restarts using `chrome.storage.local`.
- **🪵 Structured Execution Log**: Real-time log viewer providing granular operation feedback (DEBUG, INFO, WARN, ERROR).

---

## 🏗️ Architecture

Vault Clean is architected with strict adherence to the **Single Responsibility Principle (SRP)**, **High Cohesion**, and **Low Coupling**.

### Folder Structure

```
vault-clean/
├── manifest.json                 # Extension manifest (MV3)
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
│   ├── config/
│   │   ├── endpoints.js          # REST API path templates & endpoints
│   │   ├── selectors.js          # Layered DOM selectors & fallbacks
│   │   ├── timings.js            # Timing constants, retries & backoff configuration
│   │   ├── flags.js              # Feature flags & debug configuration
│   │   ├── ui-constants.js       # Z-index maps, themes & CSS namespaces
│   │   └── storage-keys.js       # Namespace key definitions for storage
│   │
│   ├── core/
│   │   ├── logger.js             # Multi-level structured logger
│   │   ├── state-store.js        # Centralized reactive store
│   │   ├── event-bus.js          # Internal pub/sub event bus
│   │   ├── lifecycle-manager.js  # Main mount/unmount & route orchestration
│   │   ├── secure-bridge.js      # Authenticated cross-world communication channel
│   │   └── message-types.js      # Message payload schemas & frozen enums
│   │
│   ├── services/
│   │   ├── storage-service.js    # Chrome local storage abstraction layer
│   │   ├── memory-store.js       # Volatile credential cache with TTL auto-purge
│   │   ├── rate-limiter.js       # Sliding-window rate limiter & backoff calculator
│   │   ├── api-client.js        # Native fetch API wrapper with AbortController
│   │   ├── strategy-factory.js   # Execution strategy resolver (REST API vs DOM Fallback)
│   │   ├── task-runner.js        # Concurrency queue executor with pause/resume support
│   │   └── deletion-engine.js   # Execution pipeline orchestrator
│   │
│   ├── observers/
│   │   ├── route-observer.js    # History & pushState location observer
│   │   └── dom-observer.js      # Targeted MutationObserver manager
│   │
│   ├── ui/
│   │   ├── ui-manager.js        # Shadow DOM container & lifecycle manager
│   │   ├── overlay-panel.js     # Draggable main floating container
│   │   ├── status-card.js       # Metrics & progress bar component
│   │   ├── modal-dialog.js      # ARIA-accessible verification confirmation modal
│   │   ├── log-viewer.js        # Real-time expandable execution log widget
│   │   └── theme-manager.js      # Dark/Light theme host state sync
│   │
│   └── utils/
│       ├── async-utils.js       # Exponential backoff & promise helpers
│       ├── dom-utils.js         # Safe XSS-proof DOM element builders
│       ├── header-utils.js      # Header parsing & normalization helpers
│       └── crypto-utils.js      # Session UUID token generation helpers
│
└── entrypoints/
    ├── main-hook.js             # MAIN world network request interceptor
    └── isolated-content.js      # ISOLATED world content script entry point
```

---

## 🚀 Installation & Setup

1. **Clone or Download** this repository to your local machine.
2. Open Google Chrome and navigate to `chrome://extensions/`.
3. Enable **Developer mode** using the toggle in the upper-right corner.
4. Click **Load unpacked**.
5. Select the `vault-clean` project directory.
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
- **No Background Service Worker**: Operates strictly within active tab content script contexts.
- **Volatile Credential Handling**: Authorization headers captured from network traffic are stored in volatile JavaScript memory (`MemoryStore`) with a Time-To-Live (TTL) expiration. They are never written to disk or extension storage.
- **XSS Immunity**: UI elements are constructed programmatically using safe DOM APIs (`document.createElement`, `textContent`). `innerHTML` is strictly forbidden.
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

### Environment Setup
No external build tools or transpilers are strictly required—Vault Clean uses native ES Modules supported out-of-the-box by modern Chromium browsers.

### Enabling Debug Logs
To enable detailed diagnostic logs in the browser console:
1. Open `src/config/flags.js`.
2. Set `DEBUG_MODE: true` and `LOG_LEVEL: 'DEBUG'`.
3. Reload the extension at `chrome://extensions/`.

---

## ❓ Troubleshooting

| Issue | Cause | Solution |
| :--- | :--- | :--- |
| Overlay panel does not appear | Path does not match `/library`. | Ensure you are on `https://chatgpt.com/library`. The extension unmounts automatically on non-library routes. |
| Status indicates "Auth Expired" | Network credentials haven't been captured yet or have expired. | Perform a single manual file click or refresh the page to let `main-hook.js` intercept fresh headers. |
| Rate-limit warnings in log | API request limit reached. | The extension automatically triggers adaptive exponential backoff. Sit back and allow it to resume naturally. |

---

## 📄 License

Distributed under the MIT License. See `LICENSE` for details.
