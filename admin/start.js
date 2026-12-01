// The GitHub login runs through this site's own /api/auth function (see api/auth.js),
// so base_url is always the address the admin panel was opened from.
window.CMS.init({ config: { backend: { base_url: window.location.origin } } });
