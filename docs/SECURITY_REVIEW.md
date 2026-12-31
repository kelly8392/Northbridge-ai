# Northbridge Security Review — 30 December 2026

## Verified controls

- Supabase project `mjvtlknqesdwcuhyqxte` reports `ACTIVE_HEALTHY`.
- All 14 inspected public tables have row-level security enabled.
- A direct privilege query returned no table grants to the `anon` or `authenticated` roles. Member data access is intended to go through server-side Edge Functions rather than direct table reads.
- Activation/session records store hashes of activation codes, device identifiers and session tokens.
- The market overview Edge Function checks the Northbridge session, device binding, licence status, expiry and Market Intelligence scope before reading data.
- Privileged owner operations use authenticated owner-console functions and an explicit owner allowlist.
- The Vercel desktop deployment remains protected by team SSO while browser-session security is not yet equivalent to native SecureStore.

## Findings requiring remediation

1. **Supabase leaked-password protection is disabled.** The Supabase security advisor reports this as a warning. Enable the leaked-password protection setting in Supabase Auth before production onboarding.
2. **Activation controls improved; monitoring remains outstanding.** Activation attempts are now limited to 5 per hashed device and 20 per hashed source IP in a 15-minute window. Raw IPs and activation codes are not stored in the rate-limit table. The existing `claim_license_device` RPC locks the licence row and enforces simultaneous device limits transactionally; its execute permission is restricted to `service_role`. Add alerting and run concurrency tests before broad distribution.
3. **Web session hardening remains incomplete.** The web adapter uses browser session storage for credentials. This is not equivalent to native encrypted storage and is accessible to same-origin JavaScript. Keep deployment protection enabled until a server-side, HttpOnly-cookie session gateway is implemented and tested.
4. **Physical-device and end-to-end security tests remain pending.** Verify owner login, member activation, expiry, revocation, device limits and permission boundaries on Android and desktop.
5. **Trading execution is not enabled.** Broker credentials, order routing and live automation are not implemented. Do not expose live execution until independent server-side risk checks, explicit opt-in and failure-mode testing are complete.

## RLS advisor interpretation

The database advisor reports RLS enabled without policies on the 14 public tables. This is not automatically a public exposure: the direct table-grant check returned no grants for `anon` or `authenticated`. The current design intentionally routes access through privileged Edge Functions. Preserve that boundary; do not add broad RLS policies or client grants merely to silence the advisor. Re-run security advisors after every schema or permission change.

## Release gate

Do not remove Vercel SSO protection or distribute the web client broadly until the HttpOnly session gateway, activation rate limits, device-limit transaction, Auth leaked-password protection and end-to-end access tests are complete.


## Research authority additions — 31 December 2026

- Added `research_methodologies`, `research_records`, `research_sources` and `research_jobs`.
- RLS is enabled on all four tables. Direct grants to `anon` and `authenticated` were revoked; a verification query returned zero client grants. `service_role` is the only application role with table privileges.
- `manage-research` is JWT-protected and checks the `owner_admins` allowlist before allowing draft creation, review and publication.
- `list-research` requires the existing Northbridge device-session and licence validation headers, and filters published records by module scope.
- The security advisor now reports 18 RLS-enabled/no-policy informational findings. This is consistent with the existing server-mediated pattern only because client table grants are absent. Do not add broad policies or client grants to clear this informational finding.
- Activation rate limiting was added on 31 December 2026: a private rate-limit table and service-role-only atomic RPC protect the activation endpoint. A sequential six-attempt SQL test returned allowed for attempts 1–5 and blocked attempt 6; test rows were removed afterwards.\n- The leaked-password protection warning remains unresolved.
- The research endpoints have been deployed, but real owner/member end-to-end requests remain to be tested with active sessions.

- Published signals can reference a Research record only after the owner endpoint verifies publication status, expiry and relevant domain; instrument-specific research must match the signal symbol. The member signal feed returns the linked thesis, evidence, counter-evidence and sources, and flags expired/invalidated research.
