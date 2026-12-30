# Backend Setup and Owner Bootstrap

## Supabase project

- Project name: `northbridge-ai-market-ecosystem`
- Project reference: `mjvtlknqesdwcuhyqxte`
- Region: `eu-west-1`
- API URL: `https://mjvtlknqesdwcuhyqxte.supabase.co`

The mobile app uses the public publishable key. It is not a secret. Never copy a Supabase secret key or legacy service-role key into the app, GitHub, screenshots, or a client-side environment variable.

## Deployed database

The initial schema includes:

- `owner_admins` — explicit owner-console administrator allowlist.
- `licenses` — hashed activation codes, scope, expiry, device limit and status.
- `license_devices` — hashed device bindings.
- `device_sessions` — hashed short-lived session tokens.
- `audit_events` — owner and activation audit trail.
- `market_signals` — structured signal records.
- `market_news` — source-attributed news records.
- `research_runs` — quantitative research run metadata and metrics.
- `education_content` — administrator-published learning material metadata.

Row Level Security is enabled on every public table. Direct client table grants are revoked. App access must go through the deployed server-side functions.

## Deployed Edge Functions

### `activate-device`

POST body:
```json
{
  "code": "NB-...",
  "device_id": "device-installation-uuid",
  "device_label": "Android device"
}
```

Validates the owner-issued code, checks licence status and expiry, binds the device, and returns a random session token once. The database stores only hashes of the activation code, device identifier and session token.

### `validate-device-session`

POST body:
```json
{
  "access_token": "returned-session-token",
  "device_id": "same-device-installation-uuid"
}
```

Checks token, device binding, session expiry, licence status and licence expiry. A revoked or expired licence no longer validates.

### `list-licenses`\n\nRequires an authenticated allowlisted owner. Returns the latest 100 licence records for the owner console.\n\n### `manage-licenses`

Requires an authenticated Supabase Auth user who is present in `public.owner_admins`.

Issue a licence:
```json
{
  "action": "issue",
  "label": "Client or cohort label",
  "scope": "full_ecosystem",
  "max_devices": 1,
  "expires_at": null
}
```

Allowed scopes: `full_ecosystem`, `market_intelligence`, `signals`, `fundamental_news`, `quant_lab`, `education`.

Suspend, revoke or reactivate:
```json
{
  "action": "set_status",
  "license_id": "licence-uuid",
  "status": "suspended"
}
```

Allowed statuses: `active`, `suspended`, `revoked`.

The raw activation code is returned only in the successful issue response. Store it securely and give it to the intended recipient. It cannot be recovered from the database.

### `manage-market-content` and `list-market-content`\n\n`manage-market-content` requires an authenticated allowlisted owner and supports saving structured signal records and source-attributed news records. Signals can be kept as drafts or published as active; news is exposed only after a publish timestamp is set. `list-market-content` is a public read endpoint that returns active/triggered signals and published news. These endpoints are content plumbing only: no live market-data feed, AI signal generation, or news ingestion provider is connected yet.\n\n### `manage-education` and `list-education`\n\n`manage-education` requires an authenticated allowlisted owner and supports listing, creating, publishing, updating and deleting Education Centre content metadata. Supported types: video, PDF, article, audio, image, course, quiz, assignment and announcement. `list-education` returns published Education Centre items only. Media file upload/storage policies and the complete owner publishing UI are still pending.\n\n## Owner bootstrap (one-time)

1. In Supabase Dashboard, open Authentication and create the private owner account. This is separate from the no-registration experience offered to normal app users.
2. Copy the new owner's Auth user UUID.
3. In the SQL Editor, run the following after replacing the placeholder UUID:

```sql
insert into public.owner_admins (user_id, display_name)
values ('REPLACE-WITH-OWNER-AUTH-UUID', 'Northbridge Source')
on conflict (user_id) do nothing;
```

4. The owner can then call `manage-licenses` with their Supabase Auth access token.
5. Never add an owner account to the public mobile app's ordinary activation flow.

The private owner-console interface exists as a development foundation. Owner Auth bootstrap, MFA, media upload/storage, rate limiting and a more complete audit/abuse-control layer remain.

## Security and release notes

- Do not expose secret keys or service-role credentials.
- Do not treat possession of the publishable key as a user identity.
- Device identifiers are installation identifiers, not hardware-unique fingerprints.
- Session tokens are stored with Expo SecureStore on the device.
- The implementation has not yet undergone physical-device, penetration or full end-to-end testing.
- Activation device-cap enforcement now uses a database transaction with a per-licence row lock to prevent simultaneous activations exceeding the device limit. Activation-code rate limiting and broader abuse prevention remain required before public distribution.
