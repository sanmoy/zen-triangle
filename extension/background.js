// Clicking the toolbar icon opens the game in a new tab (same as versions 1.4 and 1.5).
chrome.action.onClicked.addListener(() => {
  chrome.tabs.create({ url: chrome.runtime.getURL('index.html') });
});
