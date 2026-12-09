# Tira e molla (messo da parte il 9/12)

Il primo minigioco della pesca profonda: A tenuto riavvolge, il pesce riposa e tira a turni con un avviso prima, tirando contro la lenza si tende e si spezza. Qui c'è tutto com'era l'ultimo giorno (logica `src/core/tug.ts` coi suoi test, scena, launcher, stili, contratto di game feel), fuori da build, typecheck e Vitest.

Tolto perché si vinceva senza guardare: nella simulazione un ritmo cieco (500 ms premuto, 1000 ms lasciato) prendeva il 100% dei comuni e dei non comuni, e Matteo l'ha visto giocando ("clicco un secondo e lascio… lui si avvicina senza mai strattonare"). Al suo posto c'è "Giro di lenza" (`src/core/lineLoop.ts`).

Per rimetterlo: riporta i file in `src/` agli stessi percorsi, gli stili di `src/style-tug.css` in `src/style.css` (con `--tense` in `:root`), registra `TugScene` in `src/main.ts` e il launcher in `HouseScene` (`setTugLauncher`), e in `game/deepFishing.ts` chiama `tug()` al posto di `lineFight()` (il risultato `snapped` diventa `escaped` per `afterFight`).
