'use strict';
// Test version (Kinetic plan 5.1, step 0b): made-up data only.
(() => {
  if (window.top !== window.self) return; // never inside another site's frame
  const ALLOWED = ['https://claude.ai/api/mcp/auth_callback', 'https://claude.com/api/mcp/auth_callback'];
  const app = document.getElementById('app');
  const client = supabase.createClient('https://nrmcgzragiklkuydgkzr.supabase.co', 'sb_publishable_Fm3XD_aHm4jrtik3BGxabg_LNuwu1vF', {
    // localStorage, because the link in the email opens a new tab. Cleared by leave().
    auth: { flowType: 'pkce', storageKey: 'kinetic-connect', persistSession: true, autoRefreshToken: false, detectSessionInUrl: true },
  });
  const id = new URLSearchParams(location.search).get('authorization_id');
  const el = (tag, text, props) => Object.assign(document.createElement(tag), { textContent: text || '' }, props);
  const show = (...nodes) => app.replaceChildren(...nodes);
  const message = (title, text) => show(el('h1', title), el('p', text));
  const leave = async () => {
    try { await client.auth.signOut({ scope: 'local' }); } catch { /* cleared below */ }
    for (const key of Object.keys(localStorage)) if (key.startsWith('kinetic-connect')) localStorage.removeItem(key);
  };
  const failed = async (error) => {
    await leave();
    message('It did not work', (error && error.message ? error.message + '. ' : '') + 'Start again from Claude.');
  };

  // Test version: one shared account with made-up data, no email. The real page asks for the code in the email.
  const login = () => {
    const code = el('input', '', { type: 'text', id: 'code', placeholder: 'Test code', autocomplete: 'off', required: true });
    code.setAttribute('aria-label', 'Test code');
    code.setAttribute('autocapitalize', 'none');
    const wrong = el('p', '');
    const button = el('button', 'Log in');
    const submit = async () => {
      if (!code.reportValidity()) return;
      button.disabled = true;
      const { error } = await client.auth.signInWithPassword({ email: 'test@example.com', password: code.value.trim().toLowerCase() });
      button.disabled = false;
      if (error) { wrong.textContent = error.message === 'Invalid login credentials' ? 'Wrong code.' : error.message; return; }
      ask().catch(failed);
    };
    button.onclick = submit;
    code.onkeydown = (event) => { if (event.key === 'Enter') submit(); };
    show(el('h1', 'Log in to Kinetic'), el('p', 'Test version with made-up data.', { className: 'sub' }), code, wrong, button);
  };

  const ask = async () => {
    const { data, error } = await client.auth.oauth.getAuthorizationDetails(id);
    if (error) return failed(error);
    // An earlier approval that Supabase remembers comes back as a ready address.
    const target = data.redirect_url || data.redirect_uri || (data.client && data.client.redirect_uri) || '';
    if (!ALLOWED.some((url) => target === url || target.startsWith(url + '?'))) {
      await leave();
      return message('Not allowed', 'Only Claude can be connected to Kinetic.');
    }
    const decide = (approve) => async () => {
      app.querySelectorAll('button').forEach((b) => { b.disabled = true; });
      if (data.redirect_url) {
        await leave();
        if (approve) location.assign(data.redirect_url);
        else message('Cancelled', 'Nothing was connected.');
        return;
      }
      const answer = approve
        ? await client.auth.oauth.approveAuthorization(id, { skipBrowserRedirect: true })
        : await client.auth.oauth.denyAuthorization(id, { skipBrowserRedirect: true });
      if (answer.error) return failed(answer.error);
      await leave();
      location.assign(answer.data.redirect_url);
    };
    const list = el('ul');
    ['Workouts and goals (made up)', 'The email you log in with'].forEach((t) => list.append(el('li', t)));
    show(
      el('h1', 'Claude wants to read your Kinetic'), list,
      el('p', 'It cannot change anything. What it reads is sent to Anthropic, outside the EU.'),
      el('p', 'Approve only if you just started this in your own Claude.', { className: 'sub' }),
      el('button', 'Approve', { onclick: decide(true) }),
      el('button', 'Cancel', { onclick: decide(false), className: 'plain' }),
    );
  };

  (async () => {
    if (!id) return message('Kinetic', 'Start from Claude to connect Kinetic.');
    message('Kinetic', 'Loading…');
    const { data, error } = await client.auth.getSession();
    if (error) return failed(error);
    if (data.session) return ask();
    if (new URLSearchParams(location.search).has('code')) {
      return message('Open the link in the same browser', 'Copy the link from the email to the browser where you started.');
    }
    login();
  })().catch(failed);
})();
