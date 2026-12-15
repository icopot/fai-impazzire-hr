// ==UserScript==
// @name         LinkedIn – Segnala offerta di lavoro (contenuto illegale)
// @namespace    https://github.com/raizer88/fai-impazzire-hr
// @version      2.1.4
// @description  Pulsante nella riga "Candidati / Salva" dell'annuncio (vista dettaglio e vista elenco): apre la segnalazione, sceglie "Contenuto illegale" e compila il modulo. Si ferma PRIMA dell'invio.
// @author       raizer88
// @match        *://*.linkedin.com/*
// @run-at       document-idle
// @grant        GM_getValue
// @grant        GM_setValue
// @grant        GM_addStyle
// @grant        GM_registerMenuCommand
// @license      MIT
// @downloadURL  https://raw.githubusercontent.com/raizer88/fai-impazzire-hr/main/linkedin-segnala-offerta-lavoro.user.js
// @updateURL    https://raw.githubusercontent.com/raizer88/fai-impazzire-hr/main/linkedin-segnala-offerta-lavoro.user.js
// @noframes
// ==/UserScript==

/*
 * Come funziona
 * -------------
 * Sulle pagine /jobs/* (dettaglio /jobs/view/<id> e vista elenco
 * /jobs/search-results/ con un annuncio selezionato):
 *  1. aggiunge un pulsante "⚑ Segnala (auto)" nella riga dei pulsanti
 *     "Candidati" / "Salva" (se quella riga non si trova, ripiega accanto
 *     al pulsante ⋯);
 *  2. al clic: apre il menu ⋯ (se non è già aperto), sceglie "Segnala offerta
 *     di lavoro", poi "Contenuto illegale", poi "Avanti";
 *  3. nel modulo compila: Paese = Italia, categoria = Altro, dettagli =
 *     messaggio configurato, email = email configurata, e spunta SOLO la
 *     casella finale di conferma ("…la mia segnalazione è accurata e
 *     completa"). La casella "segnalatore attendibile DSA" NON viene toccata;
 *  4. SI FERMA: l'invio ("Invia segnalazione") lo clicchi tu dopo un controllo.
 *
 * Se un tentativo precedente ha lasciato un dialog aperto, il clic successivo
 * lo chiude (pulsante X o dialog.close()) e riparte da capo.
 *
 * Pannello di configurazione: pulsante "⚙ Config segnalazione" in basso a
 * SINISTRA (o voce nel menu di Tampermonkey). Messaggio ed email sono salvati
 * con GM_setValue/GM_getValue, cioè restano nello storage di Tampermonkey su
 * questo browser: nel file .user.js non c'è nessuna email, solo il testo di
 * default. Se hai attivato la sincronizzazione di Tampermonkey i valori
 * possono essere sincronizzati tra i tuoi dispositivi.
 *
 * Gli elementi vengono cercati per testo visibile / aria-label (italiano, con
 * ripiego inglese), non per classi CSS: le classi di LinkedIn cambiano
 * spesso, i testi molto meno. Se un passaggio non trova un elemento, lo
 * script si ferma, lascia il dialog com'è e scrive il motivo nel pannello.
 *
 * Stato: agganci (⋯, dialog, campi) verificati sugli HTML salvati della
 * pagina (14/12/2026); il flusso completo non è ancora stato eseguito dal
 * vivo. Se un passaggio si ferma, guarda il messaggio nel pannello/toast.
 *
 * Cronologia:
 *  v2.1.4 — il menu ⋯ viene riaperto se il primo clic va a vuoto (pagina non
 *           ancora pronta) e non si usa più il ⋯ delle schede in elenco, che
 *           non contiene "Segnala offerta di lavoro".
 *           Funziona anche arrivando dalla home di LinkedIn (il passaggio a
 *           "Lavoro" non ricarica la pagina): @match su tutto il sito. Pulsante
 *           e "Config segnalazione" compaiono solo con un annuncio aperto.
 *  v2.1.3 — il pulsante non compare più nei popup né nelle pagine /jobs/ senza
 *           un annuncio aperto; stesse misure dei pulsanti di LinkedIn.
 *  v2.1.2 — niente più innerHTML: LinkedIn impone i Trusted Types e
 *           l'assegnazione bloccava lo script prima di inserire il pulsante.
 *           Un errore nel primo inserimento non ferma più l'avvio.
 *  v2.1.1 — ancore basate sul pulsante "Salva" (sempre presente) invece che
 *           su "Candidati": risolveva il caso degli annunci con "Candidatura
 *           semplice" (Easy Apply), dove il pulsante non compariva. Aggiunto
 *           anche il riconoscimento di "Candidatura semplice"/"Easy Apply" e
 *           il riposizionamento se il pulsante resta in una riga vecchia.
 *  v2.1.0 — supporto alla vista elenco (/jobs/search-results/): @match
 *           esteso a /jobs/* e isJobsPage() al posto del solo /jobs/view/;
 *           il pulsante compare nel pannello dell'annuncio selezionato,
 *           nella riga Candidati / Salva (nessun pulsante sulle card).
 *  v2.0.1 — pulsante spostato dalla testata (accanto al ⋯) alla riga dei
 *           pulsanti "Candidati" / "Salva", allineato con loro.
 *  v2.0.0 — prima versione provata dal vivo dall'utente: nessuna modifica
 *           funzionale rispetto alla 0.5.0 (solo il numero di versione per
 *           corrispondere alla release GitHub v2).
 *  v0.5.0 — waitFor riporta l'ultimo errore; chiusura automatica di un dialog
 *           già aperto e ripresa pulita; verifiche sui campi compilati invece
 *           di sleep ciechi; doppio click evitato sulla conferma; selettori
 *           bilingui; CSS ripulito e reso valido; metadati aggiornati
 *           (updateURL/downloadURL/license); toast accessibile; stile
 *           reiniettato se rimosso; commento pannello aggiornato.
 *  v0.4.0 — dal DOM reale: il ⋯ ha aria-label "Altre opzioni" (il titolo
 *           annuncio è un <p>, niente <h1>: ancore su pulsante "Candidati" e
 *           titolo da document.title); dialog cercato anche come <dialog>
 *           nativo; campi del modulo presi anche per aria-label (select
 *           native, checkbox di conferma).
 *  v0.3.0 — apertura/chiusura del pannello (e del toast) via display inline
 *           esplicito invece dell'attributo hidden: il CSS della pagina lo
 *           scavalcava e "Chiudi" non chiudeva.
 *  v0.2.0 — pannello di configurazione: stili inline su ogni elemento (il
 *           foglio CSS veniva ostacolato dalla pagina) e pulsante/pannello
 *           spostati in basso a SINISTRA (il dock "Messaggistica" copriva il
 *           pulsante in basso a destra).
 */

