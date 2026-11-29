/**
 * The ministerial question bank (patente B listato), as the import script shrinks it and as the
 * game reads it. Public data, not personal: it ships in clear in public/quiz/.
 *
 * File format (compact, about half the original): questions are tuples
 * [id, text, 1|0, chapter, group, image | ""].
 */

/** Dataset as published by AaronGreedy/patente-zero (data/bank.json), only the fields we use. */
export interface RawBank {
  metadata: { sourceListDate: string; sourcePage: string };
  chapters: { id: string; title: string; count: number }[];
  questions: { id: string; text: string; answer: boolean; chapterId: string; groupId: string; image?: string }[];
}

export type BankTuple = [string, string, 0 | 1, string, string, string];

export interface BankFile {
  readonly source: { readonly listDate: string; readonly page: string };
  readonly chapters: readonly { readonly id: string; readonly title: string; readonly quota: number }[];
  readonly q: readonly BankTuple[];
}

export interface Chapter {
  readonly id: string;
  readonly title: string;
  /** how many questions of this chapter the real exam has */
  readonly quota: number;
}

export interface Question {
  readonly id: string;
  readonly text: string;
  readonly answer: boolean;
  readonly chapter: string;
  /** variants of the same ministerial quesito share it: never two in the same scheda */
  readonly group: string;
  /** file name inside quiz/img/, or null */
  readonly image: string | null;
}

export interface QuizBank {
  readonly source: BankFile['source'];
  readonly chapters: readonly Chapter[];
  readonly questions: readonly Question[];
}

const imageName = (path: string): string => path.slice(path.lastIndexOf('/') + 1);

/** Validates the downloaded dataset and shrinks it. Throws on anything unexpected. */
export function trimBank(raw: RawBank, quotas: Readonly<Record<string, number>>): { bank: BankFile; images: string[] } {
  const fail = (msg: string): never => {
    throw new Error(`quiz bank: ${msg}`);
  };
  if (!raw?.metadata?.sourceListDate || !Array.isArray(raw.chapters) || !Array.isArray(raw.questions)) fail('unexpected root shape');
  const chapterIds = new Set<string>();
  const chapters = raw.chapters.map((c) => {
    if (typeof c.id !== 'string' || typeof c.title !== 'string') fail(`bad chapter ${JSON.stringify(c)}`);
    const quota = quotas[c.id];
    if (typeof quota !== 'number') fail(`no quota for chapter ${c.id}`);
    chapterIds.add(c.id);
    return { id: c.id, title: c.title, quota: quota as number };
  });
  const images = new Set<string>();
  const q = raw.questions.map((x): BankTuple => {
    if (typeof x.id !== 'string' || typeof x.text !== 'string' || !x.text.trim()) fail(`bad text in question ${x.id}`);
    if (typeof x.answer !== 'boolean') fail(`bad answer in question ${x.id}`);
    if (!chapterIds.has(x.chapterId)) fail(`question ${x.id} points to unknown chapter ${x.chapterId}`);
    if (typeof x.groupId !== 'string') fail(`bad group in question ${x.id}`);
    if (x.image) images.add(x.image);
    return [x.id, x.text.trim(), x.answer ? 1 : 0, x.chapterId, x.groupId, x.image ? imageName(x.image) : ''];
  });
  return {
    bank: { source: { listDate: raw.metadata.sourceListDate, page: raw.metadata.sourcePage }, chapters, q },
    images: [...images],
  };
}

export function decodeBank(file: BankFile): QuizBank {
  return {
    source: file.source,
    chapters: file.chapters,
    questions: file.q.map(([id, text, answer, chapter, group, image]) => ({
      id,
      text,
      answer: answer === 1,
      chapter,
      group,
      image: image || null,
    })),
  };
}
