import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {torboxReferralUrl} from '../src/lib/text.ts';

test('site-config torboxReferralUrl is valid when configured', () => {
  const config = JSON.parse(fs.readFileSync('public/site-config.json', 'utf8'));
  assert.ok(config.torboxReferralUrl, 'expected torboxReferralUrl in public/site-config.json');
  assert.equal(torboxReferralUrl(config.torboxReferralUrl), config.torboxReferralUrl);
});

test('torboxReferralUrl accepts HTTPS torbox.app links and rejects unsafe URLs', () => {
  const valid = 'https://torbox.app/subscription?referral=f23b319a-1235-4061-8bc8-e48237ae7c0a';
  assert.equal(torboxReferralUrl(valid), valid);
  assert.equal(torboxReferralUrl('https://sub.torbox.app/subscription'), 'https://sub.torbox.app/subscription');
  assert.equal(torboxReferralUrl(''), '');
  assert.equal(torboxReferralUrl(undefined), '');
  assert.equal(torboxReferralUrl('http://torbox.app/subscription'), '');
  assert.equal(torboxReferralUrl('https://evil.example/torbox.app'), '');
  assert.equal(torboxReferralUrl('javascript:alert(1)'), '');
});
