// Authentication is requested at the action, never as a page before the form.
export function requestAccess(api, modal, closeModal, modalRoot, onCancel) {
  return new Promise((resolve, reject) => {
    modal('Password required', 'Enter the owner password to run research or use saved work.', `<form id="unlock-action"><div class="field"><label for="action-password">Password</label><input id="action-password" type="password" autocomplete="current-password" required minlength="12" maxlength="128"></div><p id="unlock-message" role="status"></p><div class="form-actions"><button class="btn" type="button" id="cancel-unlock">Cancel</button><button class="btn primary" type="submit">Continue</button></div></form>`);
    onCancel(() => reject(Error('Action canceled. No provider request was started.')));
    const form = modalRoot.querySelector('form'), input = form.querySelector('input'), message = form.querySelector('#unlock-message');
    form.querySelector('#cancel-unlock').onclick = closeModal;
    form.onsubmit = async event => {
      event.preventDefault();
      const button = form.querySelector('[type=submit]');
      if (button.disabled) return;
      button.disabled = true;
      try {
        await api('/access/login', {password:input.value});
        input.value = '';
        onCancel(null);
        closeModal();
        resolve();
      } catch (error) { input.value = ''; message.textContent = error.message; input.focus(); }
      finally { button.disabled = false; }
    };
    input.focus();
  });
}
