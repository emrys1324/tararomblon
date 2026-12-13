/* Unit tests: cancellation policy engine (src/policy.js). Times are Asia/Manila. Run: node tests/policy_test.js */
const fs = require('fs'), path = require('path'), vm = require('vm'), ctx = { console, Date }; vm.createContext(ctx);
vm.runInContext(fs.readFileSync(path.join(__dirname, '../src/policy.js'), 'utf8') + ';this.Policy=Policy;this.C=POLICY_CONFIG;', ctx);
const { Policy } = ctx; let n = 0; const ok = (c, m) => { if (!c) { console.error('FAILED: ' + m); process.exit(1); } n++; console.log('  ok -', m); };
const H = 36e5, START = Policy.at('2026-12-20', '2:00 PM'), BOOKED = '2026-11-01T00:00:00.000Z', before = h => new Date(Date.parse(START) - h * H).toISOString();
const st = (preset, h, extra) => Policy.refundFor('stay', Object.assign({ preset }, extra), { start: START, bookedAt: BOOKED, total: 6000, nights: 3 }, before(h));
const tr = (preset, h) => Policy.refundFor('tour', { preset }, { start: START, bookedAt: BOOKED, total: 2400 }, before(h));

console.log('Manila time');
ok(START === '2026-12-20T06:00:00.000Z', 'check-in Dec 20, 2:00 PM Manila = 06:00 UTC');
ok(Policy.at('2026-12-20', '12:00 NN') === '2026-12-20T04:00:00.000Z' && Policy.at('2026-12-20', '12:30 AM') === '2026-12-19T16:30:00.000Z' && Policy.at('2026-12-20', '07:00') === '2026-12-19T23:00:00.000Z', 'noon, after midnight and 24-hour times');
ok(Policy.fmt(before(24)) === 'Dec 19, 2:00 PM' && Policy.fmt('2026-12-19T16:30:00.000Z') === 'Dec 20, 12:30 AM', 'dates shown in Manila time, across midnight');

console.log('Stays presets (boundaries)');
ok(st('flexible', 24).amount === 6000 && st('flexible', 24).pct === 100, 'Flexible: exactly 24h before = full refund');
ok(st('flexible', 23.99).amount === 4000 && st('flexible', 23.99).rule === 'firstNight', 'Flexible: under 24h = all but the first night (₱6,000 for 3 nights → ₱4,000)');
ok(st('moderate', 120).amount === 6000 && st('moderate', 119.9).amount === 3000 && st('moderate', 1).amount === 3000, 'Moderate: full at 5 days, then 50%');
ok(st('firm', 336).amount === 6000 && st('firm', 335).amount === 3000 && st('firm', 168).amount === 3000 && st('firm', 167).amount === 0, 'Firm: full at 14 days, 50% at 7 days, then nothing');
ok(st('nonrefundable', 500).amount === 0 && st('flexible', 0).amount === 0 && st('flexible', -1).rule === 'started', 'Non-refundable = 0; nothing back once check-in time has passed');
ok(Policy.refundFor('stay', { preset: 'moderate', alwaysRefund: ['cleaning'] }, { start: START, bookedAt: BOOKED, total: 6000, nights: 3, fees: { cleaning: 1000 } }, before(10)).amount === 3500, 'cleaning fee always refunded: 50% of ₱5,000 + ₱1,000 = ₱3,500');

console.log('Tours presets (boundaries)');
ok(tr('flexible', 24).amount === 2400 && tr('flexible', 23.99).amount === 0, 'Flexible: full until 24h, then nothing');
ok(tr('moderate', 72).amount === 2400 && tr('moderate', 71).amount === 1200 && tr('moderate', 24).amount === 1200 && tr('moderate', 23).amount === 0, 'Moderate: full at 72h, 50% at 24h, then nothing');
ok(tr('firm', 168).amount === 2400 && tr('firm', 167).amount === 0 && Policy.refundFor('tour', { preset: 'strict' }, { start: START, bookedAt: BOOKED, total: 2400 }, before(168)).amount === 2400, 'Firm: full at 7 days (old "Strict" reads as Firm)');

