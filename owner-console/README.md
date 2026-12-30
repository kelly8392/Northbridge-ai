# Northbridge Source Owner Console

Private browser-based admin console for issuing, listing, suspending and revoking Northbridge licences.

## Local development
1. Copy `.env.example` to `.env.local`.
2. Set the Supabase project URL and publishable key. Never use a service-role key here.
3. Run `npm install`, then `npm run dev`.
4. Sign in using an existing Supabase Auth owner account.

## Owner bootstrap (manual, one-time)
- Create the owner user in Supabase Auth using the owner's chosen email and secure password.
- Obtain that user's Auth UUID.
- Insert that UUID into `public.owner_admins(user_id)` through the Supabase SQL editor as the project owner.
- Only then will the server-side admin functions authorise the account.

This console cannot create or promote its own administrator. Do not expose the owner allowlist to client-side writes.

## Backend
- `list-licenses` returns the latest 100 licences to allowlisted owners.
- `manage-licenses` issues codes and changes status.
- Activation codes are displayed only once. Deliver them securely.
- A revoked licence is terminal. Issue a new licence instead of reactivating it.

Before production: enforce MFA for owner accounts, add rate limiting and stronger audit review, test all workflows, and host the console behind private access controls.