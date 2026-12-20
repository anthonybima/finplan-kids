import test from 'node:test';
import assert from 'node:assert/strict';
import { passwordOk, passwordRules, passwordStrength } from '../src/lib/passwords';
import { COMMON_PASSWORDS } from '../src/lib/commonPw';

test('password rules: length, email name, common list', () => {
  assert.ok(COMMON_PASSWORDS.size >= 200);
  assert.ok(!passwordOk('short1!', 'a@b.co'));
  assert.ok(!passwordOk('mariaisgreat99', 'maria@example.com'));
  assert.ok(!passwordOk('password123', 'x@y.com'));
  assert.ok(!passwordOk('1q2w3e4r5t', 'x@y.com'));
  assert.ok(passwordOk('purple otter jumps high', 'maria@example.com'));
  assert.deepEqual(passwordRules('purple otter', 'x@y.com').map((r) => r.ok), [true, true, true]);
});
test('strength meter grows with length and variety, and is 0 when a rule fails', () => {
  assert.equal(passwordStrength('abc', 'x@y.com'), 0);
  assert.equal(passwordStrength('aaaaaaaaaaaaaaaa', 'x@y.com'), 1);
  assert.ok(passwordStrength('correct horse battery', 'x@y.com') >= 2);
  assert.equal(passwordStrength('Tr0ub4dor&3-purple-otter', 'x@y.com'), 3);
});
