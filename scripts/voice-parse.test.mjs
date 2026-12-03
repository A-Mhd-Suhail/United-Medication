// Unit tests for voice parsing. Run: node --test scripts/voice-parse.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { parseSpokenDate, parseSpokenTime, matchSlot, parseCommand, parseApptType, nameScore, rankNames, addDays, weekdayOf } from '../src/lib/voiceParse.ts';

const TODAY = '2026-12-03'; // a Thursday
test('weekday sanity', () => assert.equal(weekdayOf(TODAY), 4));

test('dates: English', () => {
  assert.equal(parseSpokenDate('today', TODAY), TODAY);
  assert.equal(parseSpokenDate('I want tomorrow please', TODAY), '2026-12-04');
  assert.equal(parseSpokenDate('day after tomorrow', TODAY), '2026-12-05');
  assert.equal(parseSpokenDate('next Monday', TODAY), '2026-12-07');
  assert.equal(parseSpokenDate('Thursday', TODAY), TODAY);
  assert.equal(parseSpokenDate('next Thursday', TODAY), '2026-12-10');
  assert.equal(parseSpokenDate('in 5 days', TODAY), '2026-12-08');
  assert.equal(parseSpokenDate('12 December', TODAY), '2026-12-12');
  assert.equal(parseSpokenDate('2 january', TODAY), '2027-01-02');
  assert.equal(parseSpokenDate('15/12/2026', TODAY), '2026-12-15');
  assert.equal(parseSpokenDate('2026-12-20', TODAY), '2026-12-20');
});
test('dates: Tamil', () => {
  assert.equal(parseSpokenDate('இன்று', TODAY), TODAY);
  assert.equal(parseSpokenDate('நாளை', TODAY), '2026-12-04');
  assert.equal(parseSpokenDate('நாளை மறுநாள்', TODAY), '2026-12-05');
  assert.equal(parseSpokenDate('நாளைமறுநாள்', TODAY), '2026-12-05');
  assert.equal(parseSpokenDate('அடுத்த திங்கட்கிழமை', TODAY), '2026-12-07');
  assert.equal(parseSpokenDate('வெள்ளிக்கிழமை', TODAY), '2026-12-04');
  assert.equal(parseSpokenDate('15 டிசம்பர்', TODAY), '2026-12-15');
  assert.equal(parseSpokenDate('டிசம்பர் ௧௫', TODAY), '2026-12-15'); // Tamil numerals
});
test('dates: Telugu', () => {
  assert.equal(parseSpokenDate('ఈ రోజు', TODAY), TODAY);
  assert.equal(parseSpokenDate('రేపు', TODAY), '2026-12-04');
  assert.equal(parseSpokenDate('ఎల్లుండి', TODAY), '2026-12-05');
  assert.equal(parseSpokenDate('వచ్చే సోమవారం', TODAY), '2026-12-07');
  assert.equal(parseSpokenDate('శుక్రవారం', TODAY), '2026-12-04');
  assert.equal(parseSpokenDate('20 డిసెంబర్', TODAY), '2026-12-20');
});
test('dates: nothing recognised', () => assert.equal(parseSpokenDate('blah blah', TODAY), null));

const SLOTS = ['09:00 AM', '10:00 AM', '11:00 AM', '12:00 PM', '02:00 PM', '03:00 PM', '04:00 PM', '05:00 PM'];
test('times', () => {
  assert.equal(matchSlot('10 AM', SLOTS), '10:00 AM');
  assert.equal(matchSlot('10am', SLOTS), '10:00 AM');
  assert.equal(matchSlot('at 3 pm', SLOTS), '03:00 PM');
  assert.equal(matchSlot('3', SLOTS), '03:00 PM');
  assert.equal(matchSlot('eleven in the morning', SLOTS), '11:00 AM');
  assert.equal(matchSlot('பத்து மணி', SLOTS), '10:00 AM');
  assert.equal(matchSlot('மாலை நான்கு மணி', SLOTS), '04:00 PM');
  assert.equal(matchSlot('ఉదయం పది గంటలకు', SLOTS), '10:00 AM');
  assert.equal(matchSlot('సాయంత్రం ఐదు', SLOTS), '05:00 PM');
  assert.equal(matchSlot('8 AM', SLOTS), null); // not offered
  assert.equal(matchSlot('no time here', SLOTS), null);
});
test('commands', () => {
  assert.equal(parseCommand('yes please confirm'), 'yes');
  assert.equal(parseCommand('ஆம் சரி'), 'yes');
  assert.equal(parseCommand('అవును'), 'yes');
  assert.equal(parseCommand('go back'), 'back');
  assert.equal(parseCommand('வேண்டாம்'), 'no');
  assert.equal(parseCommand('రద్దు'), 'stop');
});
test('types', () => {
  assert.equal(parseApptType('new consultation'), 'new');
  assert.equal(parseApptType('follow up'), 'followup');
  assert.equal(parseApptType('general check up'), 'checkup');
  assert.equal(parseApptType('புதிய ஆலோசனை'), 'new');
  assert.equal(parseApptType('பொது பரிசோதனை'), 'checkup');
  assert.equal(parseApptType('కొత్త సంప్రదింపు'), 'new');
  assert.equal(parseApptType('ఫాలో అప్'), 'followup');
});
test('names across scripts', () => {
  const hospitals = ['Apollo Hospital', 'MHD Hospital', 'City General Hospital', 'AIIMS Delhi', 'VIT AP Hospital'];
  const top = (q) => rankNames(q, hospitals, (h) => h)[0]?.item;
  assert.equal(top('apollo'), 'Apollo Hospital');
  assert.equal(top('அப்போலோ'), 'Apollo Hospital');
  assert.equal(top('అపోలో'), 'Apollo Hospital');
  assert.equal(top('சிட்டி ஜெனரல்'), 'City General Hospital');
  assert.equal(top('సిటీ జనరల్'), 'City General Hospital');
  const docs = ['Dr. Shrawan suthar', 'Dr. Arun Kumar', 'Dr. Vinoth', 'Dr. James'];
  const dtop = (q) => rankNames(q, docs, (h) => h)[0]?.item;
  assert.equal(dtop('அருண் குமார்'), 'Dr. Arun Kumar');
  assert.equal(dtop('వినోత్'), 'Dr. Vinoth');
  assert.equal(dtop('jams'), 'Dr. James');
  assert.equal(dtop('xyzxyz'), undefined);
});
