import { describe, expect, it } from 'vitest';
import { openBytes, openText, sealBytes, sealText } from './crypto';

describe('content encryption', () => {
  it('round-trips with the right passphrase', async () => {
    const sealed = await sealText('{"ciao":"amore"}', 'parola segreta');
    expect(await openText(sealed, 'parola segreta')).toBe('{"ciao":"amore"}');
  });

  it('the sealed bytes do not contain the plaintext', async () => {
    const sealed = await sealText('messaggio molto personale', 'x');
    expect(new TextDecoder().decode(sealed)).not.toContain('personale');
  });

  it('a wrong passphrase is rejected', async () => {
    const sealed = await sealText('segreto', 'giusta');
    await expect(openText(sealed, 'sbagliata')).rejects.toThrow();
  });

  it('binary data (music files) round-trips byte for byte', async () => {
    const data = Uint8Array.from({ length: 5000 }, (_, i) => (i * 37) % 256);
    const back = await openBytes(await sealBytes(data, 'p'), 'p');
    expect(Array.from(back)).toEqual(Array.from(data));
  });

  it('two seals of the same text differ (random salt and iv)', async () => {
    const a = await sealText('uguale', 'p');
    const b = await sealText('uguale', 'p');
    expect(Array.from(a).join(',')).not.toBe(Array.from(b).join(','));
  });

  it('typed on a phone: capitals and extra spaces do not matter', async () => {
    const sealed = await sealText('ciao', 'mela treno sole');
    expect(await openText(sealed, 'Mela  treno sole ')).toBe('ciao');
    expect(await openText(sealed, 'MELA TRENO SOLE')).toBe('ciao');
    await expect(openText(sealed, 'mela treno luna')).rejects.toThrow();
  });

  it('punctuation does not matter either: only the words count', async () => {
    const sealed = await sealText('ciao', 'Ciao, mondo! Tutto bene.');
    expect(await openText(sealed, 'ciao mondo tutto bene')).toBe('ciao');
    expect(await openText(sealed, 'Ciao mondo, tutto bene!!')).toBe('ciao');
    await expect(openText(sealed, 'ciao mondo tutto male')).rejects.toThrow();
  });
});
