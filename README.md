# Fai impazzire HR 😈

> Segnala in automatico gli annunci LinkedIn senza trasparenza salariale — e fai impazzire gli HR che li pubblicano.
>
> Automatically report LinkedIn job postings that hide pay ranges — and drive HR crazy.

Uno script per [Tampermonkey](https://www.tampermonkey.net/) che, con un clic, apre il modulo
"Segnala offerta di lavoro" di LinkedIn, sceglie **Contenuto illegale** e compila tutto il modulo.
Si ferma **prima** dell'invio: controlli tu i campi e clicchi "Invia segnalazione".

A [Tampermonkey](https://www.tampermonkey.net/) userscript that, with one click, opens LinkedIn's
"Report this job" dialog, picks **Illegal content** and fills in the whole form. It stops
**before** submitting: you review the fields and click "Submit report" yourself.

Lo script è [linkedin-segnala-offerta-lavoro.user.js](linkedin-segnala-offerta-lavoro.user.js).

---

## 🇮🇹 Italiano

### Cos'è

Dal 7 giugno 2026 gli annunci di lavoro devono indicare la retribuzione iniziale o la fascia
retributiva prevista (art. 5 del D.Lgs. 96/2026, che attua la Direttiva UE 2023/970 sulla
trasparenza retributiva). Questo script segnala gli annunci che non lo fanno:

1. aggiunge il pulsante blu **⚑ Segnala (auto)** nella riga dei pulsanti **Candidati** / **Salva** dell'annuncio;
2. al clic apre il menu ⋯, seleziona "Segnala offerta di lavoro", **Contenuto illegale**, **Avanti**;
3. compila il modulo: Paese = **Italia**, categoria = **Altro**, dettagli = il messaggio configurato,
   email = quella configurata, e spunta **solo** la casella finale di conferma
   ("…la mia segnalazione è accurata e completa");
4. si ferma: tocchi a te controllare e cliccare **Invia segnalazione**.

Per impostazione predefinita il messaggio dei dettagli è:

> Dal 7 giugno 2026 gli annunci di lavoro devono indicare la retribuzione iniziale o la fascia
> retributiva prevista, come stabilito dall'art. 5 del D.Lgs. 96/2026, che attua la Direttiva
> UE 2023/970 sulla trasparenza retributiva.

### Requisiti

- Un browser con l'estensione **Tampermonkey** installata (è il gestore di userscript che esegue lo script):
  - **Chrome** (e Chromium): [Tampermonkey su Chrome Web Store](https://chromewebstore.google.com/detail/tampermonkey/dhdgffkkebhmkfjojejmpbldmpobfkfo)
  - **Firefox**: [Tampermonkey su Firefox Add-ons](https://addons.mozilla.org/en-US/firefox/addon/tampermonkey/)
- Un account LinkedIn con cui aprire gli annunci (pagine `/jobs/…`: dettaglio `/jobs/view/…` oppure vista elenco `/jobs/search-results/…`).

### Installazione

1. Installa Tampermonkey dal link qui sopra; nella barra del browser compare la sua icona.
2. Installa lo script. Il modo più rapido è il link diretto:
   **[installa da GitHub](https://raw.githubusercontent.com/raizer88/fai-impazzire-hr/main/linkedin-segnala-offerta-lavoro.user.js)**
   (con Tampermonkey attivo si apre la finestra di installazione; da lì Tampermonkey
   controlla anche gli aggiornamenti).
   In alternativa:
   - **Da file**: apri la Dashboard di Tampermonkey → sezione Utilities/Utilità → *Import from file*,
     e seleziona `linkedin-segnala-offerta-lavoro.user.js` (verifica che accetti un `.user.js` sciolto;
     in caso contrario usa il link diretto o incolla il codice);
   - **Incollando il codice**: apri il file dello script, copia tutto il contenuto, poi nella
     Dashboard crea un nuovo script ("+" / *Add a new script*), incolla e salva con Ctrl+S.
3. Se su Chrome lo script non parte mai, apri la pagina dell'estensione Tampermonkey tra le
   estensioni di Chrome e attiva **"Consenti script utente"** (*Allow user scripts*).

### Configurazione (una sola volta)

Apri un annuncio LinkedIn e clicca **⚙ Config segnalazione** in basso a sinistra:

- **Messaggio**: il testo messo nel campo "Ci sono altri dettagli…". Puoi modificarlo e salvarlo.
- **Email**: la tua email per ricevere la notifica sull'esito (può restare vuota).

Messaggio ed email sono salvati nello storage di Tampermonkey di questo browser: **non sono mai
scritti nel file dello script né nel repo**. Se hai attivato la sincronizzazione di Tampermonkey
(Google Drive, OneDrive, ecc.) i valori possono sincronizzarsi tra i tuoi dispositivi. Premi
**Salva** per memorizzarli.

### Uso

1. Apri un annuncio: la pagina di dettaglio (`/jobs/view/…`) oppure la vista elenco (`/jobs/search-results/…`) con un annuncio selezionato.
2. Clicca il pulsante blu **⚑ Segnala (auto)** nella riga di **Candidati** e **Salva**.
3. Aspetta i passaggi 1/6…6/6 (li vedi nel toast in basso e nel pannello): il modulo si apre già compilato.
4. Ricontrolla i campi e clicca tu **Invia segnalazione**. Fine — HR impazzito. 😈

### Note e limitazioni

- Funziona sulle **pagine annuncio** con il pannello di dettaglio: sia dettaglio (`/jobs/view/…`) sia
  vista elenco (`/jobs/search-results/…`), compresi gli annunci con **Candidatura semplice** (Easy Apply).
  Nella vista elenco il pulsante compare solo nel pannello dell'annuncio selezionato, nella riga
  **Candidati / Candidatura semplice · Salva**, non sulle card della lista.
- Lo script **non invia mai** la segnalazione da solo e **non** spunta la casella "segnalatore
  attendibile DSA": quella resta come la lasci tu. Spunta solo la conferma finale di accuratezza.
- LinkedIn cambia spesso il suo HTML: lo script cerca gli elementi per testo visibile e
  `aria-label`, non per classi CSS. Se un passaggio non trova qualcosa, si ferma lasciando il
  dialog aperto e scrive il motivo nel pannello/toast: correggi a mano oppure riprova più tardi
  (al clic successivo lo script chiude il dialog rimasto aperto e riparte da capo).
- Uso personale: la segnalazione parte solo con il tuo clic, quando hai verificato che sia
  accurata e completa. Non è affiliato a LinkedIn né a Tampermonkey; usalo a tua responsabilità.

---

## 🇬🇧 English

### What it is

From 7 June 2026, job postings must state the starting salary or the expected pay range
(Art. 5 of Legislative Decree 96/2026, implementing EU Directive 2023/970 on pay transparency).
This script reports postings that don't:

1. it adds a blue **⚑ Segnala (auto)** button in the **Apply** / **Save** button row of the job posting;
2. on click it opens the ⋯ menu, selects "Report this job", **Illegal content**, then **Continue**;
3. it fills the form: Country = **Italy**, category = **Other**, details = the configured message,
   email = your configured email, and ticks **only** the final confirmation box
   ("…my report is accurate and complete");
4. it stops: you review everything and click **Submit report** yourself.

By default the details message is (in Italian, as the form is meant for Italian reports):

> Dal 7 giugno 2026 gli annunci di lavoro devono indicare la retribuzione iniziale o la fascia
> retributiva prevista, come stabilito dall'art. 5 del D.Lgs. 96/2026, che attua la Direttiva
> UE 2023/970 sulla trasparenza retributiva.

### Requirements

- A browser with the **Tampermonkey** extension installed (the userscript manager that runs the script):
  - **Chrome** (and Chromium): [Tampermonkey on the Chrome Web Store](https://chromewebstore.google.com/detail/tampermonkey/dhdgffkkebhmkfjojejmpbldmpobfkfo)
  - **Firefox**: [Tampermonkey on Firefox Add-ons](https://addons.mozilla.org/en-US/firefox/addon/tampermonkey/)
- A LinkedIn account to open job postings (`/jobs/…` pages: detail `/jobs/view/…` or list view `/jobs/search-results/…`).

### Installation

1. Install Tampermonkey from the links above; its icon appears in the browser toolbar.
2. Install the script. The quickest way is the direct link:
   **[install from GitHub](https://raw.githubusercontent.com/raizer88/fai-impazzire-hr/main/linkedin-segnala-offerta-lavoro.user.js)**
   (with Tampermonkey active, its install window opens; Tampermonkey also checks for updates from there).
   Alternatively:
   - **From file**: open the Tampermonkey Dashboard → Utilities section → *Import from file*,
     and pick `linkedin-segnala-offerta-lavoro.user.js` (check that it accepts a plain `.user.js`;
     otherwise use the direct link or paste the code);
   - **By pasting the code**: open the script file, copy everything, then in the Dashboard create
     a new script ("+" / *Add a new script*), paste and save with Ctrl+S.
3. If the script never runs on Chrome, open the Tampermonkey extension page in Chrome's extensions
   list and enable **"Allow user scripts"**.

### Configuration (once)

Open any LinkedIn job posting and click **⚙ Config segnalazione** at the bottom left:

- **Message**: the text placed in the "any other details" field. You can edit it and save.
- **Email**: your email to receive the outcome notification (may stay empty).

Message and email are stored in Tampermonkey's storage for this browser: they are **never written
into the script file or this repo**. If you enabled Tampermonkey sync (Google Drive, OneDrive,
etc.) the values may sync across your devices. Click **Save** to store them.

### Usage

1. Open a job: either the detail page (`/jobs/view/…`) or the list view (`/jobs/search-results/…`) with a job selected.
2. Click the blue **⚑ Segnala (auto)** button in the **Apply** and **Save** button row.
3. Wait for steps 1/6…6/6 (shown in the toast at the bottom and in the panel): the form opens pre-filled.
4. Review the fields and click **Submit report** yourself. Done — HR going crazy. 😈

### Notes and limitations

- Works on **job pages** with the detail panel: both the detail page (`/jobs/view/…`) and the list view
  (`/jobs/search-results/…`), including **Easy Apply** jobs. In the list view the button appears only
  in the selected job's panel, in the **Apply / Easy Apply · Save** row, not on the job cards.
- The script **never submits** the report on its own and **never** ticks the "trusted flagger (DSA)"
  box: that one stays as you leave it. It ticks only the final accuracy confirmation.
- LinkedIn changes its HTML often: the script looks elements up by visible text and `aria-label`,
  not by CSS classes. If a step can't find something, it stops leaving the dialog open and writes
  the reason in the panel/toast: fix it by hand or try again later (on the next click the script
  closes the leftover dialog and starts over).
- Personal use: a report is only sent with your click, after you've checked it is accurate and
  complete. Not affiliated with LinkedIn or Tampermonkey; use at your own responsibility.

---

MIT License — vedi [LICENSE](LICENSE) / see [LICENSE](LICENSE).
