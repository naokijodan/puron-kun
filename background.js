// 拡張機能アイコンクリックでフローティングウィンドウを表示/非表示
chrome.action.onClicked.addListener((tab) => {
  chrome.tabs.sendMessage(tab.id, { action: 'toggleFloating' });
});