console.log('Custom tiers');
const cu = { preset: 'custom', tiers: [{ hoursBefore: 24, refundPct: 30 }, { hoursBefore: 240, refundPct: 100 }, { hoursBefore: 72, refundPct: 60 }] };
ok(Policy.cleanTiers(cu.tiers).map(t => t.hoursBefore).join() === '240,72,24', 'tiers sorted from the earliest deadline');
ok(Policy.refundFor('tour', cu, { start: START, bookedAt: BOOKED, total: 1000 }, before(240)).amount === 1000 && Policy.refundFor('tour', cu, { start: START, bookedAt: BOOKED, total: 1000 }, before(100)).amount === 600 && Policy.refundFor('tour', cu, { start: START, bookedAt: BOOKED, total: 1000 }, before(30)).amount === 300 && Policy.refundFor('tour', cu, { start: START, bookedAt: BOOKED, total: 1000 }, before(5)).amount === 0, 'custom: 100% / 60% / 30% / nothing');
ok(Policy.check({ preset: 'custom', tiers: [{ hoursBefore: 24, refundPct: 100 }, { hoursBefore: 72, refundPct: 50 }] }) !== '' && Policy.check({ preset: 'custom', tiers: [] }) !== '' && Policy.check(cu) === '' && Policy.check({ preset: 'nope' }) !== '', 'custom rules are checked (refunds can only go down closer to the start)');

console.log('Grace period, weather, merchant');
const late = '2026-12-15T00:00:00.000Z';   /* booked 5 days before: no grace */
ok(Policy.refundFor('stay', { preset: 'firm' }, { start: START, bookedAt: '2026-12-01T00:00:00.000Z', total: 6000, nights: 3 }, '2026-12-01T23:59:00.000Z').rule === 'grace', 'grace: cancelled within 24h of booking, start 19 days away = full refund even on Firm');
ok(Policy.refundFor('stay', { preset: 'firm' }, { start: START, bookedAt: '2026-12-01T00:00:00.000Z', total: 6000, nights: 3 }, '2026-12-02T00:01:00.000Z').rule !== 'grace', 'grace: just over 24h after booking = normal rules');
ok(Policy.refundFor('tour', { preset: 'firm' }, { start: START, bookedAt: late, total: 2400 }, '2026-12-15T01:00:00.000Z').amount === 0, 'grace: no grace when the start is under 7 days away');
ok(Policy.refundFor('tour', { preset: 'nonrefundable' }, { start: START, bookedAt: BOOKED, total: 2400 }, before(2), { weather: true }).amount === 2400 && Policy.refundFor('stay', { preset: 'nonrefundable' }, { start: START, bookedAt: BOOKED, total: 6000, nights: 3 }, before(2), { byMerchant: true }).amount === 6000, 'weather or merchant cancellation = full refund whatever the policy');

console.log('Text, timeline, badge');
ok(Policy.text('tour', { preset: 'moderate' }) === 'Full refund up to 3 days before the start. 50% refund up to 24 hours before the start. No refund after that.', 'policy in words (tours)');
ok(Policy.text('stay', { preset: 'flexible' }) === 'Full refund up to 24 hours before check-in. After that, the first night is not refunded.', 'policy in words (stays)');
const tl = Policy.timeline('stay', { preset: 'firm' }, START, BOOKED);
ok(tl.length === 3 && tl[0].text === 'Free cancellation before Dec 6, 2:00 PM' && tl[1].text === '50% refund before Dec 13, 2:00 PM' && tl[2].text === 'No refund after Dec 13, 2:00 PM', 'timeline with exact Manila dates for the chosen check-in');
ok(Policy.badge('tour', { preset: 'flexible' }) === 'Free cancellation' && Policy.badge('stay', { preset: 'nonrefundable' }) === 'Non-refundable' && Policy.badge('tour', { preset: 'custom', tiers: [{ hoursBefore: 24, refundPct: 50 }] }) === 'Partial refund', 'badges');

console.log('Snapshot');
const live = { preset: 'flexible' }, snap = JSON.parse(JSON.stringify(Policy.snapshot('stay', live, BOOKED)));
live.preset = 'nonrefundable';   /* the merchant changes the listing after the booking */
ok(Policy.refundFor('stay', snap, { start: START, bookedAt: BOOKED, total: 6000, nights: 3 }, before(10)).amount === 4000 && Policy.refundFor('stay', live, { start: START, bookedAt: BOOKED, total: 6000, nights: 3 }, before(10)).amount === 0, 'a booking keeps its policy: later edits do not change its refund');
ok(snap.text && snap.snapshot && snap.at === BOOKED, 'snapshot keeps the text shown at booking time');
console.log('\nALL PASSED · ' + n + ' checks');
