# Shared-password checks

Run `cargo test --locked` and `node --check web/app.js` / `node --check web/access.js`.

The access suite exercises all existing data and provider routes anonymously and confirms no operation, provider receipt, or list is created. It checks correct/incorrect passwords, cookie attributes, authenticated reads, copied-cookie denial after logout, throttling, request size, forged cookies, Host/Origin rejection, missing password, remote-preview rejection, and workspace redirects. A unit test checks expired and future authentication timestamps. Provider workflow fixtures explicitly opt into local preview; they do not weaken runtime defaults.

Manual local check: set a temporary password in the environment, restart, visit `/app`, unlock, open saved lists, lock, then retry a saved list and an export URL. Both should require unlocking. Do not commit the temporary password. Restart with it unset and preview disabled to check the locked setup message. No live provider calls are needed for these checks.

The password can be entered later as a hosting secret. Hosting integration and live provider acceptance remain separate work.

Verified locally: all 27 automated tests pass; Clippy with warnings denied, Rust formatting, and both JavaScript syntax checks pass. Browser acceptance used an isolated in-memory database and a fixture password: `/app` redirected to login, correct login opened the research workspace, Lock workspace returned to login, and a direct saved-lists URL required unlocking again. No provider credits or existing saved data were used.
