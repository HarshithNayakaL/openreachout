# Reachwork v0.2 scope

The user's latest pasted specification replaces the earlier outreach-platform brief.

1. Confirm plain-language requirements and a desired count, research people with Treg's hosted API, and curate saved lists.
2. Generate and edit personal email drafts through OpenAI structured output.
3. Export contacts and drafts, copy individual fields, or open Gmail, Outlook, or the default mail app.

Rust is retained as explicitly requested earlier. One Axum process serves the website, APIs, and bounded background research/drafting tasks. One SQLite database persists the state. This is a single-owner local application that binds only to loopback. There are no mailbox credentials, SMTP, IMAP, sends, inbox sync, sequences, or autonomous bots.

Live mode is the default. An explicit, visibly labeled demo mode is available when credentials are missing, as required by the new specification. Demo lists retain their mode permanently; changing the workspace mode does not relabel old records as live.

## Approved next stage — 1 December 2026

The user approved extending the existing personal workspace with Gemini Decision 1 qualification, managed Antigravity company-context research, explicit shortlist approval before paid Treg email enrichment, reusable local lookup caching, and reviewed context for drafts. Keep the frontend plain and functional. Voice, a public API gateway, mailbox connections, and automated sending remain outside this build. See QUALIFIED_RESEARCH.md for architecture and current provider limits.
