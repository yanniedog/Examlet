import test from 'node:test';
import assert from 'node:assert/strict';
import { selectBank } from '../../src/js/shadow-pool.js';
import { readJSON } from '../helpers.mjs';

const bank = readJSON('content/akt/items.json');
const { shadow } = readJSON('content/site.json');
const open = Date.parse(shadow.opens);
const close = Date.parse(shadow.closes);
const ids = bank.items.slice(0, 50).map(i => i.id);
const cfg = { ...shadow, reserved_ids: ids };

test('reserved items stay out of practice through the inclusive close', () => {
  for (const time of [open - 1, open, close]) {
    const practice = selectBank(bank, cfg, false, time);
    assert.deepEqual(practice.items, bank.items.slice(50));
  }
  assert.deepEqual(selectBank(bank, cfg, true, open).items, bank.items.slice(0, 50));
  assert.equal(selectBank(bank, cfg, false, close + 1), bank);
  assert.throws(() => selectBank(bank, cfg, true, close + 1));
  assert.throws(() => selectBank(bank, cfg, true, open - 1));
});

test('invalid reservations fail closed without mutating the source bank', () => {
  for (const reserved_ids of [null, [], [...ids.slice(1), ids[1]], [...ids.slice(1), 'missing']]) {
    assert.throws(() => selectBank(bank, { ...cfg, reserved_ids }, false, open));
  }
  const draft = structuredClone(bank);
  draft.items[0].status = 'draft';
  assert.throws(() => selectBank(draft, cfg, true, open));
  assert.throws(() => selectBank(bank, { ...cfg, closes: 'bad' }, false, open));
  assert.equal(selectBank(bank, { ...cfg, reserved_ids: undefined }, false, open), bank);
});

test('configured release data must resolve to the full reviewed sitting', () => {
  if (shadow.reserved_ids !== undefined) assert.equal(selectBank(bank, shadow, true, open).items.length, 50);
});

test('January releases the same reviewed pool without depriving any practice unit', () => {
  const held = selectBank(bank, shadow, true, close).items;
  const practice = selectBank(bank, shadow, false, close).items;
  assert.equal(new Set(shadow.reserved_ids).size, 50);
  assert.deepEqual(held.map(i => i.id).sort(), [...shadow.reserved_ids].sort());
  assert.ok(held.every(i => i.status === 'reviewed' && i.written <= shadow.opens && i.review_by > shadow.closes));
  assert.ok(practice.every(i => !shadow.reserved_ids.includes(i.id)));
  for (const unit of readJSON('content/akt/units.json').units) {
    assert.ok(practice.filter(i => i.unit_id === unit.id).length >= 3, unit.id);
  }
  assert.equal(practice.length + held.length, bank.items.length);
  assert.deepEqual(selectBank(bank, shadow, false, close + 1).items, bank.items);
});
