(async () => {
  try {
    // 1. Inject the MAIN world hook via a <script> tag since MAIN world
    //    content scripts cannot access chrome.runtime.getURL.
    const mainHookUrl = chrome.runtime.getURL('entrypoints/main-hook.js');
    const script = document.createElement('script');
    script.type = 'module';
    script.src = mainHookUrl;
    
    await new Promise((resolve, reject) => {
      script.addEventListener('load', () => {
        script.remove();
        resolve();
      });
      script.addEventListener('error', () => {
        console.error('[VaultClean] Failed to inject MAIN world hook script.');
        script.remove();
        reject(new Error('Script injection failed'));
      });
      (document.head || document.documentElement).appendChild(script);
    });
  } catch (err) {
    console.error('[VaultClean] Failed to inject MAIN world script tag:', err);
  }

  try {
    // 2. Load the ISOLATED world application module AFTER the hook is ready
    await import(chrome.runtime.getURL('entrypoints/isolated-content.js'));
  } catch (err) {
    console.error('[VaultClean] Failed to dynamically load ISOLATED world ES module:', err);
  }
})();
