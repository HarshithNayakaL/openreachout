// The session lives in an HttpOnly cookie. Never persist passwords in the browser.
export function workspaceTarget(raw) {
  try {
    const url = new URL(raw || '/app', location.origin);
    return url.origin === location.origin && (url.pathname === '/app' || url.pathname.startsWith('/app/'))
      ? url.pathname + url.search : '/app';
  } catch { return '/app'; }
}

export async function loginPage(app, api, navigate) {
  document.title = 'Unlock workspace · Reachwork';
  app.innerHTML = '<main class="not-found"><h1>Unlock workspace</h1><p id="access-message" role="status">Checking workspace access…</p><form id="unlock-form" hidden><div class="field"><label for="workspace-password">Workspace password</label><input id="workspace-password" name="password" type="password" autocomplete="current-password" required minlength="12" maxlength="128"></div><div class="form-actions"><button class="btn primary" type="submit">Unlock</button></div></form><p><a href="/">Back to home</a></p></main>';
  const message = app.querySelector('#access-message'), form = app.querySelector('form');
  const target = workspaceTarget(new URLSearchParams(location.search).get('next'));
  try {
    const status = await api('/access/status');
    if (!message.isConnected) return;
    if (status.authenticated) { navigate(target); return; }
    if (!status.configured) {
      message.textContent = 'The workspace is locked. Its owner needs to set the server password during hosting.';
      return;
    }
    message.textContent = 'Enter the password supplied by the workspace owner.';
    form.hidden = false;
    form.querySelector('input').focus();
    form.onsubmit = async event => {
      event.preventDefault();
      const button = form.querySelector('button'), input = form.querySelector('input');
      if (button.disabled) return;
      button.disabled = true;
      message.textContent = 'Checking password…';
      try {
        await api('/access/login', {password: input.value});
        input.value = '';
        navigate(target);
      } catch (error) {
        input.value = '';
        message.textContent = error.message;
        input.focus();
      } finally { button.disabled = false; }
    };
  } catch (error) { message.textContent = error.message; }
}
