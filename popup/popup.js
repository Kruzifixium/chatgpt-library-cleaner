document.addEventListener('DOMContentLoaded', () => {
  const statDeletedEl = document.getElementById('stat-deleted');
  const statTimeEl = document.getElementById('stat-time');
  const connectionDot = document.getElementById('connection-dot');
  const connectionText = document.getElementById('connection-text');
  const connectionSubtext = document.getElementById('connection-subtext');
  const btnOpen = document.getElementById('btn-open');
  const btnReset = document.getElementById('btn-reset');
  const healthCs = document.getElementById('health-cs');
  const healthAuth = document.getElementById('health-auth');

  // Load stats
  const loadStats = () => {
    chrome.storage.local.get(['vault_clean_total_deleted_count', 'vault_clean_last_cleanup_timestamp'], (result) => {
      const count = result.vault_clean_total_deleted_count || 0;
      const timestamp = result.vault_clean_last_cleanup_timestamp || 0;

      animateValue(statDeletedEl, parseInt(statDeletedEl.innerText) || 0, count, 1000);
      statTimeEl.innerText = formatTimeAgo(timestamp);
    });
  };

  loadStats();

  // Check connection and content script status
  chrome.tabs.query({ active: true, currentWindow: true }, (tabs) => {
    const tab = tabs[0];
    if (!tab) return;

    if (tab.url && tab.url.includes('chatgpt.com/library')) {
      connectionDot.classList.add('active');
      connectionText.innerText = 'Connected to Library';
      connectionSubtext.innerText = tab.url;

      // Ping content script
      chrome.tabs.sendMessage(tab.id, { type: 'VAULT_CLEAN_POPUP_STATUS_REQUEST' }, (response) => {
        if (chrome.runtime.lastError || !response) {
          healthCs.className = 'health-val err';
          healthCs.innerText = 'Not detected';
          healthAuth.className = 'health-val err';
          healthAuth.innerText = 'Unavailable';
        } else {
          healthCs.className = 'health-val ok';
          healthCs.innerText = 'Injected ✓';
          
          if (response.isAuthenticated) {
            healthAuth.className = 'health-val ok';
            healthAuth.innerText = 'Ready ✓';
          } else {
            healthAuth.className = 'health-val warn';
            healthAuth.innerText = 'Waiting...';
          }
        }
      });
    } else {
      connectionDot.classList.remove('active');
      connectionText.innerText = 'Disconnected';
      connectionSubtext.innerText = 'Please open ChatGPT Library';
      
      healthCs.className = 'health-val err';
      healthCs.innerText = 'Not active here';
      healthAuth.className = 'health-val err';
      healthAuth.innerText = 'Unavailable';
    }
  });

  // Buttons
  btnOpen.addEventListener('click', () => {
    chrome.tabs.create({ url: 'https://chatgpt.com/library' });
  });

  btnReset.addEventListener('click', () => {
    chrome.storage.local.set({
      vault_clean_total_deleted_count: 0,
      vault_clean_last_cleanup_timestamp: 0
    }, () => {
      loadStats();
    });
  });
});

// Helper: Animate number counting
function animateValue(obj, start, end, duration) {
  if (start === end) {
    obj.innerHTML = end;
    return;
  }
  let startTimestamp = null;
  const step = (timestamp) => {
    if (!startTimestamp) startTimestamp = timestamp;
    const progress = Math.min((timestamp - startTimestamp) / duration, 1);
    const easeOutQuart = 1 - Math.pow(1 - progress, 4);
    obj.innerHTML = Math.floor(easeOutQuart * (end - start) + start);
    if (progress < 1) {
      window.requestAnimationFrame(step);
    } else {
      obj.innerHTML = end;
    }
  };
  window.requestAnimationFrame(step);
}

// Helper: Format time ago
function formatTimeAgo(timestamp) {
  if (!timestamp || timestamp === 0) return 'Never';
  
  const seconds = Math.floor((new Date() - timestamp) / 1000);
  if (seconds < 0) return 'Just now';
  
  let interval = seconds / 31536000;
  if (interval > 1) return Math.floor(interval) + ' years ago';
  
  interval = seconds / 2592000;
  if (interval > 1) return Math.floor(interval) + ' months ago';
  
  interval = seconds / 86400;
  if (interval > 1) return Math.floor(interval) + ' days ago';
  
  interval = seconds / 3600;
  if (interval > 1) return Math.floor(interval) + ' hours ago';
  
  interval = seconds / 60;
  if (interval > 1) return Math.floor(interval) + ' minutes ago';
  
  return Math.floor(seconds) + ' seconds ago';
}
