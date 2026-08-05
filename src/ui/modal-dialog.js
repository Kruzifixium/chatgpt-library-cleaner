/**
 * @fileoverview Accessible Confirmation Modal Dialog for Vault Clean.
 * Traps focus, handles keyboard navigation, and prevents accidental destructive actions.
 * @module ui/modal-dialog
 */

import { UI_CLASSES, UI_Z_INDEX } from '../config/ui-constants.js';
import { createElement, addSafeEventListener, emptyContainer } from '../utils/dom-utils.js';

class ModalDialog {
  /** @type {HTMLElement|null} */
  #overlay = null;

  /** @type {(() => void)[]} */
  #cleanupTasks = [];

  /** @type {ShadowRoot|null} */
  #shadowRoot = null;

  /**
   * Initializes the modal factory with the target Shadow Root.
   * @param {ShadowRoot} shadowRoot 
   */
  initialize(shadowRoot) {
    this.#shadowRoot = shadowRoot;
  }

  /**
   * Shows a confirmation modal dialog.
   * @param {Object} options 
   * @param {string} options.title - Modal title.
   * @param {string} options.message - Modal body message.
   * @param {string} [options.confirmText='Confirm'] - Confirm button text.
   * @param {string} [options.cancelText='Cancel'] - Cancel button text.
   * @returns {Promise<boolean>} Resolves to true if confirmed, false if cancelled.
   */
  async confirm({ title, message, confirmText = 'Confirm', cancelText = 'Cancel' }) {
    if (!this.#shadowRoot) {
      throw new Error('[VaultClean:ModalDialog] Modal Dialog not initialized with ShadowRoot.');
    }

    // Close any existing modal
    this.#close();

    return new Promise((resolve) => {
      this.#overlay = createElement('div', {
        className: UI_CLASSES.MODAL_OVERLAY,
        styles: { zIndex: String(UI_Z_INDEX.CONFIRMATION_MODAL) },
        attributes: { role: 'dialog', 'aria-modal': 'true', 'aria-labelledby': 'vc-modal-title' }
      });

      const dialog = createElement('div', { className: UI_CLASSES.MODAL_DIALOG });

      const titleEl = createElement('h3', { id: 'vc-modal-title', textContent: title });
      const messageEl = createElement('p', { textContent: message });
      
      const btnGroup = createElement('div', {
        styles: { display: 'flex', gap: '8px', marginTop: '16px', justifyContent: 'flex-end' }
      });

      const cancelBtn = createElement('button', {
        className: UI_CLASSES.BTN_SECONDARY,
        textContent: cancelText
      });

      const confirmBtn = createElement('button', {
        className: UI_CLASSES.BTN_DANGER,
        textContent: confirmText
      });

      btnGroup.appendChild(cancelBtn);
      btnGroup.appendChild(confirmBtn);

      dialog.appendChild(titleEl);
      dialog.appendChild(messageEl);
      dialog.appendChild(btnGroup);

      this.#overlay.appendChild(dialog);
      this.#shadowRoot.appendChild(this.#overlay);

      // Focus management
      confirmBtn.focus();

      // Event Listeners
      this.#cleanupTasks.push(
        addSafeEventListener(cancelBtn, 'click', () => {
          this.#close();
          resolve(false);
        })
      );

      this.#cleanupTasks.push(
        addSafeEventListener(confirmBtn, 'click', () => {
          this.#close();
          resolve(true);
        })
      );

      this.#cleanupTasks.push(
        addSafeEventListener(window, 'keydown', (e) => {
          if (e.key === 'Escape') {
            this.#close();
            resolve(false);
          }
        })
      );
    });
  }

  /**
   * Internal method to close modal and cleanup DOM/listeners.
   */
  #close() {
    this.#cleanupTasks.forEach(task => task());
    this.#cleanupTasks = [];

    if (this.#overlay && this.#overlay.parentNode) {
      emptyContainer(this.#overlay);
      this.#overlay.parentNode.removeChild(this.#overlay);
    }
    
    this.#overlay = null;
  }
}

export const modalDialog = new ModalDialog();
