// ============================================================================
// MPN — privacy choices (UK GDPR + PECR, EU GDPR + ePrivacy)
// Only strictly necessary storage is used without consent. Optional categories stay off until the
// visitor accepts them; "Reject" is as easy as "Accept"; choices can be changed from any
// [data-cookie-settings] link. Other scripts use:
//   mpnConsent.has('preferences')         → true / false
//   mpnStore.get(key, cat) / set(key, value, cat)
//       saved on the device only with consent for `cat`, otherwise just for this browser session
//   document 'mpn:consent' event          → fired whenever the choices change
// ============================================================================
(function () {
  'use strict';
  const KEY = 'mpnConsent';
  const VERSION = 1;
  const settings = window.MPN_SETTINGS || {};
  // categories shown to visitors: only the ones the site really uses
  const CATS = ['preferences'].concat(settings.analytics && settings.analytics.provider ? ['analytics'] : []);

  const T = {
    en: { title: 'Your privacy choices', text: 'We use only the storage this website needs to work. With your permission, we also remember your choices on this device, such as your language. We do not use advertising or tracking cookies. You can change your mind at any time from “Cookie settings” at the bottom of every page.',
          accept: 'Accept all', reject: 'Reject optional', manage: 'Manage choices', save: 'Save choices', panel: 'Cookie settings', always: 'Always on', policy: 'Cookie Policy', close: 'Close',
          necessary: 'Strictly necessary', necessaryD: 'Needed for the website to work and to remember your privacy choices.',
          preferences: 'Preferences', preferencesD: 'Remembers your language and choices such as closing the newsletter pop-up, so you do not see them again.',
          analytics: 'Analytics', analyticsD: 'Helps us understand how the website is used, so we can improve it.' },
    de: { title: 'Ihre Datenschutzeinstellungen', text: 'Wir verwenden nur die Speicherung, die für den Betrieb dieser Website nötig ist. Mit Ihrer Zustimmung merken wir uns außerdem Ihre Auswahl auf diesem Gerät, zum Beispiel Ihre Sprache. Wir verwenden keine Werbe- oder Tracking-Cookies. Sie können Ihre Entscheidung jederzeit über „Cookie-Einstellungen“ unten auf jeder Seite ändern.',
          accept: 'Alle akzeptieren', reject: 'Optionale ablehnen', manage: 'Auswahl verwalten', save: 'Auswahl speichern', panel: 'Cookie-Einstellungen', always: 'Immer aktiv', policy: 'Cookie-Richtlinie', close: 'Schließen',
          necessary: 'Unbedingt erforderlich', necessaryD: 'Nötig, damit die Website funktioniert und Ihre Datenschutzauswahl gespeichert wird.',
          preferences: 'Präferenzen', preferencesD: 'Speichert Ihre Sprache und Entscheidungen wie das Schließen des Newsletter-Fensters, damit Sie sie nicht erneut sehen.',
          analytics: 'Statistik', analyticsD: 'Hilft uns zu verstehen, wie die Website genutzt wird, damit wir sie verbessern können.' },
    fr: { title: 'Vos choix de confidentialité', text: 'Nous utilisons uniquement le stockage nécessaire au fonctionnement de ce site. Avec votre accord, nous mémorisons aussi vos choix sur cet appareil, comme votre langue. Nous n’utilisons pas de cookies publicitaires ni de traçage. Vous pouvez changer d’avis à tout moment via « Paramètres des cookies » en bas de chaque page.',
          accept: 'Tout accepter', reject: 'Refuser les optionnels', manage: 'Gérer mes choix', save: 'Enregistrer', panel: 'Paramètres des cookies', always: 'Toujours actif', policy: 'Politique relative aux cookies', close: 'Fermer',
          necessary: 'Strictement nécessaires', necessaryD: 'Indispensables au fonctionnement du site et à l’enregistrement de vos choix de confidentialité.',
          preferences: 'Préférences', preferencesD: 'Mémorise votre langue et vos choix, par exemple la fermeture de la fenêtre newsletter, pour ne plus vous les montrer.',
          analytics: 'Statistiques', analyticsD: 'Nous aide à comprendre comment le site est utilisé afin de l’améliorer.' },
    es: { title: 'Tus opciones de privacidad', text: 'Solo usamos el almacenamiento que este sitio necesita para funcionar. Con tu permiso, también recordamos tus elecciones en este dispositivo, como tu idioma. No usamos cookies publicitarias ni de seguimiento. Puedes cambiar de opinión cuando quieras desde «Configuración de cookies», al final de cada página.',
          accept: 'Aceptar todo', reject: 'Rechazar opcionales', manage: 'Gestionar opciones', save: 'Guardar opciones', panel: 'Configuración de cookies', always: 'Siempre activas', policy: 'Política de cookies', close: 'Cerrar',
          necessary: 'Estrictamente necesarias', necessaryD: 'Necesarias para que el sitio funcione y para recordar tus opciones de privacidad.',
          preferences: 'Preferencias', preferencesD: 'Recuerdan tu idioma y elecciones como cerrar la ventana de la newsletter, para que no vuelvas a verla.',
          analytics: 'Analítica', analyticsD: 'Nos ayuda a entender cómo se usa el sitio para poder mejorarlo.' },
    it: { title: 'Le tue scelte sulla privacy', text: 'Usiamo solo l’archiviazione necessaria al funzionamento di questo sito. Con il tuo consenso ricordiamo anche le tue scelte su questo dispositivo, come la lingua. Non usiamo cookie pubblicitari o di tracciamento. Puoi cambiare idea in qualsiasi momento da «Impostazioni cookie» in fondo a ogni pagina.',
          accept: 'Accetta tutto', reject: 'Rifiuta facoltativi', manage: 'Gestisci scelte', save: 'Salva scelte', panel: 'Impostazioni cookie', always: 'Sempre attivi', policy: 'Cookie policy', close: 'Chiudi',
          necessary: 'Strettamente necessari', necessaryD: 'Servono al funzionamento del sito e a ricordare le tue scelte sulla privacy.',
          preferences: 'Preferenze', preferencesD: 'Ricordano la lingua e scelte come la chiusura della finestra newsletter, così non la rivedi.',
          analytics: 'Statistiche', analyticsD: 'Ci aiutano a capire come viene usato il sito per migliorarlo.' },
  };
  const lang = () => { const l = (document.documentElement.lang || 'en').slice(0, 2).toLowerCase(); return T[l] ? l : 'en'; };
  const t = (k) => T[lang()][k] || T.en[k];

  /* ------------------------------------------------------------ state */
  let state = null;
  const MAX_AGE = 365 * 24 * 3600 * 1000;                    // ask again after 12 months
  try {
    const s = JSON.parse(localStorage.getItem(KEY) || 'null');
    if (s && s.v === VERSION && Date.now() - Date.parse(s.date) < MAX_AGE) state = s;
  } catch (e) { state = null; }
  const has = (cat) => cat === 'necessary' || !!(state && state.choices && state.choices[cat]);
  function save(choices) {
    state = { v: VERSION, date: new Date().toISOString(), choices };
    try { localStorage.setItem(KEY, JSON.stringify(state)); } catch (e) { /* blocked: ask again next visit */ }
    if (!choices.preferences) { try { ['mpnLang', 'mpnNewsletterSeen'].forEach((k) => localStorage.removeItem(k)); } catch (e) { /* ignore */ } }
    document.dispatchEvent(new CustomEvent('mpn:consent', { detail: { choices } }));
  }
  const all = (on) => CATS.reduce((o, c) => (o[c] = on, o), {});

  window.mpnConsent = { has, decided: () => !!state, open: () => openPanel() };
  window.mpnStore = {
    get(key, cat) {
      try { return (has(cat) ? localStorage.getItem(key) : null) ?? sessionStorage.getItem(key); } catch (e) { return null; }
    },
    set(key, value, cat) {
      try { (has(cat) ? localStorage : sessionStorage).setItem(key, value); } catch (e) { /* ignore */ }
    },
  };

  /* --------------------------------------------------------------- UI */
  let banner = null, panel = null, lastFocus = null;
  const policyLink = () => `<a href="cookie-policy.html">${t('policy')}</a>`;

  function renderBanner() {
    if (!banner) return;
    banner.innerHTML = `
      <div class="cc-banner-in">
        <p class="cc-title" id="ccTitle">${t('title')}</p>
        <p class="cc-text">${t('text')} ${policyLink()}.</p>
        <div class="cc-actions">
          <button type="button" class="cc-btn" data-cc="reject">${t('reject')}</button>
          <button type="button" class="cc-btn" data-cc="accept">${t('accept')}</button>
          <button type="button" class="cc-link" data-cc="manage">${t('manage')}</button>
        </div>
      </div>`;
  }
  function showBanner() {
    if (banner) return;
    banner = document.createElement('section');
    banner.className = 'cc-banner';
    banner.setAttribute('role', 'region');
    banner.setAttribute('aria-labelledby', 'ccTitle');
    renderBanner();
    banner.addEventListener('click', (e) => {
      const a = e.target.closest('[data-cc]'); if (!a) return;
      if (a.dataset.cc === 'accept') { save(all(true)); hideBanner(); }
      if (a.dataset.cc === 'reject') { save(all(false)); hideBanner(); }
      if (a.dataset.cc === 'manage') openPanel();
    });
    document.body.appendChild(banner);
  }
  function hideBanner() { if (banner) { banner.remove(); banner = null; } }

  function openPanel() {
    closePanel();
    lastFocus = document.activeElement;
    panel = document.createElement('div');
    panel.className = 'cc-overlay';
    const rows = [`<div class="cc-row"><div><strong>${t('necessary')}</strong><p>${t('necessaryD')}</p></div><span class="cc-always">${t('always')}</span></div>`]
      .concat(CATS.map((c) => `<div class="cc-row"><div><strong id="cc-${c}-l">${t(c)}</strong><p>${t(c + 'D')}</p></div>
        <label class="cc-switch"><input type="checkbox" data-cat="${c}" aria-labelledby="cc-${c}-l" ${has(c) ? 'checked' : ''}><span></span></label></div>`));
    panel.innerHTML = `
      <div class="cc-panel" role="dialog" aria-modal="true" aria-labelledby="ccPanelTitle">
        <button type="button" class="cc-x" data-cc="close" aria-label="${t('close')}">×</button>
        <h2 id="ccPanelTitle">${t('panel')}</h2>
        <p class="cc-text">${t('text')} ${policyLink()}.</p>
        ${rows.join('')}
        <div class="cc-actions">
          <button type="button" class="cc-btn" data-cc="reject">${t('reject')}</button>
          <button type="button" class="cc-btn" data-cc="accept">${t('accept')}</button>
          <button type="button" class="cc-btn cc-btn-strong" data-cc="save">${t('save')}</button>
        </div>
      </div>`;
    panel.addEventListener('click', (e) => {
      if (e.target === panel) return closePanel();
      const a = e.target.closest('[data-cc]'); if (!a) return;
      const act = a.dataset.cc;
      if (act === 'close') return closePanel();
      if (act === 'accept') save(all(true));
      if (act === 'reject') save(all(false));
      if (act === 'save') save([...panel.querySelectorAll('input[data-cat]')].reduce((o, i) => (o[i.dataset.cat] = i.checked, o), {}));
      hideBanner(); closePanel();
    });
    panel.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') closePanel();
      if (e.key === 'Tab') {                                   // keep focus inside the dialog
        const f = [...panel.querySelectorAll('button, input, a')];
        if (e.shiftKey && document.activeElement === f[0]) { e.preventDefault(); f[f.length - 1].focus(); }
        else if (!e.shiftKey && document.activeElement === f[f.length - 1]) { e.preventDefault(); f[0].focus(); }
      }
    });
    document.body.appendChild(panel);
    panel.querySelector('.cc-x').focus();
  }
  function closePanel() {
    if (!panel) return;
    panel.remove(); panel = null;
    if (lastFocus && lastFocus.focus) lastFocus.focus();
  }

  function labelSettingsLinks() {
    document.querySelectorAll('[data-cookie-settings]').forEach((el) => { el.textContent = t('panel'); });
  }

  function start() {
    labelSettingsLinks();
    document.addEventListener('click', (e) => {
      const el = e.target.closest('[data-cookie-settings]');
      if (el) { e.preventDefault(); openPanel(); }
    });
    if (!state) showBanner();
    // the landing page can switch language after load: follow it
    new MutationObserver(() => { renderBanner(); labelSettingsLinks(); })
      .observe(document.documentElement, { attributes: true, attributeFilter: ['lang'] });
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start); else start();
})();
