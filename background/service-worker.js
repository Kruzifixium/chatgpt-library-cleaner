chrome.runtime.onInstalled.addListener((details) => {
  if (details.reason === 'install') {
    chrome.storage.local.set({
      vault_clean_total_deleted_count: 0,
      vault_clean_ui_theme: 'dark',
      vault_clean_last_cleanup_timestamp: 0,
      vault_clean_active_filter_config: { selectedType: 'all', dateRange: 'all_time' }
    });
  }
});

// Minimal message relay if needed
chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  if (message.type === 'RELAY_TO_CONTENT') {
    // Forward to content script
    chrome.tabs.query({ active: true, currentWindow: true }, (tabs) => {
      if (tabs[0]) {
        chrome.tabs.sendMessage(tabs[0].id, message.payload);
      }
    });
  }
  return true; // Keeps message channel open for async response if needed
});

