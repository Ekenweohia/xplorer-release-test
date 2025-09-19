let _timer = null;

function clearKillTimer() {
  if (_timer) {
    clearTimeout(_timer);
    _timer = null;
  }
}

/**
 * Show the kill button in the renderer after durationMs.
 * @param {BrowserWindow} win - the BrowserWindow to target
 * @param {number} durationMs - milliseconds until the button appears
 */
function setupKillTimer(win, durationMs) {
  clearKillTimer();
  if (!win || win.isDestroyed()) return;

  // Immediately show button (your code had it uncommented)
  win.webContents.send("show-kill-button"); 

  // If you wanted it delayed instead, uncomment this part:
  // _timer = setTimeout(() => {
  //   if (win && !win.isDestroyed()) {
  //     win.webContents.send("show-kill-button"); 
  //   }
  // }, Math.max(0, Number(durationMs) || 0));
}

/**
 * Schedule a kill button to appear at an absolute Date object / timestamp.
 * @param {BrowserWindow} win
 * @param {Date|number} when - Date or timestamp (ms)
 */
function scheduleKillAt(win, when) {
  const target = (when instanceof Date) ? when.getTime() : Number(when);
  const ms = target - Date.now();
  if (ms <= 0) {
    // Show immediately
    if (win && !win.isDestroyed()) {
      win.webContents.send("show-kill-button");
    }
    return;
  }
  setupKillTimer(win, ms);
}

/**
 * Show the kill button immediately.
 * @param {BrowserWindow} win
 */
function showKillButtonNow(win) {
  if (win && !win.isDestroyed()) {
    win.webContents.send("show-kill-button"); // ✅ consistent
  }
}

/**
 * Hide the kill button immediately (opposite of showKillButtonNow).
 * @param {BrowserWindow} win
 */
function hideKillButtonNow(win) {
  if (win && !win.isDestroyed()) {
    win.webContents.send("hide-kill-button"); // 🔄 opposite signal
  }
}

module.exports = {
  setupKillTimer,
  scheduleKillAt,
  clearKillTimer,
  showKillButtonNow,
  hideKillButtonNow, 
};
