// ==UserScript==
// @name         LinkedIn – Segnala offerta di lavoro (contenuto illegale)
// @namespace    local.linkedin.segnala-offerta
// @version      0.4.0
// @description  Pulsante accanto al menu ⋯ dell'annuncio: apre la segnalazione, sceglie "Contenuto illegale" e compila il modulo. Si ferma PRIMA dell'invio.
// @author       panza
// @match        *://*.linkedin.com/jobs/view/*
// @run-at       document-idle
// @grant        GM_getValue
// @grant        GM_setValue
// @grant        GM_addStyle
// @grant        GM_registerMenuCommand
// @noframes
// ==/UserScript==

/*
 * Come funziona
 * -------------
 * Solo sulle pagine di dettaglio annuncio (/jobs/view/<id>):
 *  1. aggiunge un pulsante "⚑ Segnala (auto)" subito dopo il pulsante ⋯;
 *  2. al clic: apre il menu ⋯, sceglie "Segnala offerta di lavoro",
 *     poi "Contenuto illegale", poi "Avanti";
 *  3. nel modulo compila: Paese = Italia, categoria = Altro, dettagli =
 *     messaggio configurato, email = email configurata, e spunta SOLO la
 *     casella finale di conferma ("…la mia segnalazione è accurata e
 *     completa"). La casella "segnalatore attendibile DSA" NON viene toccata;
 *  4. SI FERMA: l'invio ("Invia segnalazione") lo clicchi tu dopo un controllo.
 *
 * Pannello di configurazione: pulsante "⚙ Config" in basso a destra
 * (o voce di menu di Tampermonkey). Messaggio ed email sono salvati con
 * GM_setValue/GM_getValue, cioè restano SOLO in Tampermonkey su questo
 * browser: nel file .user.js non c'è nessuna email, solo il testo di default.
 *
 * Gli elementi vengono cercati per testo visibile / aria-label (italiano,
 * con ripiego inglese), non per classi CSS: le classi di LinkedIn cambiano
 * spesso, i testi molto meno. Se un passaggio non trova un elemento, lo
 * script si ferma, lascia il dialog com'è e scrive il motivo nel pannello.
 *
 * Stato: agganci (⋯, dialog, campi) verificati sugli HTML salvati della
 * pagina (14/12/2026); il flusso completo non è ancora stato eseguito dal
 * vivo. Se un passaggio si ferma, guarda il messaggio nel pannello/toast.
 *
 * v0.4.0 — dal DOM reale: il ⋯ ha aria-label "Altre opzioni" (il titolo
 * annuncio è un <p>, niente <h1>: ancore su pulsante "Candidati" e titolo
 * da document.title); dialog cercato anche come <dialog> nativo; campi del
 * modulo presi anche per aria-label (select native, checkbox di conferma).
 *
 * v0.3.0 — apertura/chiusura del pannello (e del toast) via display inline
 * esplicito invece dell'attributo hidden: il CSS della pagina lo scavalcava
 * e "Chiudi" non chiudeva. v0.2.0 — pannello: stili inline su ogni elemento
 * (il foglio CSS veniva ostacolato dalla pagina) e pulsante/pannello
 * spostati in basso a SINISTRA (il dock "Messaggistica" copriva il
 * pulsante in basso a destra).
 */

