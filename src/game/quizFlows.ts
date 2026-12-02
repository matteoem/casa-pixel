import { content, line } from '../content/bundle';
import { levelForXp } from '../core/economy';
import { addQuizAnswers } from '../core/calendar';
import { buildExam, buildPractice, EXAM } from '../core/exam';
import type { QuizBank } from '../core/quizBank';
import { applyExam, applyPractice } from '../core/stats';
import { loadBank } from '../quiz/bank';
import { services } from '../services';
import { think } from '../ui/overlays';
import { runQuiz } from '../ui/quizRunner';
import { gameNow, now, store } from './store';
import { creditQuest } from '../core/quests';
import { tipOnce, TIPS } from './tips';

/** The quiz flows: the in-game scheda (armchair) and the practice on a chapter (phone). */

async function bankOrExplain(): Promise<QuizBank | null> {
  try {
    return await loadBank();
  } catch {
    const { hud, modals } = services();
    await think(hud, modals, ['Le domande non si caricano…', 'La prima volta serve internet: poi funziona anche offline.']);
    return null;
  }
}

/** Level-up announcement shared by every reward (photo in the gallery, if there is one). */
export async function announceLevelUp(xpBefore: number): Promise<void> {
  const level = levelForXp(store.state.xp);
  if (level <= levelForXp(xpBefore)) return;
  const { hud, modals } = services();
  const hasPhoto = (content().gallery ?? []).some((p) => p.level === level);
  await think(hud, modals, line('levelup', hasPhoto ? ['Livello {n}!', 'Sul telefono, nella Galleria, c\'è una foto nuova.'] : ['Livello {n}!'], { n: level }));
}

const rewardText = (r: { xp: number; coins: number } | null, again: string) =>
  r ? `+${r.xp} XP, +${r.coins} monetine` : again;

export async function runExamFlow(): Promise<void> {
  const bank = await bankOrExplain();
  if (!bank) return;
  await tipOnce('scheda-gioco', TIPS['scheda-gioco']);
  const { hud, modals } = services();
  const xpBefore = store.state.xp;
  await runQuiz(hud, modals, {
    mode: 'exam',
    title: 'Scheda d\'esame',
    subtitle: `${EXAM.questions} domande vero/falso, ${EXAM.minutes} minuti, al massimo ${EXAM.maxErrors} errori. Come all'esame vero.`,
    questions: buildExam(bank),
    onFinish: (grade) => {
      const r = applyExam(store.state, grade, now());
      store.set(addQuizAnswers(r.state, EXAM.questions)); // the "10 quiz" quest of the day
      return rewardText(r.reward, 'Il premio è per la prima scheda del giorno: questa è allenamento puro.');
    },
  });
  await announceLevelUp(xpBefore);
}

/** Three quick questions with a friend who came to see her (any chapter). Errors, or null if not played. */
export async function runQuizWithFriend(name: string): Promise<number | null> {
  const bank = await bankOrExplain();
  if (!bank) return null;
  const { hud, modals } = services();
  const pool = [...bank.questions];
  const questions = Array.from({ length: Math.min(3, pool.length) }, () => pool.splice(Math.floor(Math.random() * pool.length), 1)[0]!);
  const grade = await runQuiz(hud, modals, {
    mode: 'practice',
    title: `Tre quiz con ${name}`,
    subtitle: 'Tre domande a caso: vediamo se sei pronta!',
    questions,
    onFinish: () => {
      store.set(addQuizAnswers(store.state, questions.length));
      return '';
    },
  });
  return grade ? grade.errors : null;
}

export async function runPracticeFlow(chapterId: string): Promise<void> {
  const bank = await bankOrExplain();
  if (!bank) return;
  const chapter = bank.chapters.find((c) => c.id === chapterId);
  if (!chapter) return;
  await tipOnce('allenamento', TIPS.allenamento);
  const { hud, modals } = services();
  const xpBefore = store.state.xp;
  const questions = buildPractice(bank, chapterId);
  await runQuiz(hud, modals, {
    mode: 'practice',
    title: chapter.title,
    subtitle: `${questions.length} domande su questo argomento. Dopo ogni risposta vedi subito se è giusta.`,
    questions,
    onFinish: (grade) => {
      const r = applyPractice(store.state, grade, now());
      const s = addQuizAnswers(r.state, questions.length);
      // a round of training counts for the day's "Allenarsi sui cartelli"
      store.set(creditQuest(s, 'cartelli', gameNow()) ?? s);
      return rewardText(r.reward, 'Il premio è per il primo allenamento del giorno.');
    },
  });
  await announceLevelUp(xpBefore);
}
