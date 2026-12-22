import test from 'node:test';
import assert from 'node:assert/strict';
import { chicagoTime, chicagoToday, isCalendarDate, validateUpdate } from '../src/lib/accountability.ts';

test('Chicago date follows daylight saving and midnight', () => {
  assert.equal(chicagoToday(new Date('2027-01-29T05:59:59Z')), '2027-01-28');
  assert.equal(chicagoToday(new Date('2027-01-29T06:00:00Z')), '2027-01-29');
  assert.equal(chicagoToday(new Date('2027-07-29T04:59:59Z')), '2027-07-28');
  assert.equal(chicagoToday(new Date('2027-07-29T05:00:00Z')), '2027-07-29');
});

test('Chicago time follows daylight saving', () => {
  assert.equal(chicagoTime('2027-01-29T20:15:00Z'), '2:15 PM CST');
  assert.equal(chicagoTime('2027-07-29T20:15:00Z'), '3:15 PM CDT');
  assert.equal(chicagoTime('invalid'), '');
});

test('update validation accepts false, zero, and explicit clears', () => {
  for (const update of [
    { date: '2027-01-28', prayer_completed: false },
    { date: '2027-01-28', steps: 0 },
    { date: '2027-01-28', weight_lbs: null },
    { date: '2027-01-28', weight_lbs: 180.5 }
  ]) assert.equal(validateUpdate(update, '2027-01-28'), null);
});

test('update validation rejects invalid dates, fields, and values', () => {
  for (const update of [
    { date: '2027-02-29', steps: 1 }, { date: '2027-01-29', steps: 1 },
    { date: '2027-01-28' }, { date: '2027-01-28', unexpected: 1 },
    { date: '2027-01-28', steps: -1 }, { date: '2027-01-28', steps: 1.5 },
    { date: '2027-01-28', weight_lbs: 0 }, { date: '2027-01-28', prayer_completed: 0 }
  ]) assert.notEqual(validateUpdate(update, '2027-01-28'), null);
  assert.equal(isCalendarDate('2028-02-29'), true);
  assert.equal(isCalendarDate('0000-01-01'), false);
});
