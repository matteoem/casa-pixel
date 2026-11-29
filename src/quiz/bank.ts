import { decodeBank, type BankFile, type QuizBank } from '../core/quizBank';

/**
 * The ministerial question bank (public/quiz/, written by tools/import-quiz.mjs). Loaded on first
 * use, not at startup: it is 1 MB, and the service worker keeps it for offline play.
 */
let pending: Promise<QuizBank> | null = null;

export function loadBank(): Promise<QuizBank> {
  pending ??= fetch('./quiz/bank.json')
    .then((r) => {
      if (!r.ok) throw new Error(`quiz bank: HTTP ${r.status}`);
      return r.json() as Promise<BankFile>;
    })
    .then(decodeBank)
    .then((bank) => {
      prefetchImages(bank);
      return bank;
    })
    .catch((e: unknown) => {
      pending = null; // retry next time (e.g. she was offline the first time)
      throw e;
    });
  return pending;
}

export const imageSrc = (name: string): string => `./quiz/img/${name}`;

/**
 * Installed app only: on first use, fetch every image (about 3 MB, once) in the background, one
 * at a time, so the service worker has them all and a scheda done offline shows every sign.
 */
function prefetchImages(bank: QuizBank): void {
  if (!import.meta.env.PROD || !navigator.serviceWorker?.controller) return;
  const names = [...new Set(bank.questions.map((q) => q.image).filter((n): n is string => n !== null))];
  void (async () => {
    for (const n of names) await fetch(imageSrc(n)).catch(() => undefined);
  })();
}

/** Shown on every start screen: the official app stays the reference. */
export const DISCLAIMER = 'Le schede che contano restano quelle dell\'app ufficiale: questo è un allenamento in più.';
