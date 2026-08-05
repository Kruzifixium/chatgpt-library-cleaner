/**
 * @fileoverview Real-time Event Log Console UI for Vault Clean.
 * Displays formatted log messages and supports auto-scrolling.
 * @module ui/log-viewer
 */

import { UI_CLASSES } from '../config/ui-constants.js';
import { createElement, addSafeEventListener, emptyContainer } from '../utils/dom-utils.js';
import { logger } from '../core/logger.js';
import { LOG_LEVELS } from '../config/flags.js';

class LogViewer {
  /** @type {HTMLElement|null} */
  #container = null;
  /** @type {HTMLElement|null} */
  #logList = null;
  /** @type {(() => void)[]} */
  #cleanupTasks = [];

  /**
   * Mounts the log viewer inside the parent container.
   * @param {Element} parent 
   */
  mount(parent) {
    if (this.#container) return;

    this.#container = createElement('div', { className: UI_CLASSES.LOG_VIEWER });
    
    const header = createElement('div', {
      textContent: 'Execution Log',
      styles: {
        fontSize: '12px',
        fontWeight: 'bold',
        padding: '8px 12px',
        borderBottom: '1px solid var(--vc-border-color)',
        backgroundColor: 'var(--vc-bg-tertiary)',
        display: 'flex',
        justifyContent: 'space-between',
        cursor: 'pointer'
      }
    });

    const toggleIcon = createElement('span', { textContent: '▼' });
    header.appendChild(toggleIcon);

    this.#logList = createElement('div', {
      styles: {
        maxHeight: '150px',
        overflowY: 'auto',
        padding: '8px',
        fontSize: '11px',
        fontFamily: 'monospace',
        display: 'block' // Initially expanded
      }
    });

    this.#container.appendChild(header);
    this.#container.appendChild(this.#logList);
    parent.appendChild(this.#container);

    // Toggle expand/collapse
    let isExpanded = true;
    this.#cleanupTasks.push(
      addSafeEventListener(header, 'click', () => {
        isExpanded = !isExpanded;
        this.#logList.style.display = isExpanded ? 'block' : 'none';
        toggleIcon.textContent = isExpanded ? '▼' : '▶';
      })
    );

    // Subscribe to logger
    this.#cleanupTasks.push(
      logger.subscribe((entry) => this.#appendLog(entry))
    );
  }

  /**
   * Unmounts the log viewer.
   */
  unmount() {
    this.#cleanupTasks.forEach((task) => task());
    this.#cleanupTasks = [];

    if (this.#container && this.#container.parentNode) {
      emptyContainer(this.#container);
      this.#container.parentNode.removeChild(this.#container);
    }

    this.#container = null;
    this.#logList = null;
  }

  /**
   * Appends a new log entry to the UI list.
   * @param {import('../core/logger.js').LogEntry} entry 
   */
  #appendLog(entry) {
    if (!this.#logList) return;

    const time = new Date(entry.timestamp).toLocaleTimeString();
    let color = 'var(--vc-text-secondary)';
    
    switch (entry.level) {
      case LOG_LEVELS.ERROR: color = '#ef4444'; break;
      case LOG_LEVELS.WARN: color = '#eab308'; break;
      case LOG_LEVELS.INFO: color = '#3b82f6'; break;
    }

    const row = createElement('div', {
      className: UI_CLASSES.LOG_ENTRY,
      styles: { marginBottom: '4px', color, wordBreak: 'break-word' }
    });

    const timeSpan = createElement('span', {
      textContent: `[${time}] `,
      styles: { opacity: '0.7' }
    });

    const msgSpan = createElement('span', {
      textContent: entry.message
    });

    row.appendChild(timeSpan);
    row.appendChild(msgSpan);
    
    this.#logList.appendChild(row);

    // Keep log buffer size reasonable (max 100 entries)
    while (this.#logList.children.length > 100) {
      this.#logList.removeChild(this.#logList.firstChild);
    }

    // Auto-scroll to bottom
    this.#logList.scrollTop = this.#logList.scrollHeight;
  }
}

export const logViewer = new LogViewer();