(function () {
  'use strict';

  // ----------------------------- configurazione -----------------------------
  const DEFAULT_MESSAGE =
    "Dal 7 giugno 2026 gli annunci di lavoro devono indicare la retribuzione iniziale o la fascia retributiva prevista, come stabilito dall'art. 5 del D.Lgs. 96/2026, che attua la Direttiva UE 2023/970 sulla trasparenza retributiva.";
  const STORE = { message: 'liSegnala.msg', email: 'liSegnala.email' };
  const BTN_ID = 'tm-li-segnala-btn';
  const WRAP_ID = 'tm-li-segnala-wrap';
  const FAB_ID = 'tm-li-segnala-fab';
  const PANEL_ID = 'tm-li-segnala-panel';
  const TOAST_ID = 'tm-li-segnala-toast';
  const STYLE_ID = 'tm-li-segnala-style';
  const STEP_TIMEOUT = 9000;
  const MENU_ITEMS = ['Segnala offerta di lavoro', 'Report this job', 'Segnala annuncio'];

  let running = false;
  let toastTimer = null;
  let styleEl = null;
  let gmStyleAttempted = false;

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
    let lastErr = null;
    for (;;) {
      try {
        const v = fn();
        if (v) return v;
        lastErr = null;
      } catch (e) {
        lastErr = e;
      }
      if (Date.now() - t0 > limit) {
        const detail = lastErr ? ' (ultimo errore: ' + (lastErr.message || lastErr) + ')' : '';
        throw new Error('timeout: non trovato — ' + desc + detail);
      }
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

  // Etichetta del pulsante costruita via DOM: con i Trusted Types attivi
  // (CSP di LinkedIn) assegnare una stringa a innerHTML lancia TypeError.
  function setBtnLabel(btn, text, withFlag) {
    const nodes = [];
    if (withFlag) {
      const flag = document.createElement('span');
      flag.setAttribute('aria-hidden', 'true');
      flag.textContent = '⚑';
      nodes.push(flag);
    }
    const label = document.createElement('span');
    label.textContent = text;
    nodes.push(label);
    btn.replaceChildren(...nodes);
  }

  // ------------------------------ stato / messaggi --------------------------
  const TOAST_STYLE =
    'display:none;position:fixed;left:50%;transform:translateX(-50%);bottom:20px;' +
    'z-index:2147483647;max-width:min(92vw,640px);padding:10px 16px;border-radius:10px;' +
    'color:#fff;font-family:inherit;font-size:14px;line-height:1.45;' +
    'box-shadow:0 6px 24px rgba(0,0,0,.4);text-align:center;' +
    'background:rgba(25,25,25,.94);';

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
      toast = h('div', TOAST_STYLE);
      toast.id = TOAST_ID;
      toast.setAttribute('role', 'status');
      toast.setAttribute('aria-live', 'polite');
      document.body.appendChild(toast);
    }
    toast.textContent = msg;
    toast.dataset.kind = kind || 'info';
    toast.style.background =
      kind === 'err' ? '#b00020' : kind === 'ok' ? '#1b5e20' : 'rgba(25,25,25,.94)';
    toast.hidden = false;
    toast.style.display = 'block';
    if (toastTimer) clearTimeout(toastTimer);
    toastTimer = setTimeout(() => {
      toast.hidden = true;
      toast.style.display = 'none';
    }, 7000);
  }

  // --------------------------------- CSS ------------------------------------
  // Solo regole che non si possono mettere inline (hover/disabled). Tutto il
  // resto (pannello, FAB, toast, campi) è in stile inline, così il CSS della
  // pagina non può scavalcare nulla.
  function ensureStyle() {
    if (styleEl && styleEl.isConnected) return;
    const css = `
      .tm-li-segnala-btn:hover:not(:disabled){background:#004182 !important;border-color:#004182 !important}
      .tm-li-segnala-btn:disabled{opacity:.6 !important;cursor:wait !important}
      #${FAB_ID}:hover{background:#eef4fb !important}
      #${PANEL_ID} button:hover{filter:brightness(.96)}
    `;
    // GM_addStyle inietta il CSS bypassando la CSP della pagina; ripiego <style>.
    if (typeof GM_addStyle === 'function') {
      try {
        const el = GM_addStyle(css);
        if (el && el.nodeType === 1 && el.isConnected) {
          styleEl = el;
          return;
        }
        if (!gmStyleAttempted) {
          gmStyleAttempted = true; // il CSS è stato iniettato ma non possiamo tenerne traccia
          return;
        }
      } catch (e) { /* ripiego sotto */ }
    }
    let el = document.getElementById(STYLE_ID);
    if (!el) {
      el = document.createElement('style');
      el.id = STYLE_ID;
      el.textContent = css;
      (document.head || document.documentElement).appendChild(el);
    }
    styleEl = el;
  }

  // --------------------------- pannello di config ---------------------------
  // NB: gli stili qui sono INLINE su ogni elemento, di proposito: il foglio
  // CSS iniettato non è affidabile sui campi di questa pagina.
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
    'font-family:inherit;font-size:13px;font-weight:600;cursor:pointer;pointer-events:auto;' +
    'box-shadow:0 2px 10px rgba(0,0,0,.25);';
  const NOTE_STYLE = 'font-size:12px;color:rgba(0,0,0,.65);margin-top:8px;';
  const LABEL_STYLE = 'display:block;font-weight:600;margin:12px 0 4px;font-size:13px;';
  const FIELD_STYLE =
    'display:block;width:100%;box-sizing:border-box;padding:8px;' +
    'border:1px solid rgba(0,0,0,.55);border-radius:6px;background:#fff;color:#191919;' +
    'font-family:inherit;font-size:14px;line-height:1.45;';
  const BTN_STYLE =
    'padding:7px 14px;border-radius:999px;cursor:pointer;font-family:inherit;' +
    'font-size:13px;font-weight:600;';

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
      'questo browser (se attivi la sincronizzazione di Tampermonkey possono ' +
      'sincronizzarsi tra i tuoi dispositivi): non sono scritti nel file dello script.');
    const status = h('div',
      'margin-top:12px;padding:8px 10px;border-radius:8px;background:#eef4fb;' +
      'font-size:13px;white-space:pre-wrap;', 'Pronto.');
    status.id = 'tm-li-seg-panel-status';
    status.dataset.kind = 'info';
    status.setAttribute('aria-live', 'polite');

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
  // Tutte le pagine /jobs/*: dettaglio (/jobs/view/<id>) e vista elenco
  // (/jobs/search-results/ o /jobs/search/) condividono lo stesso pannello.
  // Solo dove c'è un annuncio aperto. Restano fuori /jobs/ (home), avvisi,
  // preferenze, candidature salvate e il percorso di candidatura (…/apply/).
  const PAGINE = /^\/jobs\/(?:view\/(?!.*\/apply(?:\/|$))|(?:search|search-results|collections)(?:\/|$))/;
  // Finestre e popup: anche lì può esserci un "Salva" (es. "Salvare questa
  // candidatura?"), ma non è quello dell'annuncio.
  const POPUP = 'dialog, [role="dialog"], [role="alertdialog"], [aria-modal="true"], [popover], .artdeco-modal';
  const isJobsPage = () => PAGINE.test(window.location.pathname);
  const isJobViewPath = () => /^\/jobs\/view\//.test(window.location.pathname);

  // Pulsante di candidatura dell'annuncio: "Candidati" (sito esterno) oppure
  // "Candidatura semplice" / "Easy Apply".
  function findApplyEl() {
    const els = Array.from(document.querySelectorAll('a, button'));
    return els.find((el) => {
      if (!isVisible(el) || el.closest(POPUP)) return false;
      const text = norm(el.textContent);
      const label = norm(el.getAttribute('aria-label') || '');
      return (
        text === 'candidati' ||
        text === 'apply' ||
        text === 'candidatura semplice' ||
        text === 'easy apply' ||
        label.indexOf('candidati sul sito') === 0 ||
        label.indexOf('apply on company') === 0 ||
        label.indexOf('candidatura semplice per') === 0 ||
        label.indexOf('easy apply to this job') === 0 ||
        label === 'easy apply'
      );
    }) || null;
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

    // "Salva" è sempre nel pannello dell'annuncio (anche con Easy Apply):
    // è l'àncora più affidabile per arrivare al ⋯ di quel pannello.
    // Prima di tutto il nostro pulsante, che sta già nella riga giusta.
    const anchors = [document.getElementById(BTN_ID), findSaveButton(document), findApplyEl(), findJobTitleEl(), document.querySelector('h1')].filter(Boolean);
    for (const anchor of anchors) {
      let anc = anchor;
      for (let i = 0; i < 12 && anc; i++) {
        const hits = cands.filter((c) => anc.contains(c));
        // Più ⋯ insieme nella vista elenco: siamo saliti fino alle schede dei risultati.
        if (hits.length > 1 && !isJobViewPath()) break;
        const good = hits.find((c) => !c.closest('a')) || hits[0];
        if (good) return good;
        anc = anc.parentElement;
      }
    }
    // Nella vista elenco sarebbe il ⋯ di una scheda qualsiasi: meglio nessuno.
    if (!isJobViewPath()) return null;
    return cands.find((c) => !c.closest('a')) || cands[0];
  }

  // Pulsante "Salva" dell'annuncio (aria-label "Salva l'offerta di lavoro").
  function findSaveButton(scope) {
    const els = Array.from(scope.querySelectorAll('button, a'));
    return els.find((el) => {
      if (!isVisible(el)) return false;
      // Escludi i pulsanti della nostra UI (il pannello ha un "Salva").
      if (el.closest('#' + PANEL_ID) || el.id === FAB_ID || el.closest(POPUP)) return false;
      const text = norm(el.textContent);
      const label = norm(el.getAttribute('aria-label') || '');
      return (
        text === 'salva' ||
        text === 'save' ||
        text === 'salvato' ||
        text === 'saved' ||
        label.indexOf("salva l'offerta") === 0 ||
        label.indexOf('save this job') === 0 ||
        label.indexOf('save job') === 0
      );
    }) || null;
  }

  // Trova lo "slot" del pulsante e la riga che lo contiene: normalmente il
  // pulsante sta in un <div> wrapper, figlio di una riga flex che contiene
  // anche gli altri pulsanti (Candidati/Candidatura semplice + Salva).
  function slotOf(el) {
    const parent = el.parentElement;
    if (!parent) return null;
    const slot = parent.children.length === 1 ? parent : el;
    const row = slot === el ? parent : parent.parentElement;
    return row ? { row, slot } : null;
  }

  // Riga dei pulsanti dell'annuncio. Si parte da "Salva" (presente anche
  // negli annunci con "Candidatura semplice"/Easy Apply, dove "Candidati"
  // non esiste); se manca, si ripiega sul pulsante di candidatura.
  function findActionRow() {
    const save = findSaveButton(document);
    if (save) {
      const s = slotOf(save);
      if (s) return s;
    }
    const apply = findApplyEl();
    if (apply) {
      const a = slotOf(apply);
      if (a) return a;
    }
    return null;
  }

  function injectButton() {
    if (!isJobsPage()) {
      const old = document.getElementById(BTN_ID);
      if (old) old.remove();
      return false;
    }
    const existing = document.getElementById(BTN_ID);
    if (existing && existing.isConnected) {
      const current = findActionRow();
      // DOM del nuovo annuncio non ancora pronto: lascio stare quello che c'è.
      if (!current) return true;
      const wrapper = existing.parentElement;
      const inRightPlace =
        wrapper && wrapper.id === WRAP_ID &&
        wrapper.parentElement === current.row &&
        wrapper.previousElementSibling === current.slot;
      if (inRightPlace) return true;
      // Il pulsante è rimasto in una riga vecchia: lo tolgo e lo ricreo.
      if (wrapper && wrapper.id === WRAP_ID) wrapper.remove();
      else existing.remove();
    }

    const btn = document.createElement('button');
    btn.type = 'button';
    btn.id = BTN_ID;
    btn.className = 'tm-li-segnala-btn';
    btn.style.cssText =
      'display:inline-flex;align-items:center;gap:6px;flex-shrink:0;' +
      'box-sizing:border-box;margin:0;min-height:32px;padding:4px 12px;border-radius:24px;' +
      'border:0;background:#0a66c2;color:#fff;font-family:inherit;font-size:100%;' +
      'font-weight:600;line-height:1.25;cursor:pointer;' +
      'vertical-align:middle;white-space:nowrap;';
    setBtnLabel(btn, 'Segnala (auto)', true);
    btn.title =
      'Apre la segnalazione "Contenuto illegale", la compila e si ferma prima dell\'invio';
    btn.setAttribute('aria-label', 'Segnala offerta di lavoro (automatico, si ferma prima dell’invio)');
    btn.addEventListener('click', (e) => {
      e.preventDefault();
      e.stopPropagation();
      runReport();
    });

    // Posizione preferita: nella stessa riga di "Candidati" e "Salva",
    // dentro un <div> con la stessa classe del wrapper di "Salva" così
    // spaziature e allineamento restano quelli di LinkedIn.
    const action = findActionRow();
    if (action) {
      const wrap = document.createElement('div');
      wrap.id = WRAP_ID;
      wrap.className = action.slot.className;
      wrap.style.cssText = action.slot.style.cssText || '';
      wrap.appendChild(btn);
      action.slot.insertAdjacentElement('afterend', wrap);
      return true;
    }

    // Ripiego (solo la pagina di dettaglio): se la riga Candidati/Salva
    // non c'è, resta accanto al ⋯. Nella vista elenco niente pulsanti
    // accanto ai ⋯ delle card della lista.
    if (!isJobViewPath()) return false;
    const more = findMoreButton();
    if (!more) return false;
    btn.style.marginLeft = '8px';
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
      const dlg = h.closest('dialog') || h.closest('[role="dialog"]') || h.closest('[aria-modal="true"]');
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

  function closeReportDialog() {
    const dlg = findReportDialog();
    if (!dlg) return false;
    const btn =
      dlg.querySelector('button[data-dialog-dismiss]') ||
      Array.from(dlg.querySelectorAll('button')).find((b) =>
        /^(chiudi|close|dismiss)$/.test(norm(b.getAttribute('aria-label') || ''))
      );
    if (btn && isVisible(btn)) {
      clickEl(btn);
      return true;
    }
    if (dlg.tagName === 'DIALOG' && typeof dlg.close === 'function') {
      try { dlg.close(); return true; } catch (e) { /* sotto */ }
    }
    throw new Error(
      'non riesco a chiudere il dialog già aperto: chiudilo a mano (X o Esc) e riprova'
    );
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
      findControlByLabel(dialog, hints, '[role="combobox"]');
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
      if (control.value !== opt.value) {
        throw new Error(
          'la tendina "' + nome + '" non ha mantenuto il valore "' + optionTexts[0] +
          '" (valore attuale: ' + JSON.stringify(control.value) + ')'
        );
      }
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

  async function fillField(el, value, desc) {
    try { el.scrollIntoView({ block: 'center', inline: 'nearest' }); } catch (e) {}
    try { el.focus({ preventScroll: true }); } catch (e) {}
    setNativeValue(el, value);
    await sleep(250);
    if (el.value !== value) {
      throw new Error(
        'il campo "' + desc + '" non ha mantenuto il valore impostato ' +
        '(valore attuale: ' + JSON.stringify(el.value) + ')'
      );
    }
  }

  // Testo "umano" associato a una casella: aria-label, label for/id, label
  // contenente, o contenitore immediato (solo se corto).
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
    let target = dialog.querySelector(
      'input[type="checkbox"][aria-label*="accurata e completa" i], ' +
      'input[type="checkbox"][aria-label*="accurate and complete" i]'
    );
    if (!target) {
      const boxes = Array.from(dialog.querySelectorAll('input[type="checkbox"], [role="checkbox"]'));
      target = boxes.find((b) => {
        const t = associatedText(dialog, b);
        return /accurata e completa|accurate and complete/.test(t) &&
          !/segnalatore attendibile|trusted flagger/.test(t);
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
    try { target.scrollIntoView({ block: 'center', inline: 'nearest' }); } catch (e) {}
    await sleep(150);
    let clickable = target;
    if (target.id) {
      const lab = Array.from(dialog.querySelectorAll('label')).find((l) => l.htmlFor === target.id);
      if (lab) clickable = lab;
    } else if (target.closest('label')) {
      clickable = target.closest('label');
    }
    clickEl(clickable);
    try {
      await waitFor(() => isChecked(target), 'casella di conferma spuntata', 1500);
      return;
    } catch (e) { /* secondo tentativo: click diretto sull'input */ }
    clickEl(target);
    await waitFor(() => isChecked(target), 'casella di conferma spuntata (secondo tentativo)', 1500);
  }

  // Apre il menu ⋯ e restituisce la voce "Segnala offerta di lavoro". Appena
  // aperta la pagina i pulsanti si vedono ma non rispondono ancora: se il menu
  // non compare, riprova.
  async function apriVoceSegnala() {
    const TENTATIVI = 5;
    const menuAperti = () =>
      Array.from(document.querySelectorAll('[role="menu"]')).filter(isVisible);
    let visto = '';
    for (let n = 1; n <= TENTATIVI; n++) {
      const more = await waitFor(() => findMoreButton(), 'pulsante ⋯ (menu azioni)');
      if (more.getAttribute('aria-expanded') === 'true') {
        clickEl(more); // aperto ma senza la voce: lo chiudo e lo riapro
        await sleep(300);
      }
      clickEl(more);
      try {
        return await waitFor(() => findByExactText(document, MENU_ITEMS), 'voce', 2000);
      } catch (e) { /* riprovo */ }
      visto = menuAperti().map((m) => norm(m.innerText)).join(' | ').slice(0, 120);
      if (n < TENTATIVI) {
        setStatus('1/6 — Il menu ⋯ non ha risposto, riprovo (' + (n + 1) + '/' + TENTATIVI + ')…');
        await sleep(400);
      }
    }
    throw new Error(
      'non trovo "Segnala offerta di lavoro" nel menu ⋯ ' +
      (visto ? '(nel menu ho letto: ' + visto + ')' : '(il menu non si è aperto)')
    );
  }

  // ------------------------------ flusso completo ---------------------------
  async function runReport() {
    if (running) return;
    buildPanel();
    running = true;
    const btn = document.getElementById(BTN_ID);
    if (btn) {
      btn.disabled = true;
      setBtnLabel(btn, 'Segnalazione in corso…', false);
    }
    const warnings = [];
    try {
      const cfg = getCfg();

      // Se un tentativo precedente ha lasciato il dialog aperto, lo chiudo e riparto.
      if (findReportDialog()) {
        setStatus('Trovato un dialog già aperto: lo chiudo e riparto…');
        closeReportDialog();
        await waitFor(() => !findReportDialog(), 'chiusura del dialog già aperto', 4000);
        await sleep(300);
      }

      let item = findByExactText(document, MENU_ITEMS);
      if (!item) {
        setStatus('1/6 — Apro il menu ⋯ dell\'annuncio…');
        item = await apriVoceSegnala();
        setStatus('2/6 — Seleziono "Segnala offerta di lavoro"…');
      } else {
        setStatus('2/6 — Seleziono "Segnala offerta di lavoro"…');
      }
      clickEl(item);

      setStatus('3/6 — Scelgo "Contenuto illegale"…');
      let dialog = await waitFor(() => findReportDialog(), 'dialog di segnalazione');
      const pill = await waitFor(
        () => findByExactText(
          findReportDialog() || dialog,
          ['Contenuto illegale', 'Illegal content'],
          'button, a, [role="button"], [role="radio"], label'
        ),
        'scelta "Contenuto illegale"'
      );
      clickEl(pill);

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

      await pickDropdown(
        dialog,
        ["Dov'è illegale", 'Dove è illegale', 'Seleziona un paese', 'Where is it illegal'],
        0,
        ['Italia', 'Italy'],
        'Paese',
        'select[aria-label*="illegale" i], select[aria-label*="illegal" i]'
      );
      await pickDropdown(
        dialog,
        ['Seleziona la categoria di contenuti illegali', 'Categoria', 'Select the category', 'Category'],
        1,
        ['Altro', 'Other'],
        'categoria',
        'select[aria-label*="categoria" i], select[aria-label*="category" i]'
      );

      const ta =
        dialog.querySelector('textarea[aria-label*="altri dettagli" i], textarea[aria-label*="other details" i]') ||
        findControlByLabel(dialog, ['Ci sono altri dettagli'], 'textarea') ||
        dialog.querySelector('textarea');
      if (!ta) throw new Error('area di testo dei dettagli non trovata');
      await fillField(ta, cfg.message, 'dettagli');

      const emailInput =
        dialog.querySelector('input[aria-label*="Indirizzo email" i], input[aria-label*="email address" i], input[type="email"]') ||
        findControlByLabel(dialog, ['Indirizzo email'], 'input:not([type="checkbox"]):not([type="radio"])') ||
        Array.from(dialog.querySelectorAll('input')).find((i) =>
          /@/.test(i.getAttribute('placeholder') || '')
        ) ||
        null;
      if (emailInput && cfg.email) {
        await fillField(emailInput, cfg.email, 'email');
      } else if (emailInput) {
        warnings.push('email vuota nel pannello: il campo email resta vuoto (compilalo a mano se vuoi la notifica di esito)');
      } else {
        warnings.push('campo email non trovato nel modulo');
      }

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
        '\nIl dialog è lasciato com\'è: correggi a mano oppure riprova (al nuovo avvio lo script lo chiude e riparte).',
        'err'
      );
    } finally {
      running = false;
      const b = document.getElementById(BTN_ID);
      if (b) {
        b.disabled = false;
        setBtnLabel(b, 'Segnala (auto)', true);
      }
    }
  }

  // --------------------------------- avvio ----------------------------------
  // Lo script è attivo su tutto LinkedIn, ma fuori dagli annunci non mostra nulla.
  function aggiornaPagina() {
    if (isJobsPage()) {
      ensureStyle();
      buildPanel(); // ricrea anche il FAB se LinkedIn lo ha rimosso
    } else {
      const fab = document.getElementById(FAB_ID);
      if (fab) fab.remove();
    }
    injectButton(); // fuori dagli annunci toglie il pulsante
  }

  function init() {
    try { aggiornaPagina(); } catch (e) { console.error('[SegnalaLinkedIn] inserimento pulsante:', e); }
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
        aggiornaPagina();
      }, 250);
    };
    new MutationObserver(recheck).observe(document.body, { childList: true, subtree: true });
    setInterval(() => {
      // Rete di sicurezza (non è il meccanismo principale: quello è il
      // MutationObserver): ricontrolla anche se il pulsante esiste, così
      // viene riposizionato se è rimasto in una riga vecchia.
      aggiornaPagina();
    }, 3000);
    console.info('[SegnalaLinkedIn] attivo su ' + window.location.pathname);
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init, { once: true });
  } else {
    init();
  }
})();
