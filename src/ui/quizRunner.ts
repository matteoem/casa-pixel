import { sfx } from '../audio/sfx';
import { EXAM, gradeAnswers, type Grade } from '../core/exam';
import type { Question } from '../core/quizBank';
import { DISCLAIMER, imageSrc } from '../quiz/bank';
import { h, type MenuKey, type Modal, type ModalStack } from './modal';
import { choose } from './overlays';

/**
 * Full-screen quiz: the in-game scheda (30 questions, 20 minutes, correction at the end) or the
 * practice on a chapter (immediate correction). Controls: ◀ ▶ question, ▲ Vero, ▼ Falso,
 * A avanti, Start consegna (scheda), B esci.
 */
export interface QuizOptions {
  readonly mode: 'exam' | 'practice';
  readonly title: string;
  readonly subtitle: string;
  readonly questions: readonly Question[];
  /** applies the result to the save; returns the reward line to show */
  readonly onFinish: (grade: Grade) => string;
}

type Phase = 'start' | 'play' | 'result';

export function runQuiz(hud: HTMLElement, modals: ModalStack, opts: QuizOptions): Promise<Grade | null> {
  return new Promise((resolve) => {
    const { questions, mode } = opts;
    const answers: (boolean | null)[] = questions.map(() => null);
    let phase: Phase = 'start';
    let i = 0;
    let grade: Grade | null = null;
    let rewardLine = '';
    let deadline = 0;
    let timer = 0;
    let busy = false; // a confirmation is open

    const root = h('div', `quiz quiz-${mode}`);
    const veil = h('div', 'veil veil-quiz', undefined, [root]);
    hud.append(veil);

    const close = (result: Grade | null) => {
      window.clearInterval(timer);
      modals.remove(modal);
      veil.remove();
      resolve(result);
    };

    // ---- start screen -----------------------------------------------------------------
    function renderStart(): void {
      const go = h('button', 'picker-ok', 'Inizia');
      const back = h('button', 'picker-cancel', 'Indietro');
      go.onclick = start;
      back.onclick = () => close(null);
      root.replaceChildren(
        h('div', 'quiz-start', undefined, [
          h('div', 'quiz-start-title', opts.title),
          h('div', 'quiz-start-sub', opts.subtitle),
          h('div', 'quiz-disclaimer', DISCLAIMER),
          h('div', 'panel-buttons', undefined, [back, go]),
          h('div', 'panel-hint', 'A inizia · B indietro'),
        ]),
      );
    }

    function start(): void {
      phase = 'play';
      sfx.confirm();
      if (mode === 'exam') {
        deadline = Date.now() + EXAM.minutes * 60_000;
        timer = window.setInterval(tick, 500);
      }
      renderPlay();
    }

    // ---- playing --------------------------------------------------------------------
    const clock = h('span', 'quiz-clock');
    function tick(): void {
      const left = Math.max(0, deadline - Date.now());
      const m = Math.floor(left / 60_000);
      const s = Math.floor((left % 60_000) / 1000);
      clock.textContent = `${m}:${String(s).padStart(2, '0')}`;
      clock.classList.toggle('low', left < 2 * 60_000);
      if (left === 0 && phase === 'play') finish();
    }

    function renderPlay(): void {
      const q = questions[i];
      if (!q) return;
      const answered = answers[i] ?? null;
      const revealed = mode === 'practice' && answered !== null;

      const top =
        mode === 'exam'
          ? h(
              'div',
              'quiz-dots',
              undefined,
              questions.map((_, k) => {
                const d = h('button', `quiz-dot${k === i ? ' current' : ''}${answers[k] !== null ? ' done' : ''}`, String(k + 1));
                d.onclick = () => goTo(k);
                return d;
              }),
            )
          : // practice: one pip per question, the done ones gold, the current one ringed
            h(
              'div',
              'quiz-pips',
              undefined,
              questions.map((_, k) => h('i', `quiz-pip${k < i ? ' done' : ''}${k === i ? ' current' : ''}`)),
            );
      if (mode === 'practice') top.title = `Domanda ${i + 1} di ${questions.length}`;
      if (mode === 'exam') tick();

      const exit = h('button', 'quiz-exit', '✕');
      exit.onclick = () => void abandon();
      const header = h('div', 'quiz-header', undefined, [h('span', 'quiz-title', opts.title), mode === 'exam' ? clock : h('span'), exit]);

      const media = q.image ? h('div', 'quiz-media', undefined, [Object.assign(h('img', 'quiz-img'), { src: imageSrc(q.image), alt: '' })]) : null;
      const text = h('div', 'quiz-text', q.text);
      const main = h('div', `quiz-main${media ? '' : ' no-media'}`, undefined, media ? [media, text] : [text]);
      // practice: the answer stamped on the sheet (words, not only colour)
      if (revealed) main.append(h('div', `quiz-stamp ${answered === q.answer ? 'ok' : 'ko'}`, answered === q.answer ? 'GIUSTO!' : 'SBAGLIATO'));

      const btn = (value: boolean) => {
        const cls = ['quiz-answer', value ? 'vero' : 'falso'];
        if (answered === value) cls.push('chosen');
        if (revealed && q.answer === value) cls.push('right');
        if (revealed && answered === value && q.answer !== value) cls.push('wrong');
        const b = h('button', cls.join(' '), value ? 'VERO' : 'FALSO');
        b.onclick = () => answer(value);
        return b;
      };
      const prev = h('button', 'quiz-nav', '◀');
      const next = h('button', 'quiz-nav', '▶');
      prev.onclick = () => goTo(i - 1);
      next.onclick = () => (mode === 'practice' ? advance() : goTo(i + 1));
      prev.disabled = i === 0 || mode === 'practice';
      next.disabled = mode === 'practice' ? !revealed : i === questions.length - 1;
      const row = [prev, btn(true), btn(false), next];
      if (mode === 'exam') {
        const hand = h('button', 'quiz-submit', 'Consegna');
        hand.onclick = () => void submit();
        row.push(hand);
      }
      const feedback = revealed
        ? h('div', `quiz-feedback ${answered === q.answer ? 'ok' : 'ko'}`, answered === q.answer ? 'Giusto!' : `Sbagliato: era ${q.answer ? 'VERO' : 'FALSO'}.`)
        : h('div', 'quiz-hint', mode === 'exam' ? '▲ Vero · ▼ Falso · ◀ ▶ domanda · Start consegna' : '▲ Vero · ▼ Falso');
      root.replaceChildren(header, top, main, h('div', 'quiz-buttons', undefined, row), feedback);
      root.querySelector('.quiz-dot.current')?.scrollIntoView({ block: 'nearest', inline: 'nearest' });
    }

    function goTo(k: number): void {
      if (k < 0 || k >= questions.length || k === i) return;
      if (mode === 'practice' && (k < i || answers[i] === null)) return;
      i = k;
      sfx.move();
      if (mode === 'practice' && i >= questions.length) return finish();
      renderPlay();
    }

    function answer(value: boolean): void {
      if (mode === 'practice' && answers[i] !== null) return;
      answers[i] = value;
      const q = questions[i];
      if (mode === 'practice' && q) {
        if (q.answer === value) sfx.confirm();
        else sfx.cancel();
      } else sfx.blip();
      renderPlay();
      // the scheda moves on by itself, like the real one; practice waits so she reads the correction
      if (mode === 'exam' && i < questions.length - 1) window.setTimeout(() => phase === 'play' && questions[i] === q && goTo(i + 1), 220);
    }

    function advance(): void {
      if (mode === 'practice') {
        if (answers[i] === null) return;
        if (i === questions.length - 1) return finish();
        return goTo(i + 1);
      }
      if (i < questions.length - 1) goTo(i + 1);
      else void submit();
    }

    async function submit(): Promise<void> {
      if (busy) return;
      busy = true;
      const missing = answers.filter((a) => a === null).length;
      const pick = await choose(hud, modals, missing ? `Mancano ${missing} risposte. Consegni lo stesso?` : 'Consegni la scheda?', ['Consegna', 'Continua']);
      busy = false;
      if (pick === 0) finish();
    }

    async function abandon(): Promise<void> {
      if (busy) return;
      if (phase !== 'play') return close(grade);
      busy = true;
      const pick = await choose(hud, modals, mode === 'exam' ? 'Abbandoni la scheda? Non verrà contata.' : 'Smetti l\'allenamento?', ['Esci', 'Continua']);
      busy = false;
      if (pick === 0) close(null);
    }

    // ---- result ---------------------------------------------------------------------
    function finish(): void {
      if (phase !== 'play') return;
      window.clearInterval(timer);
      phase = 'result';
      grade = gradeAnswers(questions, answers);
      rewardLine = opts.onFinish(grade);
      if (grade.passed) sfx.levelUp();
      else sfx.close();
      renderResult();
    }

    function renderResult(): void {
      const g = grade;
      if (!g) return;
      const total = questions.length;
      const head =
        mode === 'exam'
          ? h('div', `quiz-verdict ${g.passed ? 'ok' : 'ko'}`, g.passed ? 'Promossa!' : 'Respinta, per stavolta')
          : h('div', 'quiz-verdict ok', `${total - g.errors} / ${total}`);
      const sub = h('div', 'quiz-start-sub', mode === 'exam' ? `${g.errors} ${g.errors === 1 ? 'errore' : 'errori'} su ${total} (massimo ${EXAM.maxErrors})` : g.errors === 0 ? 'Tutte giuste!' : 'Si impara sbagliando.');
      const list = h(
        'div',
        'quiz-review',
        undefined,
        g.wrong.map((k) => {
          const q = questions[k] as Question;
          const given = answers[k];
          return h('div', 'quiz-review-item', undefined, [
            q.image ? Object.assign(h('img', 'quiz-review-img'), { src: imageSrc(q.image), alt: '' }) : h('span'),
            h('div', '', undefined, [
              h('div', 'quiz-review-text', q.text),
              h('div', 'quiz-review-answer', `Giusta: ${q.answer ? 'VERO' : 'FALSO'} · tu: ${given === null ? 'non risposta' : given ? 'VERO' : 'FALSO'}`),
            ]),
          ]);
        }),
      );
      const done = h('button', 'picker-ok', 'Fatto');
      done.onclick = () => close(g);
      root.replaceChildren(
        h('div', 'quiz-result', undefined, [
          head,
          sub,
          h('div', 'app-sub', rewardLine),
          g.wrong.length && mode === 'exam' ? h('div', 'quest-title', 'Da rivedere') : h('span'),
          mode === 'exam' ? list : h('span'),
          h('div', 'panel-buttons', undefined, [done]),
        ]),
      );
    }

    const modal: Modal = {
      onKey(k: MenuKey) {
        if (busy) return;
        if (phase === 'start') {
          if (k === 'a' || k === 'start') start();
          else if (k === 'b') close(null);
          return;
        }
        if (phase === 'result') {
          const list = root.querySelector('.quiz-review');
          if (list && (k === 'up' || k === 'down')) list.scrollBy({ top: k === 'down' ? 60 : -60 });
          else if (k === 'a' || k === 'b' || k === 'start') close(grade);
          return;
        }
        if (k === 'up') answer(true);
        else if (k === 'down') answer(false);
        else if (k === 'left') goTo(i - 1);
        else if (k === 'right') (mode === 'practice' ? advance() : goTo(i + 1));
        else if (k === 'a') advance();
        else if (k === 'start' && mode === 'exam') void submit();
        else if (k === 'b') void abandon();
      },
    };
    modals.push(modal);
    renderStart();
  });
}