(function () {
  'use strict';

  // ----------------------------- configurazione -----------------------------
  const DEFAULT_MESSAGE =
    "Dal 7 giugno 2026 gli annunci di lavoro devono indicare la retribuzione iniziale o la fascia retributiva prevista, come stabilito dall'art. 5 del D.Lgs. 96/2026, che attua la Direttiva UE 2023/970 sulla trasparenza retributiva.";
  const STORE = { message: 'liSegnala.msg', email: 'liSegnala.email' };
  const BTN_ID = 'tm-li-segnala-btn';
  const FAB_ID = 'tm-li-segnala-fab';
  const PANEL_ID = 'tm-li-segnala-panel';
  const TOAST_ID = 'tm-li-segnala-toast';
  const STEP_TIMEOUT = 9000;

  let running = false;
  let toastTimer = null;
  let styleAdded = false;

  const memStore = {}; // ripiego fuori da Tampermonkey (anteprima/console)
  function storeGet(key, fallback) {
    try {
      if (typeof GM_getValue === 'function') {
        const v = GM_getValue(key, undefined);
        return v === undefined ? fallback : v;
      }
    } catch (e) { /* ripiego sotto */ }
    return key in memStore ? memStore[key] : fallback;
  }
  function storeSet(key, value) {
    memStore[key] = value;
    try {
      if (typeof GM_setValue === 'function') GM_setValue(key, value);
    } catch (e) { /* resta in memoria */ }
  }
  function getCfg() {
    return {
      message: String(storeGet(STORE.message, DEFAULT_MESSAGE) || DEFAULT_MESSAGE),
      email: String(storeGet(STORE.email, '') || '').trim(),
    };
  }

  // ------------------------------- helper base ------------------------------
  const norm = (s) =>
    String(s || '').replace(/[’‘]/g, "'").replace(/\s+/g, ' ').trim().toLowerCase();
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

  function isVisible(el) {
    if (!el || !el.isConnected) return false;
    if (!el.getClientRects().length) return false;
    const cs = window.getComputedStyle(el);
    return cs.display !== 'none' && cs.visibility !== 'hidden';
  }

  async function waitFor(fn, desc, timeout) {
    const limit = timeout || STEP_TIMEOUT;
    const t0 = Date.now();
    for (;;) {
      let v = null;
      try { v = fn(); } catch (e) { v = null; }
      if (v) return v;
      if (Date.now() - t0 > limit) throw new Error('timeout: non trovato — ' + desc);
      await sleep(100);
    }
  }

  function clickEl(el) {
    if (!el) throw new Error('elemento da cliccare mancante');
    try { el.scrollIntoView({ block: 'center', inline: 'nearest' }); } catch (e) {}
    try { el.focus({ preventScroll: true }); } catch (e) {}
    el.click();
  }

  // Imposta il valore in modo che lo percepisca anche un componente React.
  function setNativeValue(el, value) {
    let proto = null;
    if (el instanceof HTMLSelectElement) proto = HTMLSelectElement.prototype;
    else if (el instanceof HTMLTextAreaElement) proto = HTMLTextAreaElement.prototype;
    else if (el instanceof HTMLInputElement) proto = HTMLInputElement.prototype;
    const desc = proto ? Object.getOwnPropertyDescriptor(proto, 'value') : null;
    if (desc && desc.set) desc.set.call(el, value);
    else el.value = value;
    el.dispatchEvent(new Event('input', { bubbles: true }));
    el.dispatchEvent(new Event('change', { bubbles: true }));
  }

  // Cerca un cliccabile con testo esattamente uguale a uno di `texts`.
  function findByExactText(root, texts, selector) {
    const wanted = texts.map(norm);
    const sel = selector || 'button, a, [role="button"], [role="menuitem"], [role="option"], li, label';
    const els = Array.from(root.querySelectorAll(sel));
    const hit = els.filter((el) => isVisible(el) && wanted.indexOf(norm(el.textContent)) !== -1);
    if (!hit.length) return null;
    const prio = (el) =>
      el.tagName === 'BUTTON' ? 0 :
      el.tagName === 'A' ? 1 :
      el.getAttribute('role') === 'menuitem' ? 2 :
      el.getAttribute('role') === 'option' ? 3 : 4;
    hit.sort((a, b) => prio(a) - prio(b));
    return hit[0];
  }

  // ------------------------------ stato / messaggi --------------------------
  function setStatus(msg, kind) {
    console.log('[SegnalaLinkedIn] ' + msg);
    const st = document.getElementById('tm-li-seg-panel-status');
    if (st) {
      st.textContent = msg;
      st.dataset.kind = kind || 'info';
      st.style.background = kind === 'err' ? '#fdecec' : kind === 'ok' ? '#e6f4e6' : '#eef4fb';
    }
    let toast = document.getElementById(TOAST_ID);
    if (!toast) {
      toast = document.createElement('div');
      toast.id = TOAST_ID;
      document.body.appendChild(toast);
    }
    toast.textContent = msg;
    toast.dataset.kind = kind || 'info';
    toast.hidden = false;
    toast.style.display = 'block';
    if (toastTimer) clearTimeout(toastTimer);
    toastTimer = setTimeout(() => {
      toast.hidden = true;
      toast.style.display = 'none';
    }, 7000);
  }

  // --------------------------------- CSS ------------------------------------
  function ensureStyle() {
    if (styleAdded || document.getElementById('tm-li-segnala-style')) { styleAdded = true; return; }
    const css = `
      .tm-li-segnala-btn{display:inline-flex;align-items:center;gap:6px;margin-left:8px;
        padding:6px 14px;border-radius:999px;border:1px solid #0a66c2;background:#0a66c2;
        color:#fff;font:600 13px/1.2 inherit;cursor:pointer;vertical-align:middle;white-space:nowrap}
      .tm-li-segnala-btn:hover:not(:disabled){background:#004182;border-color:#004182}
      .tm-li-segnala-btn:disabled{opacity:.6;cursor:wait}
      #${FAB_ID}{position:fixed;left:16px;bottom:16px;z-index:999999;padding:8px 14px;
        border-radius:999px;border:1px solid #0a66c2;background:#fff;color:#0a66c2;
        font:600 13px/1.2 inherit;cursor:pointer;box-shadow:0 2px 10px rgba(0,0,0,.25)}
      #${FAB_ID}:hover{background:#eef4fb}
      #${PANEL_ID}{position:fixed;left:16px;bottom:64px;z-index:999999;width:370px;
        max-width:calc(100vw - 32px);max-height:calc(100vh - 96px);overflow:auto;
        background:#fff;color:#191919;border:1px solid rgba(0,0,0,.2);border-radius:12px;
        box-shadow:0 8px 32px rgba(0,0,0,.35);padding:14px 16px;font:14px/1.45 inherit}
      #${PANEL_ID} h2{font-size:15px;margin:0 0 4px}
      #${PANEL_ID} label{display:block;font-weight:600;margin:12px 0 4px;font-size:13px}
      #${PANEL_ID} textarea,#${PANEL_ID} input{width:100%;box-sizing:border-box;padding:8px;
        border:1px solid rgba(0,0,0,.45);border-radius:6px;font:14px/1.45 inherit;background:#fff}
      #${PANEL_ID} .tm-li-row{display:flex;gap:8px;margin-top:12px;flex-wrap:wrap}
      #${PANEL_ID} button{padding:7px 14px;border-radius:999px;cursor:pointer;
        font:600 13px/1.2 inherit;border:1px solid #0a66c2}
      #${PANEL_ID} .tm-li-primary{background:#0a66c2;color:#fff}
      #${PANEL_ID} .tm-li-ghost{background:#fff;color:#0a66c2}
      #${PANEL_ID} .tm-li-note{font-size:12px;color:rgba(0,0,0,.65);margin-top:8px}
      #tm-li-seg-panel-status{margin-top:12px;padding:8px 10px;border-radius:8px;
        background:#eef4fb;font-size:13px;white-space:pre-wrap}
      #tm-li-seg-panel-status[data-kind="err"]{background:#fdecec}
      #tm-li-seg-panel-status[data-kind="ok"]{background:#e6f4e6}
      #${TOAST_ID}{position:fixed;left:50%;transform:translateX(-50%);bottom:20px;
        z-index:999999;max-width:min(92vw,640px);padding:10px 16px;border-radius:10px;
        background:rgba(25,25,25,.94);color:#fff;font:14px/1.45 inherit;
        box-shadow:0 6px 24px rgba(0,0,0,.4);text-align:center}
      #${TOAST_ID}[data-kind="err"]{background:#b00020}
      #${TOAST_ID}[data-kind="ok"]{background:#1b5e20}
    `;
    // GM_addStyle inietta il CSS bypassando la CSP della pagina; ripiego <style>.
    if (typeof GM_addStyle === 'function') {
      try { GM_addStyle(css); styleAdded = true; return; } catch (e) { /* ripiego sotto */ }
    }
    const style = document.createElement('style');
    style.id = 'tm-li-segnala-style';
    style.textContent = css;
    (document.head || document.documentElement).appendChild(style);
    styleAdded = true;
  }

  // --------------------------- pannello di config ---------------------------
  // NB: gli stili qui sono INLINE su ogni elemento, di proposito: affidarsi
  // solo al foglio CSS iniettato faceva collassare i campi nella pagina
  // (textarea/input a altezza zero). Pulsante e pannello stanno in basso a
  // SINISTRA: a destra il dock "Messaggistica" copriva il pulsante.
  function h(tag, cssText, text) {
    const e = document.createElement(tag);
    if (cssText) e.style.cssText = cssText;
    if (text !== undefined) e.textContent = text;
    return e;
  }
  const PANEL_STYLE =
    'display:none;position:fixed;left:16px;bottom:64px;z-index:2147483647;width:370px;' +
    'max-width:calc(100vw - 32px);max-height:calc(100vh - 96px);overflow:auto;' +
    'background:#fff;color:#191919;border:1px solid rgba(0,0,0,.25);border-radius:12px;' +
    'box-shadow:0 8px 32px rgba(0,0,0,.35);padding:14px 16px;' +
    'font-family:inherit;font-size:14px;line-height:1.45;';
  const FAB_STYLE =
    'position:fixed;left:16px;bottom:16px;z-index:2147483647;padding:8px 14px;' +
    'border-radius:999px;border:1px solid #0a66c2;background:#fff;color:#0a66c2;' +
    'font-size:13px;font-weight:600;cursor:pointer;pointer-events:auto;' +
    'box-shadow:0 2px 10px rgba(0,0,0,.25);';
  const NOTE_STYLE = 'font-size:12px;color:rgba(0,0,0,.65);margin-top:8px;';
  const LABEL_STYLE = 'display:block;font-weight:600;margin:12px 0 4px;font-size:13px;';
  const FIELD_STYLE =
    'display:block;width:100%;box-sizing:border-box;padding:8px;' +
    'border:1px solid rgba(0,0,0,.55);border-radius:6px;background:#fff;color:#191919;' +
    'font-size:14px;line-height:1.45;';
  const BTN_STYLE =
    'padding:7px 14px;border-radius:999px;cursor:pointer;font-size:13px;font-weight:600;';

  function ensureFab() {
    let fab = document.getElementById(FAB_ID);
    if (fab) return fab;
    fab = h('button', FAB_STYLE, '⚙ Config segnalazione');
    fab.type = 'button';
    fab.id = FAB_ID;
    fab.title = 'Configura messaggio ed email della segnalazione automatica';
    fab.addEventListener('pointerdown', (e) => { e.stopPropagation(); });
    fab.addEventListener('click', (e) => {
      e.preventDefault();
      e.stopPropagation();
      togglePanel();
    });
    document.body.appendChild(fab);
    return fab;
  }

  function buildPanel() {
    ensureStyle();
    if (document.getElementById(PANEL_ID)) { ensureFab(); return; }

    const panel = h('section', PANEL_STYLE);
    panel.id = PANEL_ID;
    panel.hidden = true;
    panel.style.display = 'none'; // esplicito: hidden da solo viene scavalcato dal CSS pagina
    panel.setAttribute('aria-label', 'Configurazione segnalazione LinkedIn');

    const intro = h('div', NOTE_STYLE,
      'Lo script compila il modulo della segnalazione "Contenuto illegale" ' +
      'e si ferma prima di "Invia segnalazione".');
    intro.style.marginTop = '0';

    const labMsg = h('label', LABEL_STYLE, 'Messaggio da mettere in "Ci sono altri dettagli…"');
    labMsg.htmlFor = 'tm-li-seg-msg';
    const ta = h('textarea', FIELD_STYLE + 'height:110px;resize:vertical;');
    ta.id = 'tm-li-seg-msg';
    ta.rows = 6;

    const labEmail = h('label', LABEL_STYLE, 'Email da mettere nel modulo (può restare vuota)');
    labEmail.htmlFor = 'tm-li-seg-email';
    const inpEmail = h('input', FIELD_STYLE);
    inpEmail.id = 'tm-li-seg-email';
    inpEmail.type = 'email';
    inpEmail.autocomplete = 'off';
    inpEmail.placeholder = 'nome@esempio.it';

    const row = h('div', 'display:flex;gap:8px;margin-top:12px;flex-wrap:wrap;');
    const btnSave = h('button', BTN_STYLE + 'background:#0a66c2;color:#fff;border:1px solid #0a66c2;', 'Salva');
    const btnDefault = h('button', BTN_STYLE + 'background:#fff;color:#0a66c2;border:1px solid #0a66c2;', 'Messaggio di default');
    const btnClose = h('button', BTN_STYLE + 'background:#fff;color:#0a66c2;border:1px solid #0a66c2;', 'Chiudi');
    btnSave.type = 'button';
    btnDefault.type = 'button';
    btnClose.type = 'button';
    row.append(btnSave, btnDefault, btnClose);

    const note = h('div', NOTE_STYLE,
      'Messaggio ed email vengono salvati da Tampermonkey (GM storage) solo su ' +
      'questo browser: non sono scritti nel file dello script.');
    const status = h('div',
      'margin-top:12px;padding:8px 10px;border-radius:8px;background:#eef4fb;' +
      'font-size:13px;white-space:pre-wrap;', 'Pronto.');
    status.id = 'tm-li-seg-panel-status';
    status.dataset.kind = 'info';

    panel.append(
      h('h2', 'font-size:15px;margin:0 0 4px;', 'Segnalazione LinkedIn — configura'),
      intro, labMsg, ta, labEmail, inpEmail, row, note, status
    );
    document.body.appendChild(panel);
    ensureFab();

    btnSave.addEventListener('click', () => {
      storeSet(STORE.message, ta.value.trim() || DEFAULT_MESSAGE);
      storeSet(STORE.email, inpEmail.value.trim());
      setStatus('Configurazione salvata in Tampermonkey (solo su questo browser).', 'ok');
    });
    btnDefault.addEventListener('click', () => {
      ta.value = DEFAULT_MESSAGE;
      setStatus('Messaggio di default inserito: premi "Salva" per usarlo.');
    });
    btnClose.addEventListener('click', () => togglePanel(false));
  }

  function togglePanel(force) {
    buildPanel();
    let panel = document.getElementById(PANEL_ID);
    if (!panel || !panel.querySelector('#tm-li-seg-msg')) {
      if (panel) panel.remove();
      const fab = document.getElementById(FAB_ID);
      if (fab) fab.remove();
      buildPanel();
      panel = document.getElementById(PANEL_ID);
    }
    const isShown = panel.style.display !== 'none';
    const show = typeof force === 'boolean' ? force : !isShown;
    if (show) {
      const cfg = getCfg();
      panel.querySelector('#tm-li-seg-msg').value = cfg.message;
      panel.querySelector('#tm-li-seg-email').value = cfg.email;
    }
    panel.style.display = show ? 'block' : 'none';
    panel.hidden = !show;
  }

  // ------------------------- pulsante accanto ai ⋯ -------------------------
  const isJobView = () => /^\/jobs\/view\//.test(window.location.pathname);

  // Pulsante "Candidati" dell'annuncio: unico nella scheda, ottima àncora.
  function findApplyEl() {
    const els = Array.from(document.querySelectorAll('a, button'));
    return els.find((el) =>
      isVisible(el) &&
      (norm(el.textContent) === 'candidati' ||
        norm(el.getAttribute('aria-label') || '').indexOf('candidati sul sito') === 0)
    ) || null;
  }

  // Titolo annuncio: nella pagina reale è un <p> (niente <h1>); il suo testo
  // è il primo segmento di document.title ("Titolo | Azienda | LinkedIn").
  function findJobTitleEl() {
    const wanted = norm((document.title || '').split('|')[0]);
    if (wanted) {
      const hits = Array.from(
        document.querySelectorAll('h1, h2, h3, h4, h5, h6, p, span, div, [role="heading"]')
      ).filter((el) =>
        isVisible(el) && norm(el.textContent) === wanted && el.childElementCount <= 3
      );
      if (hits.length) return hits[0];
    }
    return document.querySelector('h1');
  }

  function findMoreButton() {
    // Dagli HTML salvati: il ⋯ dell'annuncio ha aria-label "Altre opzioni".
    // Anche le card dei lavori simili hanno "Altre opzioni", ma stanno dentro
    // un <a> e in un altro contenitore: si sceglie il ⋯ che condivide il
    // contenitore locale con "Candidati" / col titolo annuncio.
    const cands = Array.from(document.querySelectorAll('button, [role="button"]')).filter((el) => {
      if (!isVisible(el) || el.id === BTN_ID) return false;
      const label = norm(el.getAttribute('aria-label') || el.getAttribute('title') || '');
      const text = norm(el.textContent);
      return (
        /altre opzioni|altre azioni|più opzioni|più azioni|more options|more actions|mostra opzioni|show more options/.test(label) ||
        ['⋯', '...', '…', '•••'].indexOf(text) !== -1
      );
    });
    if (!cands.length) return null;

    const anchors = [findApplyEl(), findJobTitleEl(), document.querySelector('h1')].filter(Boolean);
    for (const anchor of anchors) {
      let anc = anchor;
      for (let i = 0; i < 8 && anc; i++) {
        const hits = cands.filter((c) => anc.contains(c));
        const good = hits.find((c) => !c.closest('a')) || hits[0];
        if (good) return good;
        anc = anc.parentElement;
      }
    }
    return cands.find((c) => !c.closest('a')) || cands[0];
  }

  function injectButton() {
    if (!isJobView()) {
      const old = document.getElementById(BTN_ID);
      if (old) old.remove();
      return false;
    }
    const existing = document.getElementById(BTN_ID);
    if (existing && existing.isConnected) return true;
    const more = findMoreButton();
    if (!more) return false;
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.id = BTN_ID;
    btn.className = 'tm-li-segnala-btn';
    btn.style.cssText =
      'display:inline-flex;align-items:center;gap:6px;margin-left:8px;flex-shrink:0;' +
      'padding:6px 14px;border-radius:999px;border:1px solid #0a66c2;background:#0a66c2;' +
      'color:#fff;font-size:13px;font-weight:600;cursor:pointer;vertical-align:middle;white-space:nowrap;';
    btn.innerHTML = '<span aria-hidden="true">⚑</span><span>Segnala (auto)</span>';
    btn.title =
      'Apre la segnalazione "Contenuto illegale", la compila e si ferma prima dell\'invio';
    btn.setAttribute('aria-label', 'Segnala offerta di lavoro (automatico, si ferma prima dell’invio)');
    btn.addEventListener('click', () => { runReport(); });
    more.insertAdjacentElement('afterend', btn);
    return true;
  }

  // ------------------------------- dialog -----------------------------------
  function findReportDialog() {
    const heads = Array.from(document.querySelectorAll('h1, h2, [role="heading"]')).filter(
      (el) =>
        isVisible(el) &&
        ['segnala questa offerta di lavoro', 'segnala offerta di lavoro', 'report this job']
          .some((t) => norm(el.textContent).indexOf(t) !== -1)
    );
    for (const h of heads) {
      let dlg = h.closest('dialog') || h.closest('[role="dialog"]') || h.closest('[aria-modal="true"]');
      if (dlg) return dlg;
      let anc = h.parentElement;
      for (let i = 0; i < 7 && anc; i++) {
        if (findByExactText(anc, ['Avanti', 'Continue', 'Indietro', 'Back'])) return anc;
        anc = anc.parentElement;
      }
    }
    const anyDlg = Array.from(document.querySelectorAll('dialog[open], [role="dialog"], [aria-modal="true"]'))
      .filter(isVisible);
    return anyDlg[0] || null;
  }

  // Elemento (label/p/span/…) che inizia con uno degli hint di testo.
  function findLabelElement(root, hints) {
    const wanted = hints.map(norm);
    const els = Array.from(root.querySelectorAll('label, p, span, div')).filter(isVisible);
    const cands = els
      .map((el) => ({ el, t: norm(el.textContent) }))
      .filter((c) => wanted.some((w) => c.t === w || c.t.indexOf(w) === 0))
      .sort((a, b) => a.t.length - b.t.length);
    return cands.length ? cands[0].el : null;
  }

  // Controllo associato all'etichetta: for/id, discendente, o campo vicino.
  function findControlByLabel(root, hints, selector) {
    const lab = findLabelElement(root, hints);
    if (!lab) return null;
    if (lab.tagName === 'LABEL' && lab.htmlFor) {
      const byId = document.getElementById(lab.htmlFor);
      if (byId && root.contains(byId)) return byId;
    }
    const inner = lab.querySelector(selector);
    if (inner) return inner;
    let anc = lab.parentElement;
    for (let i = 0; i < 5 && anc; i++) {
      const hits = anc.querySelectorAll(selector);
      if (hits.length === 1) return hits[0];
      if (hits.length > 1) break; // contenitore con più campi: ambiguo, meglio il ripiego
      anc = anc.parentElement;
    }
    return null;
  }

  // Sceglie un'opzione da una tendina (select nativa o combobox su misura).
  async function pickDropdown(dialog, hints, orderIndex, optionTexts, nome, ariaSelector) {
    let control =
      (ariaSelector && dialog.querySelector(ariaSelector)) ||
      findControlByLabel(dialog, hints, 'select') ||
      findControlByLabel(dialog, hints, '[role="combobox"]') ||
      dialog.querySelectorAll('select')[orderIndex] ||
      findControlByLabel(dialog, hints, 'button');
    if (!control) control = dialog.querySelectorAll('select')[orderIndex] || null;
    if (!control) throw new Error('tendina non trovata: ' + nome);

    if (control.tagName === 'SELECT') {
      const wanted = optionTexts.map(norm);
      const opt = Array.from(control.options).find(
        (o) => wanted.indexOf(norm(o.textContent)) !== -1 || wanted.indexOf(norm(o.value)) !== -1
      );
      if (!opt) {
        const disponibili = Array.from(control.options).map((o) => norm(o.textContent)).join(', ');
        throw new Error(
          'opzione "' + optionTexts[0] + '" assente nella tendina ' + nome +
          ' (disponibili: ' + disponibili + ')'
        );
      }
      setNativeValue(control, opt.value);
      await sleep(250);
      return;
    }

    // Combobox personalizzato: clicco e cerco l'opzione (spesso è un portale in fondo al body).
    clickEl(control);
    await sleep(300);
    const opt = await waitFor(
      () => findByExactText(document, optionTexts, '[role="option"], button, a, li, [role="menuitem"]'),
      'opzione "' + optionTexts[0] + '" della tendina ' + nome,
      5000
    );
    clickEl(opt);
    await sleep(250);
  }

  function setTextValue(el, value) {
    el.scrollIntoView({ block: 'center', inline: 'nearest' });
    try { el.focus({ preventScroll: true }); } catch (e) {}
    setNativeValue(el, value);
  }

  // Testo "umano" associato a una casella: label for/id, label contenente,
  // o contenitore immediato (solo se corto, per non prendere tutto il dialog).
  function associatedText(root, control) {
    const parts = [];
    const aria = norm(control.getAttribute('aria-label') || '');
    if (aria) parts.push(aria);
    if (control.id) {
      const lab = Array.from(root.querySelectorAll('label')).find((l) => l.htmlFor === control.id);
      if (lab) parts.push(norm(lab.textContent));
    }
    const closeLab = control.closest('label');
    if (closeLab) parts.push(norm(closeLab.textContent));
    let anc = control.parentElement;
    for (let i = 0; i < 2 && anc; i++) {
      const t = norm(anc.textContent);
      if (t && t.length < 300) parts.push(t);
      anc = anc.parentElement;
    }
    return parts.join(' | ');
  }

  // Spunta SOLO la conferma finale; la casella DSA ("segnalatore attendibile")
  // non contiene il testo cercato e resta dov'è.
  async function checkConfirmation(dialog) {
    let target = dialog.querySelector('input[type="checkbox"][aria-label*="accurata e completa"]');
    if (!target) {
      const boxes = Array.from(dialog.querySelectorAll('input[type="checkbox"], [role="checkbox"]'));
      target = boxes.find((b) => {
        const t = associatedText(dialog, b);
        return /accurata e completa/.test(t) && !/segnalatore attendibile/.test(t);
      });
    }
    if (!target) {
      throw new Error(
        'casella di conferma finale ("…accurata e completa") non trovata: ' +
        'forse va scrollato il contenuto del dialog'
      );
    }
    const isChecked = (el) =>
      el.tagName === 'INPUT' ? el.checked : el.getAttribute('aria-checked') === 'true';
    if (isChecked(target)) return;
    target.scrollIntoView({ block: 'center', inline: 'nearest' });
    await sleep(150);
    let clickable = target;
    if (target.id) {
      const lab = Array.from(dialog.querySelectorAll('label')).find((l) => l.htmlFor === target.id);
      if (lab) clickable = lab;
    } else if (target.closest('label')) {
      clickable = target.closest('label');
    }
    clickEl(clickable);
    await sleep(300);
    if (!isChecked(target)) {
      clickEl(target);
      await sleep(300);
    }
    if (!isChecked(target)) throw new Error('la casella di conferma non si è spuntata');
  }

  // ------------------------------ flusso completo ---------------------------
  async function runReport() {
    if (running) return;
    buildPanel();
    running = true;
    const btn = document.getElementById(BTN_ID);
    const prevLabel = btn ? btn.innerHTML : '';
    if (btn) {
      btn.disabled = true;
      btn.innerHTML = '<span>Segnalazione in corso…</span>';
    }
    const warnings = [];
    try {
      const cfg = getCfg();

      setStatus('1/6 — Apro il menu ⋯ dell\'annuncio…');
      const more = await waitFor(() => findMoreButton(), 'pulsante ⋯ (menu azioni)');
      clickEl(more);
      await sleep(500);

      setStatus('2/6 — Seleziono "Segnala offerta di lavoro"…');
      const item = await waitFor(
        () => findByExactText(document, ['Segnala offerta di lavoro', 'Report this job', 'Segnala annuncio']),
        'voce "Segnala offerta di lavoro" nel menu'
      );
      clickEl(item);

      setStatus('3/6 — Scelgo "Contenuto illegale"…');
      let dialog = await waitFor(() => findReportDialog(), 'dialog di segnalazione');
      const pill = await waitFor(
        () => findByExactText(findReportDialog() || dialog, ['Contenuto illegale', 'Illegal content'], 'button, a, [role="button"], [role="radio"], label'),
        'scelta "Contenuto illegale"'
      );
      clickEl(pill);
      await sleep(400);

      setStatus('4/6 — Clicco "Avanti"…');
      const avanti = await waitFor(() => {
        const b = findByExactText(findReportDialog() || dialog, ['Avanti', 'Continue', 'Next']);
        return b && !b.disabled && b.getAttribute('aria-disabled') !== 'true' ? b : null;
      }, 'pulsante "Avanti" attivo');
      clickEl(avanti);

      setStatus('5/6 — Compilo Paese, categoria, dettagli ed email…');
      dialog = await waitFor(() => {
        const d = findReportDialog();
        return d && d.querySelector('select, [role="combobox"], textarea') ? d : null;
      }, 'modulo "Contenuto illegale" (seconda schermata)', STEP_TIMEOUT + 3000);

      await pickDropdown(dialog, ["Dov'è illegale", 'Dove è illegale', 'Seleziona un paese'], 0, ['Italia', 'Italy'], 'Paese', 'select[aria-label*="illegale"]');
      await sleep(300);
      await pickDropdown(dialog, ['Seleziona la categoria di contenuti illegali', 'Categoria'], 1, ['Altro', 'Other'], 'categoria', 'select[aria-label*="categoria"]');

      const ta =
        dialog.querySelector('textarea[aria-label*="altri dettagli"]') ||
        findControlByLabel(dialog, ['Ci sono altri dettagli'], 'textarea') ||
        dialog.querySelectorAll('textarea')[0];
      if (!ta) throw new Error('area di testo dei dettagli non trovata');
      setTextValue(ta, cfg.message);
      await sleep(200);

      const emailInput =
        dialog.querySelector('input[aria-label*="Indirizzo email"]') ||
        findControlByLabel(dialog, ['Indirizzo email'], 'input:not([type="checkbox"]):not([type="radio"])') ||
        dialog.querySelector('input[type="email"]') ||
        Array.from(dialog.querySelectorAll('input')).find((i) =>
          /@/.test(i.getAttribute('placeholder') || '')
        ) ||
        null;
      if (emailInput && cfg.email) {
        setTextValue(emailInput, cfg.email);
      } else if (emailInput) {
        warnings.push('email vuota nel pannello: il campo email resta vuoto (compilalo a mano se vuoi la notifica di esito)');
      } else {
        warnings.push('campo email non trovato nel modulo');
      }
      await sleep(200);

      setStatus('6/6 — Spunto la casella di conferma finale…');
      await checkConfirmation(dialog);

      const extra = warnings.length ? '\n' + warnings.join('\n') : '';
      setStatus(
        'Fatto: modulo compilato. Controlla tu i campi e clicca "Invia segnalazione" — lo script si ferma qui.' + extra,
        'ok'
      );
    } catch (err) {
      console.error('[SegnalaLinkedIn]', err);
      setStatus(
        'Si è fermato: ' + (err && err.message ? err.message : err) +
        '\nIl dialog è lasciato com\'è: correggi a mano oppure riprova.',
        'err'
      );
    } finally {
      running = false;
      const b = document.getElementById(BTN_ID);
      if (b) {
        b.disabled = false;
        b.innerHTML = prevLabel || '<span aria-hidden="true">⚑</span><span>Segnala (auto)</span>';
      }
    }
  }

  // --------------------------------- avvio ----------------------------------
  function init() {
    buildPanel();
    injectButton();
    if (typeof GM_registerMenuCommand === 'function') {
      GM_registerMenuCommand('Configura segnalazione LinkedIn…', () => togglePanel());
    }
    // LinkedIn è una SPA: il pulsante va reinserito quando React ridisegna la pagina.
    let scheduled = false;
    const recheck = () => {
      if (scheduled) return;
      scheduled = true;
      setTimeout(() => {
        scheduled = false;
        buildPanel(); // ricrea anche il FAB se LinkedIn lo ha rimosso
        injectButton();
      }, 250);
    };
    new MutationObserver(recheck).observe(document.body, { childList: true, subtree: true });
    setInterval(() => {
      if (isJobView() && !document.getElementById(BTN_ID)) injectButton();
    }, 3000);
    console.info('[SegnalaLinkedIn] attivo su ' + window.location.pathname);
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init, { once: true });
  } else {
    init();
  }
})();
