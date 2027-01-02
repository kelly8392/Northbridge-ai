# Ollama setup for Northbridge AI

Northbridge's research worker, Education AI tutor and member journal AI review now use Ollama's native `/api/chat` endpoint and JSON-schema structured output. It no longer requires a hosted AI gateway credential.

## Required Supabase Edge Function secrets

Configure these secrets in the Supabase project that hosts Northbridge:

- `OLLAMA_BASE_URL`: HTTPS base URL of the Ollama server reachable from Supabase Edge Functions, for example `https://ollama.example.com`. Do not use `localhost` for a remote Supabase deployment.
- `OLLAMA_MODEL`: installed model name. The code default is `qwen2.5:7b`; choose a model that is actually pulled on the server.
- `OLLAMA_API_KEY`: optional bearer token when an authenticated reverse proxy protects the Ollama endpoint. Native Ollama deployments do not automatically provide API-key authentication.

Do not put secrets in the mobile app, source files, or Git history.

## Server requirements

1. Install Ollama on a persistent server with enough RAM/VRAM for the chosen model.
2. Pull the selected model on that server, for example `ollama pull qwen2.5:7b`.
3. Expose the API only through a secured HTTPS reverse proxy or private network route accessible to Supabase Edge Functions.
4. Restrict access to the research worker. Do not expose an unauthenticated Ollama port to the public internet.
5. Set the Supabase secrets above, then deploy the updated `process-research-jobs` Edge Function.
6. Run a small source-grounded research job and verify all eleven agent stages, stored outputs, model identity, timeouts and failure handling before relying on the results.

## Important deployment boundary

Changing the GitHub code does not install Ollama, host a model, configure Supabase secrets, or deploy the Edge Function. Those infrastructure steps require a reachable Ollama server and access to the Supabase project. AI output remains research assistance only; deterministic market calculations, signal validation, risk controls and paper-trading logic remain separate.
