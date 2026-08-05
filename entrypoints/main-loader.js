(async () => {
  try {
    await import(chrome.runtime.getURL('entrypoints/main-hook.js'));
  } catch (err) {
    console.error('[VaultClean] Failed to dynamically load MAIN world ES module:', err);
  }
})();
