# DealGhost

Web app that ingests sales-call transcripts, extracts deal signals with AI, builds a
persistent revenue memory, and fires an iMessage alert when a live deal matches historical
churn patterns. Core mechanic: signal extraction → memory graph → pattern match →
proactive alert.

## IMPORTANT — read before doing anything

- **Nebius base URL must be `https://api.studio.nebius.com/v1/`** — NOT the default OpenAI
  URL. The client is OpenAI-compatible but the endpoint must be overridden.
- **Butterbase MCP must be configured before any database reads/writes work.** Nothing that
  touches the DB will function until it's set up.
- **Build order:** Butterbase schema must exist before extraction functions can write to it.
  Don't assume tables exist when working on extraction.
- **Never commit API keys.** Use `.env.local` for Nebius, Butterbase, and Photon credentials.
- **Real deadline is 3:00 PM not 4:00 PM.** Demo video must be recorded before 4PM submission. Stop building at 3PM and record what works.
- **Butterbase RAG is the memory layer.** Transcripts ingested via Butterbase RAG. Pattern queries search Butterbase semantically. Nebius reasons over results. Do not build a separate vector store or embedding layer.
- **Shreyash's extraction functions write to Butterbase. Aryan's UI reads from Butterbase.
  They only meet at the database — don't cross into each other's territory.**

## Stack

- Language: TypeScript / JavaScript
- Framework: Next.js 14
- AI inference: Nebius API (OpenAI-compatible client)
- Database/backend: Butterbase (Postgres + MCP)
- Messaging: Photon Spectrum (iMessage)
- Styling: Tailwind CSS

## Layout

- `/app` — Next.js pages and API routes
- `/app/api` — all server-side Nebius and Photon calls
- `/components` — UI components
- `/lib` — Nebius client, Butterbase MCP client, Photon client
- `/types` — shared TypeScript types for signals, deals, patterns

## Ownership

- **Aryan:** `/app` pages, `/components`, Butterbase schema, UI — everything visible
- **Shreyash:** `/app/api` routes, `/lib/nebius`, `/lib/photon`, signal extraction,
  pattern matching — everything intelligent

## Git workflow

- Two branches: `aryan/frontend` and `shreyash/brain`
- Merge to `main` only when a piece is fully working
- Don't push half-built work to main

## Commands

- Run locally: `npm run dev`
- Build: `npm run build`
- Lint: `npm run lint`
- Tests: not set up yet

## Working agreements

- Verify your work before calling a task done — run it and test it, don't assume it works
- Fix the root cause not the symptom — don't paper over problems with workarounds
- If you don't know something or it's not in context, say "I don't know" rather than guessing
- When fixing a bug, write a failing test first and confirm it fails before implementing the fix

---

**Team reminders (not Claude instructions):** Photon Spectrum requires an active Pro
subscription — set up the account before building. Nebius credits were provided at the
hackathon — use them for all AI inference, never OpenAI or Anthropic.
