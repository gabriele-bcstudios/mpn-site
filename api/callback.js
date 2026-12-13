// GitHub login for the admin panel (Decap CMS) — step 2: GitHub sends the editor back here.
// The code is exchanged for a token, which is handed only to the admin window of this same site.
const crypto = require('node:crypto');

const page = (nonce, script) => `<!doctype html><html><head><meta charset="utf-8"><title>Signing in…</title></head>
<body><p>Signing in… you can close this window if it does not close by itself.</p><script nonce="${nonce}">${script}</script></body></html>`;

module.exports = async (req, res) => {
  const url = new URL(req.url, 'https://placeholder');
  const host = req.headers['x-forwarded-host'] || req.headers.host;
  const origin = `https://${host}`;
  const cookies = Object.fromEntries((req.headers.cookie || '').split(';').map((c) => c.trim().split('=')));
  const nonce = crypto.randomBytes(16).toString('base64');
  res.setHeader('Content-Type', 'text/html; charset=utf-8');
  res.setHeader('Cache-Control', 'no-store');
  res.setHeader('Content-Security-Policy', `default-src 'none'; script-src 'nonce-${nonce}'; base-uri 'none'; frame-ancestors 'none'`);
  res.setHeader('Set-Cookie', 'mpn_oauth_state=; Path=/api; HttpOnly; Secure; SameSite=Lax; Max-Age=0');

  const fail = (message) => {
    const payload = JSON.stringify(`authorization:github:error:${JSON.stringify({ message })}`);
    res.end(page(nonce, `window.opener && window.opener.postMessage(${payload}, ${JSON.stringify(origin)});`));
  };

  const state = url.searchParams.get('state');
  if (!state || !cookies.mpn_oauth_state || state !== cookies.mpn_oauth_state) return fail('Login expired or not started from this site. Please try again.');
  const code = url.searchParams.get('code');
  if (!code) return fail('GitHub did not return a login code.');

  try {
    const r = await fetch('https://github.com/login/oauth/access_token', {
      method: 'POST',
      headers: { Accept: 'application/json', 'Content-Type': 'application/json' },
      body: JSON.stringify({
        client_id: process.env.OAUTH_GITHUB_CLIENT_ID,
        client_secret: process.env.OAUTH_GITHUB_CLIENT_SECRET,
        code,
        redirect_uri: `${origin}/api/callback`,
      }),
    });
    const data = await r.json();
    if (!data.access_token) return fail(data.error_description || 'GitHub refused the login.');
    const success = JSON.stringify(`authorization:github:success:${JSON.stringify({ token: data.access_token, provider: 'github' })}`);
    // Decap's handshake: the popup says "authorizing", the admin window answers, then the token is
    // sent back — only if the answer comes from this same site.
    res.end(page(nonce, `
      (function () {
        var expected = ${JSON.stringify(origin)};
        function receive(e) {
          if (e.origin !== expected) return;
          window.removeEventListener('message', receive, false);
          window.opener.postMessage(${success}, expected);
        }
        window.addEventListener('message', receive, false);
        window.opener.postMessage('authorizing:github', expected);
      })();`));
  } catch (e) {
    fail('Could not reach GitHub. Please try again.');
  }
};
