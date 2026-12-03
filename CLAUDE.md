# Casa Pixel

Piccolo gioco gestionale/RPG in pixel art per telefono (PWA in orizzontale).

Il contesto privato (design completo, persone, regole sui testi) sta in `reference/`, che è un clone del repo privato dei contenuti ed è escluso da git:

@reference/PRIVATE_CONTEXT.md

Se quel file non c'è, chiedi all'utente di clonare il repo privato in `reference/` prima di lavorare su contenuti o design.

## Comandi

- `npm run dev`: server di sviluppo, raggiungibile in Wi-Fi dal telefono (`--host`).
- `npm test`: Vitest sulla logica pura.
- `check.bat`: typecheck + test + build. Lancialo prima di dichiarare finito un lavoro.
- Da browser si gioca come un emulatore Game Boy: frecce = croce, **Z = A**, **X = B**, **Invio = Start** (telefono). Non aggiungere altre scorciatoie.
- **Per provare il gioco usa il pilota**: `node tools/drive.mjs "<parametri>" "<comandi>"` (con `npm run dev` attivo). Avvio, parola segreta e slot li fa da solo, sempre con `?veloce` (animazioni e attese ridotte); i controlli si fanno sul **registro degli eventi** (`expect <tipo> [testo]`, `until <tipo>`, `no <tipo>`) invece che a occhio sugli screenshot (`shot <nome>` resta per la grafica, in `tools/_shots/`). Esce con 1 se un controllo fallisce o se c'è un errore JavaScript. Elenco dei comandi in testa al file; `wait <ms>` aspetta tempo vero (i timer di Phaser non sono accelerati da `?veloce`), `js <file>` esegue uno script nella pagina (stato preparato a mano: `window.__casa.store.set(...)`, contenuto finto con `window.__casa.addContent(...)`), gli script usa e getta si chiamano `tools/_*.js` e si cancellano dopo. Si usa anche come modulo (`boot()`), vedi `tools/check-dialog-queue.mjs`. Una data finta: `?data=2026-12-05` (solo sviluppo).
- Registro degli eventi (`core/eventLog.ts`, `game/log.ts`): ultimi 300 eventi in `localStorage` (`casa:registro`): stanze, interazioni, dialoghi, app, pacchi, ricompense, ingresso, errori JS. Solo tipi e id, **mai i testi personali**. Lei lo copia da Impostazioni › Opzioni avanzate › "Copia registro"; in sviluppo `window.__casa.log()`, `window.__casa.idle()` e `window.__casa.quests()` (le missioni che vede ora: id, momento, fatta). Per un evento nuovo: `logEvent('tipo', 'dettaglio')`.
- `node tools/play.mjs <url> <outDir> "<script>"`: pilota il gioco in Edge headless e fa screenshot (token: U D L R A B P, w<ms>, s<nome>).
- `node tools/check-rotate.mjs <url>`: regressione dell'avviso "Gira il telefono".
- `node tools/check-layout.mjs [url]`: lo strato HTML (`#hud`: pannelli, dialoghi, telefono, nomi degli ingredienti) deve stare esattamente sul canvas, con profili di telefoni veri (touch, modalità mobile) e la finestra del pilota; `NO_VELOCE=1` lo prova senza `?veloce`, come sul suo telefono. Per vedere il gioco "da telefono" a mano: Edge, F12, Ctrl+Shift+M, scegli un telefono in orizzontale e ricarica.
- `node tools/check-tree.mjs [url]`: regressione dell'albero da addobbare sul telefono: A e B restano sopra la sua schermata e B la chiude.
- `node tools/check-dialog-queue.mjs [url]`: regressione del blocco "primo trofeo mentre la poltrona parla" (due dialoghi insieme: ora si mettono in coda).
- `/lab.html` (solo dev): laboratorio sprite, avatar ingrandito con tutte le pose e la camminata animata.
- Parametri del gioco per le prove: `?trofei` (solo sviluppo: vince tutti i trofei e 30 giorni di fila, fa comparire il portale; i premi della serie si ritirano dal Calendario), `?serie=N` (solo sviluppo: N giornate complete di fila fino a ieri, premi della serie tutti da ritirare di nuovo), `?assente=N` (solo sviluppo: non gioca da N giorni, 1-3 = livelli di trascuratezza: piante, polvere, ragnatele, lei lenta, frigo che va a male; con `?sblocca` il frigo è pieno), `?ospite=lui|cugina|amica` (solo sviluppo: quell'ospite suona appena entri, a qualunque ora; con `&dentro` è già in casa, con `&salta` lei non apre e arriva il messaggio in chat; `?via` manda via l'ospite di oggi, col saluto in chat), `?cuori=N` (solo sviluppo: 0-3, anche 2.5, i cuori di tutti e tre; nel pilota le visite si comandano con `window.__casa.ring()` e `window.__casa.meet()`, senza aspettarli), `?albero` (solo sviluppo: l'albero da addobbare nello zaino, se non c'è già, e tutte le decorazioni nella sua scatola, lucine e palline con le foto comprese), `?giornata` (solo sviluppo: oggi 10 quiz e una scheda: timbro e casella dell'Avvento pronta), `?lago` (solo sviluppo: tutte le ricette normali aperte e niente tutorial, nient'altro: il portale del lago compare in giardino; con `&stanza=lago` parti al lago), `?pesce=comune|noncomune|raro|leggendario` (il pesce che abbocca), `?specie=<id>` (quella specie, con la sua rarità: id in `src/content/fish.ts`), `?pescati=<id o nome>,…|tutti` (quei pesci già nel Bestiario, senza pescarli), `?preso` (il pesce si prende anche sbagliando le risposte), `?quasi=<libro>|all` (quel libro, o tutti quelli del lago, completo tranne l'ultimo pezzo: con `?pesce=leggendario&preso` si completa un libro e arriva il premio), `?lanci=N` (restano N lanci oggi; 0 = finiti), `?natale` (il libro di Natale subito, senza il 24), `?ora=HH` (ora reale finta: messaggi e quiz in chat; la luce della casa segue invece la fase del giorno di gioco, core/calendar.ts), `?stanza=camera|corridoio|bagno|salone|cucina|grotta|alaOro|lago` (parti da lì), `?monetine=N` e `?sblocca` (solo in sviluppo; `?sblocca` apre tutte le app e le ricette, riempie il frigo, salta il tutorial e porta a 500 monetine; resta nel salvataggio di sviluppo alla prima azione).
- `node tools/check-schede.mjs [url] [N]` (con `NO_PAST=1`: partita senza schede, il primo trofeo arriva a metà): N schede di fila sulla poltrona con A veri e errori diversi, in una partita realistica senza `?sblocca`; rosso se una scheda non entra nel salvataggio o se il gioco resta occupato. Gira anche su versioni vecchie (confronto prima/dopo un fix).
- `node tools/check-monkey.mjs [secondi per scenario] [seme]`: tasti a caso in 5 situazioni (casa, albero e ospite, giornata del 5 dicembre, casa trascurata, ospite al cancello); rosso se qualcosa tiene occupato il gioco senza niente a schermo per 6 secondi o se c'è un errore JavaScript. Col seme stampato si ripetono gli stessi tasti. In pagina `window.__casa.why()` dice cosa tiene occupato il gioco.
- `node tools/check-day.mjs`: una giornata tipo con interazioni vere (scheda sulla poltrona, campanello e ospite, a letto, giorno dopo), controllata sul salvataggio.
- `node tools/check-lago.mjs`: il lago delle ricette (portale in giardino quando tutte le ricette normali sono aperte, andata e ritorno, la spiegazione la prima volta, un lancio col "!" preso in tempo e i quiz del pesce, uno troppo presto), controllato sul salvataggio. In pagina `window.__casa.cook('<id ricetta>')` apre la cucina su una ricetta qualsiasi, anche dei libri.
- Prima di pubblicare: `check.bat`, poi `check-dialog-queue`, `check-tree`, `check-schede` (anche con `NO_PAST=1`), `check-visits`, `check-day`, `check-lago`, `check-monkey`, e `check-offline` sulla build.
- `node tools/check-visits.mjs`: 20 giorni di gioco veri (senza parametri di prova): ogni pomeriggio il controllo delle visite, lei apre a giorni alterni, di notte cambia giorno. Stampa la tabella (chi viene, se apre, il messaggio in chat) e fallisce se due giorni di fila restano vuoti, se qualcuno viene due volte di seguito o se una visita non finisce col suo messaggio.
- **Specchio della sua partita** (solo sviluppo): lo **slot 3** è in sola lettura e a ogni avvio riparte dalla sua ultima copia online (il server di sviluppo la legge col `gh` del PC dal repo dei salvataggi, `tools/mirror-plugin.mjs`, e ne tiene una copia in `reference/saves/lei-ultima.json`). Niente di quello che fai lì va online. `node tools/check-mirror.mjs` lo verifica.
- `node tools/check-offline.mjs [url]`: con `npx vite preview` attivo, verifica che la build riparta senza rete.
- `node tools/import-quiz.mjs`: scarica la banca dati dei quiz patente (listato ministeriale, dati pubblici) in `public/quiz/` (JSON ridotto + immagini). Si rilancia solo se esce un listato nuovo.
- `npm run nuovi`: importa le immagini messe in `reference/nuovi/poster/` (poster del Negozio; `nome__60.jpg` = prezzo, `regalo-nome.jpg` = gia' suo e appeso) e `reference/nuovi/galleria/` (`nome__14.jpg` = livello) e le palline con le foto dell'albero di Natale da `reference/nuovi/palline/` (elencate in `palline.md`: `file | da chi | storia facoltativa`, nell'ordine in cui escono; una storia aggiunta dopo viene ripresa), le aggiunge al bundle, crea `reference/nuovi/anteprima.png` e sigilla. Le gia' importate vengono saltate.
- `npm run seal`: cifra `reference/content/bundle.json` (messaggi, battute, ritratti, galleria) in `public/content.enc` con la parola segreta di `reference/.passphrase`. Va rilanciato dopo ogni modifica ai contenuti.
- `python tools/sounds.py "<cartella scaricati>" src/assets/sounds`: taglia, normalizza e rinomina i suoni (tabella dei tagli nello script). One-shot in mp3, loop in wav (l'mp3 ha silenzi che rompono il loop). In gioco: `src/audio/samples.ts`, con i suoni sintetizzati come riserva finché non sono caricati.
- `python tools/slice_glow.py <foglio> <colonne> <righe> <cartella> nome:WxH ...`: taglia i fogli a griglia con lo sfondo scuro e l'alone (o piatto); i nomi possono avere la cartella (`dishes/naan`), anteprima in `tools/_shots/slice-<foglio>.png`. Usato per i fogli del lago (`reference/nuovi/lago/`). Le specie del lago vanno in `src/assets/sprites/fish/<id>.png` (fogli in `reference/nuovi/pesci/`); finché una non ha il disegno usa quello della sua rarità, e nel Bestiario chi non è ancora pescato è una sagoma scura.
- `python tools/cut_rod.py [foglio] [uscita]`: taglia le 4 pose di lei con la canna (da dietro, `reference/nuovi/pesca/lei-canna.png`) alla misura esatta della camminata, piedi sulla stessa linea, in `src/assets/player-rod.png` (anteprima in `tools/_shots/cut-rod.png`). La pesca si gioca nella stanza del lago (`scenes/fishingStage.ts` mostra, `game/fishingCast.ts` decide tempi ed esiti); durante un lancio `<body data-pesca>` dice la fase (il pilota ci aspetta il "!"). Contratto di game feel: `docs/feel/pesca.json`.
- `python tools/slice_alpha.py <foglio> <colonne> <righe> <blocco> gruppo/nome ...`: taglia i fogli a griglia con lo sfondo **trasparente**; `<blocco>` = quanti pixel del foglio fanno un pixel di gioco (lo spessore del contorno scuro, es. 7.5), `-` salta una cella. Usato per i pesci del Bestiario (`reference/nuovi/pesci/`).
- `tools/extract_sheet.py`, `tools/degrid.py`, `tools/outfit_recolor.py`, `tools/pixel_photo.py`: conversione fogli AI, ritratti, ricolorazione vestiti, foto della galleria. `tools/check_neck.py` gira in `check.bat`.

## Convenzioni

- Codice e nomi in inglese, testi del gioco in italiano.
- La logica di gioco (economia, tempo, sblocchi, salvataggio) vive in `src/core/` ed è pura: niente Phaser, niente DOM, testata con Vitest in TDD. Le scene Phaser la chiamano soltanto.
- I contenuti sono dati, separati dalla logica: si devono poter modificare senza toccare il codice.
- Pixel art: palette a rampe per materiale (`src/art/ramps.ts`), tile 16x16, stile Stardew (4-6 toni, contorni marrone scuro, ombre a terra), nessun antialiasing. Lo sprite del personaggio viene dal foglio convertito (`src/assets/player.png`, 16x23).

## Design workflow

Visione d'insieme: `docs/ART_BIBLE.md` (regole visive, pubblico) e `reference/docs/DESIGN_PILLARS.md` (pilastri, privato). Skill di progetto in `.claude/skills/`.
- Prima di qualsiasi feature visibile al giocatore: rileggi Art Bible e pilastri e dichiara in una riga come la feature li rispetta.
- Feature con input o impatti (interazioni, ricompense, pesca, cucina, UI interattiva): skill `game-feel`.
- Menu, HUD, schermate del telefono: skill `game-ui-ux`.
- Fine di ogni milestone: skill `visual-polish-pass`, e presenta il Design Report prima di implementare.
- Modifiche a numeri, economia, progressione, probabilità, premi: skill `balance-check`.
- Art Bible da scrivere o aggiornare: skill `art-bible`.
- Se una richiesta va contro l'Art Bible o i pilastri, dillo invece di eseguirla in silenzio.

## Salvataggi: non si perde niente

Lei gioca davvero: ogni aggiornamento deve aprire i salvataggi delle versioni precedenti.
- **I nomi sono per sempre.** Tutto quello che finisce nel salvataggio è un id: `id` dei mobili in `world/rooms.ts`, sprite dei mobili (`gen:<nome>` e chiavi di `art/furniture.ts`), id delle ricette, degli ingredienti, del catalogo, dei poster, delle tinte, delle app/sblocchi, delle stanze, dei messaggi e dei quiz in chat. Non si rinominano e non si tolgono: un mobile di partenza da togliere si segna `retired: true` in `rooms.ts` (sparisce dalle case nuove, chi ce l'ha lo tiene col suo aspetto), e se va tolto anche dalle case esistenti si sposta nello zaino con un passo di versione (vedi il passo 3 -> 4). Per cambiare un disegno si cambia il file, non il nome; un pezzo nuovo in una stanza esistente si aggiunge con `addedLater: true`.
- **Aggiungere è gratis**: un campo nuovo in `GameState` va solo nel suo default in `newState()`; `migrate` (core/saves.ts) lo riempie anche dentro gli oggetti annidati.
- **Cambiare il significato di un dato** (spostare, dividere, rinominare un campo) richiede di alzare `SAVE_VERSION` e aggiungere il passo in `STEPS`, con il suo test.
- Rete di sicurezza, non permesso: un mobile il cui disegno non esiste più viene messo da parte (`home.asleep`), non disegnato, e torna nello zaino se il disegno ricompare.
- `src/core/fixtures.test.ts` apre i salvataggi veri in `reference/saves/*.json` (privati): prima di un rilascio aggiungine uno recente.
- Struttura: 3 slot (`casa:slot:N`), una copia al giorno per slot (ultimi 7 giorni), i salvataggi illeggibili messi da parte (`casa:messo-da-parte:…`), backup online su un repo GitHub privato, una cartella per dispositivo e un file per partita, che non sovrascrive mai una copia con più progressi.

## Repo pubblico: cosa non ci va

Il sito su GitHub Pages è pubblico, quindi il repo lo è anche nei fatti.
- **Nessun contenuto personale in chiaro**: nomi di persone, dialoghi, messaggi, foto (anche pixelate), lettere, dettagli di vita reale. Vanno in `reference/` e arrivano nel gioco solo cifrati (`npm run seal`).
- Nessun token o segreto nel codice: il token del backup sta in `reference/.backup-token` (ignorato anche dal repo privato) e viaggia solo sigillato in `content.enc`; la parola segreta la inserisce l'utente sul dispositivo.
- Prima di ogni commit controlla che nei file tracciati non siano finiti dettagli personali.
