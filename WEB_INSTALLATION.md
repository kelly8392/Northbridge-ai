# Northbridge Web Installation & Deployment

This repository contains the Northbridge application source. The web version is built from the same Expo/React Native project; it is not distributed as an Android APK.

## Run locally

Requirements: Node.js and npm.

```bash
npm install
npm run web
```

Open the local URL printed by Expo.

## Build the web release

```bash
npm install
npm run typecheck
npm run build:web
```

The web export is written to `dist/`. Expo copies the files in `public/` into the web export.

## Deploy with Vercel

1. Import `kelly8392/Northbridge-ai` into Vercel.
2. Select the web application project.
3. Set the build command to `npm run build:web`.
4. Set the output directory to `dist`.
5. Keep required environment variables in Vercel Project Settings. Never commit API keys, Supabase service-role keys, signing secrets, or other credentials to GitHub.
6. Deploy a Preview first, test it, then promote to Production only after the release checks pass.

## Current deployment references

- Production: https://northbridge-market-ecosystem.vercel.app/
- Latest verified Preview before the PWA implementation: https://northbridge-market-ecosystem-m3zk5q1lx-notrhwave.vercel.app

A new deployment must be built from the PWA branch/commit before the live site includes these changes.

## Install Northbridge on a phone

The repository now includes:
- `public/manifest.json` with standalone display settings and app identity.
- `public/service-worker.js` to cache the application shell and static assets.
- Northbridge SVG app and browser icons.
- Web document metadata and automatic service-worker registration in `app/+html.tsx`.

After the PWA-enabled build is deployed over HTTPS:

1. Open the website in Chrome on Android.
2. Open Chrome's menu.
3. Tap **Install app** or **Add to Home screen** (the wording depends on Chrome version).
4. Launch Northbridge from the new home-screen icon.

On iPhone/iPad, open the site in Safari, tap Share, then **Add to Home Screen**.

The offline cache is deliberately limited to the app shell and static assets. Authentication, market data, Research AI, Signals, Quant Lab APIs and other live/user-specific requests are not cached. Those features still require an internet connection.

## Release checks

Before promoting a build:
- Confirm type checking passes.
- Confirm the web export contains `manifest.json`, `service-worker.js`, and the icon files.
- Verify the manifest is served as JSON and the service worker registers successfully on HTTPS.
- Test install prompt / Add to Home Screen on Android Chrome.
- Test sign-in and sign-out.
- Test Dashboard, Research, Signals, and Quant Lab.
- Verify authenticated API requests and permissions.
- Check the layout on desktop and Android Chrome.
- Test offline launch and confirm live-data features clearly require connectivity.
- Review deployment logs and security configuration.
- Confirm the production deployment points to the intended commit.

## Important

The PWA implementation is committed on its feature branch. It is not live until that branch is built and deployed. Browser installation and offline behaviour still require verification on the deployed site and a real device.
