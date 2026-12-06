import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';

const context = vm.createContext({ Intl, Date, URL });
vm.runInContext(fs.readFileSync(new URL('../practice-reminders.js', import.meta.url), 'utf8') + '\nthis.reminders = SwimReminders;', context);
const reminders = context.reminders;
const renton = { type: 'Dual meet', title: 'Interlake vs. Renton', date: '2026-12-10', time: '15:00',
  signup_deadline: '2026-12-04', link: 'https://forms.cloud.microsoft/renton' };

test('signup remains after its deadline and meet date', () => {
  for (const date of ['2026-12-03', '2026-12-06', '2026-12-20', '2027-01-01']) {
    assert.equal(reminders.meetSignups([renton], Date.parse(date))[0].link, renton.link);
  }
});
test('new signup replaces old signup; official details and unsafe URLs stay out', () => {
  const newer = { ...renton, date: '2026-12-16', link: 'https://forms.cloud.microsoft/inglemoor' };
  const state = { ...renton, type: 'WA State', date: '2027-02-19', link: 'https://wiaa.com/state' };
  const unsafe = { ...newer, date: '2027-02-20', link: 'javascript:alert(1)' };
  const result = reminders.meetSignups([renton, newer, state, unsafe]);
  assert.equal(result.length, 1);
  assert.equal(result[0].link, newer.link);
});
