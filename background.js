// ==========================================
// ぷろん君 - バックグラウンドスクリプト
// v1.1.0 - 独立ウィンドウ対応
// ==========================================

// ウィンドウIDを保持
let popupWindowId = null;

// 拡張機能アイコンクリック時に独立ウィンドウを開く
chrome.action.onClicked.addListener(async () => {
  // 既存のウィンドウがあるかチェック
  if (popupWindowId !== null) {
    try {
      const existingWindow = await chrome.windows.get(popupWindowId);
      // ウィンドウが存在する場合はフォーカス
      if (existingWindow) {
        await chrome.windows.update(popupWindowId, { focused: true });
        return;
      }
    } catch (e) {
      // ウィンドウが存在しない場合は新規作成
      popupWindowId = null;
    }
  }

  // 新しいウィンドウを作成
  const window = await chrome.windows.create({
    url: 'popup.html',
    type: 'popup',
    width: 450,
    height: 620,
    top: 100,
    left: 100
  });

  popupWindowId = window.id;
});

// ウィンドウが閉じられた時にIDをクリア
chrome.windows.onRemoved.addListener((windowId) => {
  if (windowId === popupWindowId) {
    popupWindowId = null;
  }
});
