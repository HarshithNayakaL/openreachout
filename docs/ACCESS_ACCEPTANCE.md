# Shared-password checks

Run `cargo test --locked` and `node --check web/app.js` / `node --check web/access.js`.

The access suite exercises all existing data and provider routes anonymously and confirms no operation, provider receipt, or list is created. It checks correct/incorrect passwords, cookie attributes, authenticated reads, copied-cookie denial after logout, throttling, request size, forged cookies, Host/Origin rejection, missing password, remote-preview rejection, and public workspace access and stateless requirement preparation. A unit test checks expired and future authentication timestamps. Provider workflow fixtures explicitly opt into local preview; they do not weaken runtime defaults.

Manual local check: set a temporary password in the environment and restart. Open `/app` without logging in; enter requirements and review the suggested fields. Clicking Research leads should show a small password dialog over the review. Cancel must retain the brief and edited criteria, with no saved list, operation, or provider call. A correct password authorizes the pending action; wrong passwords cannot start it. Saved work remains private. No full-page login is used.

The password can be entered later as a hosting secret. Hosting integration and live provider acceptance remain separate work.

Verified: 28 tests pass, including stateless anonymous preparation, backend denial of paid actions and private data, and session checks. Clippy, Rust formatting, and JavaScript syntax checks pass. Browser acceptance confirmed the requirements form and review open without authentication, Research leads opens the password dialog over the review, and Cancel preserves edited criteria and starts no provider work. The browser used an isolated in-memory database and a nonfunctional fixture token.
