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

### `manage-licenses`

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

## Owner bootstrap (one-time)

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

The private owner-console interface and a more complete audit/abuse-control layer remain to be built.

## Security and release notes

- Do not expose secret keys or service-role credentials.
- Do not treat possession of the publishable key as a user identity.
- Device identifiers are installation identifiers, not hardware-unique fingerprints.
- Session tokens are stored with Expo SecureStore on the device.
- The first implementation has not yet undergone physical-device, penetration, concurrency or full end-to-end testing.
- Activation-code rate limiting and transactional enforcement of simultaneous device limits must be completed before public distribution.
