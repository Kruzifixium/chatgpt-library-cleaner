(async () => {
  try {
    await import(chrome.runtime.getURL('entrypoints/isolated-content.js'));
  } catch (err) {
    console.error('[VaultClean] Failed to dynamically load ISOLATED world ES module:', err);
  }
})();
