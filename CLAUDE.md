# Casa Pixel

Piccolo gioco gestionale/RPG in pixel art per telefono (PWA in orizzontale).

Il contesto privato (design completo, persone, regole sui testi) sta in `reference/`, che è un clone del repo privato dei contenuti ed è escluso da git:

@reference/PRIVATE_CONTEXT.md

Se quel file non c'è, chiedi all'utente di clonare il repo privato in `reference/` prima di lavorare su contenuti o design.

## Comandi

- `npm run dev`: server di sviluppo, raggiungibile in Wi-Fi dal telefono (`--host`).
- `npm test`: Vitest sulla logica pura.
- `check.bat`: typecheck + test + build. Lancialo prima di dichiarare finito un lavoro.

## Convenzioni

- Codice e nomi in inglese, testi del gioco in italiano.
- La logica di gioco (economia, tempo, sblocchi, salvataggio) vive in `src/core/` ed è pura: niente Phaser, niente DOM, testata con Vitest in TDD. Le scene Phaser la chiamano soltanto.
- I contenuti sono dati, separati dalla logica: si devono poter modificare senza toccare il codice.
- Pixel art: palette Endesga 32 condivisa, tile 16x16, personaggi 16x32, nessun antialiasing.

## Repo pubblico: cosa non ci va

Il sito su GitHub Pages è pubblico, quindi il repo lo è anche nei fatti.
- **Nessun contenuto personale in chiaro**: nomi di persone, dialoghi, messaggi, foto (anche pixelate), lettere, dettagli di vita reale. Vanno in `reference/` e arrivano nel gioco solo cifrati (`npm run seal`).
- Nessun token o segreto nel codice: token del salvataggio e parola segreta li inserisce l'utente sul dispositivo.
- Prima di ogni commit controlla che nei file tracciati non siano finiti dettagli personali.
