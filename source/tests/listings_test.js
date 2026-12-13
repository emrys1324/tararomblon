/* Unit tests: listing settings v2 migration (src/listings.js). Run: node tests/listings_test.js */
const fs = require('fs'), path = require('path'), vm = require('vm'), ctx = { console }; vm.createContext(ctx);
vm.runInContext(fs.readFileSync(path.join(__dirname, '../src/listings.js'), 'utf8') + ';this.Listings=Listings;', ctx);
const { Listings } = ctx; let n = 0; const ok = (c, m) => { if (!c) { console.error('FAILED: ' + m); process.exit(1); } n++; console.log('  ok -', m); };
const cat = { businesses: [{ id: 'a', cancelPolicy: 'strict' }, { id: 'b' }],
  stays: [{ id: 's1', bizId: 'b', instantBook: false, checkInTime: '3:00 PM', checkOutTime: '11:00 AM', ruleKeys: ['nosmoking', 'quiet'], houseRules: 'No smoking inside\nQuiet hours 10 PM to 6 AM\nRinse sand off', propertyType: 'Room', state: 'hidden' }],
  tours: [{ id: 't1', bizId: 'a', times: '07:00,13:00', seats: 12, rate: 1200, itinerary: [{ time: '07:00', text: 'Pick-up' }], bring: 'Sunscreen, towel', location: 'Plaza', meetAt: { lat: 12.4, lng: 122.5 },
    packages: [{ id: 'p1', name: 'Joiner', rate: 900, maxPax: 8 }, { id: 'p2', name: 'Private', rate: 6000, rateUnit: 'group', policy: { preset: 'flexible' } }] }] };
const changed = Listings.migrate(cat), st = cat.stays[0], t = cat.tours[0];
ok(changed === 4, 'every business, stay and tour upgraded once (' + changed + ')');
ok(st.v === 2 && st.booking.mode === 'request' && st.rules.checkinFrom === '3:00 PM' && st.rules.checkout === '11:00 AM' && st.rules.smoking === 'no' && st.rules.quiet.from === '22:00', 'stay: booking mode, times and known rules carried over');
ok(st.rules.custom.length === 1 && st.rules.custom[0] === 'Rinse sand off' && st.property.kind === 'private' && st.listing === 'unlisted' && st.policy.use === 'default', 'stay: free-text rules kept, room type, hidden → unlisted, uses the business default policy');
ok(st.instantBook === false && st.houseRules && st.checkInTime === '3:00 PM', 'stay: old fields untouched (older screens keep working)');
ok(t.policy.preset === 'firm' && t.packages[0].policy.preset === 'firm' && t.packages[1].policy.preset === 'flexible', 'tour: business policy copied onto the stand-alone option and every package (old Strict = Firm); a package\'s own policy kept');
ok(t.packages[0].policy !== t.packages[1].policy && t.packages[0].policy !== t.policy, 'each package has its own policy object (changing one never changes another)');
ok(t.schedule.times.length === 0 && t.schedule.seats === '' && t.packages[0].schedule.days.length === 0 && t.times === '07:00,13:00', 'tour: schedules start empty (= the main start times and seats, every day)');
ok(t.itinerary[0].title === 'Pick-up' && t.itinerary[0].text === 'Pick-up' && t.itinerary[0].type === 'activity' && t.know.bring.join('|') === 'Sunscreen|towel' && t.meeting.point.lat === 12.4, 'tour: itinerary stops, what to bring and meeting point upgraded');
ok(cat.businesses[0].defaults.tourPolicy === 'firm' && cat.businesses[1].defaults.stayPolicy === 'moderate', 'business defaults created');
const snap = JSON.stringify(cat); ok(Listings.migrate(cat) === 0 && JSON.stringify(cat) === snap, 'running it again changes nothing (idempotent)');
console.log('\nALL PASSED · ' + n + ' checks');
