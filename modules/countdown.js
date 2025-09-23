// modules/countdown.js
'use strict';
const {showKillButtonNow} = require('./killButtonManager')


// This function will only run in the renderer (browser) context
function startCountdown(win, startTime, endTime) {
  console.log(`Countdown started from ${startTime} to ${endTime}`);

  const start = new Date(startTime);
  const end = new Date(endTime);
  let diffInSeconds = Math.floor((end.getTime() - start.getTime()) / 1000);
  console.log(`Initial time difference: ${diffInSeconds} seconds`);

  if (diffInSeconds <= 0) {
    return;
  }

  const interval = setInterval(() => {
    diffInSeconds--;
    console.log(`Countdown update: ${diffInSeconds} seconds remaining`);
    if (diffInSeconds > 0) {
    } else {
      showKillButtonNow(win);
      clearInterval(interval);
    }
  }, 1000);
}

module.exports = { startCountdown };