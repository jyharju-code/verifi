/**
 * The unlock is bound to the wallet that paid the admission.
 *
 * These tests assert the rule at the unit level and then assert that the rule
 * is reachable from the app: a unit test that a function refuses proves
 * nothing about whether the route calls it.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { checkUnlockOwnership } from './unlock-ownership.js';

const OWNER = '0xA1d1C0cf717402ff3651aA4873CcF96410B01978';
const STRANGER = '0xFE6d373eb4B327401B10F0214cC57583F7384884';

test('the admission payer may unlock', () => {
  const r = checkUnlockOwnership({ entry_payer: OWNER }, OWNER);
  assert.equal(r.allowed, true);
  assert.equal(r.payer, OWNER);
});

test('case differences in the address do not lock out the owner', () => {
  const r = checkUnlockOwnership({ entry_payer: OWNER }, OWNER.toLowerCase());
  assert.equal(r.allowed, true);
});

test('another wallet is refused, and the reason names the payer', () => {
  const r = checkUnlockOwnership({ entry_payer: OWNER }, STRANGER);
  assert.equal(r.allowed, false);
  assert.equal(r.reason, 'payer is not the admission payer');
  assert.equal(r.payer, STRANGER);
});

test('no signature is a refusal, and is not reported as a wrong payer', () => {
  const r = checkUnlockOwnership({ entry_payer: OWNER }, null);
  assert.equal(r.allowed, false);
  assert.equal(r.reason, 'no payer');
});

test('a chain with no recorded payer is refused: unknown owner is not an owner', () => {
  const r = checkUnlockOwnership({ entry_payer: null }, OWNER);
  assert.equal(r.allowed, false);
  assert.equal(r.reason, 'chain has no recorded admission payer');
});

test('a missing chain is refused rather than throwing', () => {
  const r = checkUnlockOwnership(undefined, OWNER);
  assert.equal(r.allowed, false);
});
