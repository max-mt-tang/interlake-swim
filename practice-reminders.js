'use strict';

// Schedule times are Pacific, regardless of the visitor's device time zone.
const SwimReminders = (() => {
  const zone = 'America/Los_Angeles';
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone: zone, year: 'numeric', month: '2-digit', day: '2-digit',
    hour: '2-digit', minute: '2-digit', second: '2-digit', hourCycle: 'h23'
  });
  function timestamp(day, clock) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(day) || !/^([01]\d|2[0-3]):[0-5]\d$/.test(clock)) return NaN;
    const [year, month, date] = day.split('-').map(Number);
    const [hour, minute] = clock.split(':').map(Number);
    const wall = Date.UTC(year, month - 1, date, hour, minute);
    let instant = wall;
    for (let i = 0; i < 3; i++) {
      const p = Object.fromEntries(parts.formatToParts(new Date(instant)).map(p => [p.type, p.value]));
      const shown = Date.UTC(+p.year, +p.month - 1, +p.day, +p.hour, +p.minute, +p.second);
      instant += wall - shown;
    }
    return instant;
  }
  function nextPractice(rows, now) {
    return rows.filter(row => row.type === 'Practice' && /swim/i.test(row.title) && !/div/i.test(row.title))
      .map(event => ({ event, start: timestamp(event.date, event.time), end: timestamp(event.date, event.end_time) }))
      .filter(item => Number.isFinite(item.start) && (Number.isFinite(item.end) ? item.end : item.start) > now)
      .sort((a, b) => a.start - b.start)[0];
  }
  function countdown(milliseconds) {
    if (milliseconds <= 0) return 'In progress';
    const minutes = Math.ceil(milliseconds / 60000);
    const days = Math.floor(minutes / 1440), hours = Math.floor(minutes % 1440 / 60);
    return 'In ' + [days && `${days}d`, hours && `${hours}h`, `${minutes % 60}m`].filter(Boolean).join(' ');
  }
  function meetSignups(rows, now) {
    return rows.filter(row => {
      if (!['Dual meet', 'Home meet', 'WA State'].includes(row.type)) return false;
      try {
        const url = new URL(row.link);
        if (url.protocol !== 'https:') return false;
        // Dual/home meet links are signup links; State links may be official details.
        if (row.type === 'WA State' && !/forms\.|signup|register/i.test(url.hostname + url.pathname)) return false;
      } catch { return false; }
      const start = timestamp(row.date, row.time || '23:59');
      const deadline = row.signup_deadline ? timestamp(row.signup_deadline, '23:59') + 60000 : start;
      return Number.isFinite(start) && start > now && deadline > now;
    }).sort((a, b) => timestamp(a.date, a.time || '23:59') - timestamp(b.date, b.time || '23:59'));
  }
  return { timestamp, nextPractice, countdown, meetSignups };
})();
