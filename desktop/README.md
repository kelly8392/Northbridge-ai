# Northbridge Windows Desktop

This is the Windows desktop client for NORTHBRIDGE AI MARKET ECOSYSTEM. It shares the Supabase backend and activation-code model with the Android client.

## Development
- Install Node.js LTS.
- From this folder run `npm install`.
- Run `npm run dev` for local development.
- Run `npm run typecheck` and `npm run build` before packaging.
- On Windows, run `npm run package:windows` to produce an NSIS installer and a portable executable under `release/`.

## Security
- Renderer runs with context isolation, sandboxing, and Node integration disabled.
- Activation tokens are encrypted using Electron safeStorage before being written to the user's application data directory.
- Only the Supabase publishable key is included in the client. Never add service-role keys, secret keys, broker API secrets, or admin credentials.
- Broker execution is not implemented in this desktop foundation.
- Do not distribute until activation/session integration and Windows builds have been tested on real devices.

## Distribution
The NSIS installer is intended for normal installation. The portable executable is intended for users who prefer a download-and-run workflow. A ZIP archive can be published alongside the installer after the portable build has been verified.