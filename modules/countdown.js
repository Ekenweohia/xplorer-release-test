// modules/countdown.js
'use strict';
const {showKillButtonNow} = require('./killButtonManager')


// This function will only run in the renderer (browser) context
function startCountdown(win, startTime, endTime) {
  console.log(`Countdown started from ${startTime} to ${endTime}`);

  let diffInSeconds = calculateScheduledTimeDifferenceInSeconds(startTime, endTime)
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
function calculateScheduledTimeDifferenceInSeconds(startHour, endHour) {
  console.log('Calculating time difference between', startHour, 'and', endHour);
  const now = new Date();
  const start = new Date(
    now.getFullYear(),
    now.getMonth(),
    now.getDate(),
    startHour,
    0,
    0,
    0
  );
  const end = new Date(
    now.getFullYear(),
    now.getMonth(),
    now.getDate(),
    endHour,
    0,
    0,
    0
  );
  let diffInSeconds = Math.floor((end.getTime() - start.getTime()) / 1000);
  return diffInSeconds;
}
module.exports = { startCountdown };