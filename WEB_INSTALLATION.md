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

The web export is written to `dist/`.

## Deploy with Vercel

1. Import `kelly8392/Northbridge-ai` into Vercel.
2. Select the web application project.
3. Set the build command to `npm run build:web`.
4. Set the output directory to `dist`.
5. Keep required environment variables in Vercel Project Settings. Never commit API keys, Supabase service-role keys, signing secrets, or other credentials to GitHub.
6. Deploy a Preview first, test it, then promote to Production only after the release checks pass.

## Current deployment references

- Production: https://northbridge-market-ecosystem.vercel.app/
- Latest verified Preview at the time this guide was added: https://northbridge-market-ecosystem-m3zk5q1lx-notrhwave.vercel.app

The Preview URL is a test deployment, not the production release.

## Browser installation

The web app can be opened directly in a supported browser. A separate installable PWA experience (browser "Install app" / "Add to Home Screen") requires a valid web app manifest, service worker, and production checks. Do not assume PWA installation is enabled until those items are verified.

## Release checks

Before promoting a build:
- Confirm type checking passes.
- Test sign-in and sign-out.
- Test Dashboard, Research, Signals, and Quant Lab.
- Verify authenticated API requests and permissions.
- Check the layout on desktop and Android Chrome.
- Review deployment logs and security configuration.
- Confirm the production deployment points to the intended commit.

## Important

This guide documents the web build and deployment workflow. It does not claim that every production-readiness or end-to-end test has passed.
