import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { evaluateOwnerIdentity } from '../src/lib/ownerAllowlist.ts';
import {
  ALL_GOOGLE_SCOPES,
  DEFAULT_GOOGLE_SERVICES_LIST,
  GOOGLE_SHEETS_SCOPE,
  SERVICE_SCOPES,
  buildPkceAuthUrl,
  getDefaultGoogleServices,
} from '../src/services/google/googleOAuthPure.ts';
import { resolveAuthenticatedUser } from '../api/_lib/db.ts';

test('Owner allowlist enforces email & Google sub when configured and rejects unauthorized accounts', () => {
  const open = evaluateOwnerIdentity({ email: 'anyone@gmail.com' }, {});
  assert.equal(open.allowed, true);
  assert.equal(open.mode, 'unconfigured_open');

  const env = { OWNER_GOOGLE_EMAIL: 'owner@example.com', OWNER_GOOGLE_SUB: 'sub-123' };
  const ok = evaluateOwnerIdentity({ email: 'OWNER@example.com', googleSub: 'sub-123' }, env);
  assert.equal(ok.allowed, true);
  assert.equal(ok.mode, 'enforced');

  const badEmail = evaluateOwnerIdentity({ email: 'intruder@gmail.com', googleSub: 'sub-123' }, env);
  assert.equal(badEmail.allowed, false);
  assert.match(badEmail.reason || '', /allowlist/i);

  const badSub = evaluateOwnerIdentity({ email: 'owner@example.com', googleSub: 'sub-999' }, env);
  assert.equal(badSub.allowed, false);
});

test('Server resolveAuthenticatedUser rejects valid JWTs from non-allowlisted Google accounts', async () => {
  const prevEmail = process.env.OWNER_GOOGLE_EMAIL;
  process.env.OWNER_GOOGLE_EMAIL = 'founder@example.com';
  try {
    const fakeDb = {
      auth: {
        getUser: async () => ({
          data: {
            user: {
              id: 'u-other',
              email: 'other@gmail.com',
              user_metadata: { sub: 'google-other' },
              app_metadata: { provider: 'google' },
            },
          },
          error: null,
        }),
      },
    };
    const res = await resolveAuthenticatedUser({ headers: { authorization: 'Bearer valid-jwt' } }, fakeDb);
    assert.equal(res.authenticated, false);
    assert.equal(res.userId, null);
    assert.match(res.error || '', /allowlist/i);
  } finally {
    if (prevEmail === undefined) delete process.env.OWNER_GOOGLE_EMAIL;
    else process.env.OWNER_GOOGLE_EMAIL = prevEmail;
  }
});

test('Google OAuth PKCE flow includes Google Sheets scope and uses narrow Photos Picker scope', async () => {
  assert.equal(SERVICE_SCOPES.sheets, GOOGLE_SHEETS_SCOPE);
  assert.ok(DEFAULT_GOOGLE_SERVICES_LIST.includes('sheets'));
  assert.ok(ALL_GOOGLE_SCOPES.includes('https://www.googleapis.com/auth/spreadsheets'));
  assert.equal(SERVICE_SCOPES.photos, 'https://www.googleapis.com/auth/photospicker.mediaitems.readonly');
  assert.equal(SERVICE_SCOPES.photos.includes('photoslibrary'), false);

  const defaults = getDefaultGoogleServices();
  assert.ok('sheets' in defaults);

  const built = await buildPkceAuthUrl(
    '236257519636-q6kb0ika36uqleovphts0s526er75ms6.apps.googleusercontent.com',
    'https://yashwanth-hub.vercel.app'
  );
  const url = new URL(built.url);
  const scope = url.searchParams.get('scope') || '';
  assert.ok(scope.includes('https://www.googleapis.com/auth/spreadsheets'));
  assert.ok(scope.includes('https://www.googleapis.com/auth/photospicker.mediaitems.readonly'));

  const photosSrc = fs.readFileSync(new URL('../src/services/google/googlePhotosService.ts', import.meta.url), 'utf8');
  assert.ok(photosSrc.includes('https://photospicker.googleapis.com/v1'));
});
