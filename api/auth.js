// GitHub login for the admin panel (Decap CMS) — step 1: send the editor to GitHub.
// Needs two Vercel environment variables from a GitHub OAuth App:
//   OAUTH_GITHUB_CLIENT_ID, OAUTH_GITHUB_CLIENT_SECRET
// The OAuth App "Authorization callback URL" must be https://<your-domain>/api/callback
const crypto = require('node:crypto');

module.exports = (req, res) => {
  const clientId = process.env.OAUTH_GITHUB_CLIENT_ID;
  if (!clientId) {
    res.statusCode = 500;
    return res.end('Admin login is not configured: set OAUTH_GITHUB_CLIENT_ID and OAUTH_GITHUB_CLIENT_SECRET on Vercel.');
  }
  const host = req.headers['x-forwarded-host'] || req.headers.host;
  const state = crypto.randomBytes(24).toString('hex');
  const params = new URLSearchParams({
    client_id: clientId,
    redirect_uri: `https://${host}/api/callback`,
    scope: process.env.OAUTH_GITHUB_SCOPE || 'repo',
    state,
  });
  // the state cookie proves that the callback belongs to a login started here
  res.setHeader('Set-Cookie', `mpn_oauth_state=${state}; Path=/api; HttpOnly; Secure; SameSite=Lax; Max-Age=600`);
  res.setHeader('Cache-Control', 'no-store');
  res.statusCode = 302;
  res.setHeader('Location', `https://github.com/login/oauth/authorize?${params}`);
  res.end();
};
