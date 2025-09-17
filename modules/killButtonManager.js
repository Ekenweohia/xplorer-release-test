let _timer = null;

function   clearKillTimer() {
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

  win.webContents.send("show-kill-button"); 
  // _timer = setTimeout(() => {
  //   if (win && !win.isDestroyed()) {
  //     win.webContents.send("show-kill-button"); 
  //   }
  // }, Math.max(0, Number(durationMs) || 0));
}

/**
 * Schedule a kill to appear at an absolute Date object / timestamp.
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

function showKillButtonNow(win) {
  if (win && !win.isDestroyed()) {
    win.webContents.send("show-kill-button"); // ✅ consistent
  }
}

module.exports = {
  setupKillTimer,
  scheduleKillAt,
  clearKillTimer,
  showKillButtonNow,
};
