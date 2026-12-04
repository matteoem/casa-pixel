/**
 * Dev server only: the reports of the graphics cockpit (/grafica.html). The developer clicks a defect on
 * a sprite, it is saved in reference/grafica/segnalazioni.json (private repo: the notes are free
 * text) with a copy of the sprite as it was, so a fixed one can be shown before and after.
 *   GET  /__grafica                      { flags: [...] }
 *   POST /__grafica/flag   { sprite, x, y, note }   a new report ('aperta')
 *   POST /__grafica/state  { id, state }             'aperta' | 'risolta' | 'chiusa'
 *   GET  /__grafica/prima/<id>.png       the sprite when it was reported
 *   GET  /__grafica/origini              where each sprite was cut from (written by tools/slice_pairs.py)
 *   POST /__grafica/save   { sprite, png }           a retouch: copy of the old file in
 *                                                    reference/grafica/ritocchi/, the new PNG, the
 *                                                    sprite added to KEEP in slice_all.py, its open
 *                                                    reports set 'risolta'
 * `sprite` is a path under src/assets/sprites ("insects/peaBeetle.png") or "code:<key>" for the
 * furniture drawn in code (no copy for those).
 */
import { copyFileSync, existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';

const DIR = 'reference/grafica';
const FILE = `${DIR}/segnalazioni.json`;
const STATES = ['aperta', 'risolta', 'chiusa'];

const ORIGINS = `${DIR}/origini.json`;
const SLICE_ALL = 'reference/pacchetti/museo/_comuni/slice_all.py';

/** Adds a sprite to KEEP in slice_all.py, so cutting the sheets again never undoes a retouch. */
function keep(name) {
  if (!existsSync(SLICE_ALL)) return;
  const src = readFileSync(SLICE_ALL, 'utf-8');
  const at = src.indexOf('KEEP = {');
  if (at < 0 || src.slice(at, src.indexOf('}', at)).includes(`'${name}'`)) return;
  const nl = src.includes('\r\n') ? '\r\n' : '\n';
  const insert = at + 'KEEP = {'.length;
  writeFileSync(SLICE_ALL, `${src.slice(0, insert)}${nl}    '${name}',  # ritoccato a mano nel pannello delle grafiche${src.slice(insert)}`);
}

function load() {
  return existsSync(FILE) ? JSON.parse(readFileSync(FILE, 'utf-8')) : { flags: [] };
}

function save(data) {
  mkdirSync(DIR, { recursive: true });
  writeFileSync(FILE, `${JSON.stringify(data, null, 2)}\n`);
}

/** @param {import('node:http').IncomingMessage} req */
function body(req) {
  return new Promise((resolve, reject) => {
    let s = '';
    req.on('data', (c) => (s += c));
    req.on('end', () => {
      try {
        resolve(JSON.parse(s || '{}'));
      } catch (e) {
        reject(e);
      }
    });
  });
}

/** @returns {import('vite').Plugin} */
export function graficaPlugin() {
  return {
    name: 'casa-grafica',
    apply: 'serve',
    configureServer(server) {
      server.middlewares.use('/__grafica', async (req, res) => {
        const send = (code, data, type = 'application/json') => {
          res.statusCode = code;
          res.setHeader('Content-Type', type);
          res.setHeader('Cache-Control', 'no-store');
          res.end(type === 'application/json' ? JSON.stringify(data) : data);
        };
        try {
          const url = req.url ?? '/';
          if (req.method === 'GET' && url.startsWith('/prima/')) {
            const f = `${DIR}/prima/${url.slice('/prima/'.length).split('?')[0].replace(/[^\w.-]/g, '')}`;
            return existsSync(f) ? send(200, readFileSync(f), 'image/png') : send(404, { error: 'nessuna copia' });
          }
          if (req.method === 'GET' && url.startsWith('/origini')) return send(200, existsSync(ORIGINS) ? JSON.parse(readFileSync(ORIGINS, 'utf-8')) : {});
          if (req.method === 'GET') return send(200, load());
          const b = await body(req);
          const data = load();
          if (url.startsWith('/flag')) {
            if (typeof b.sprite !== 'string' || b.sprite.includes('..')) return send(400, { error: 'sprite?' });
            const id = `${Date.now().toString(36)}`;
            const flag = { id, sprite: b.sprite, x: Math.round(b.x), y: Math.round(b.y), note: String(b.note ?? '').slice(0, 500), state: 'aperta', at: new Date().toISOString() };
            if (!b.sprite.startsWith('code:')) {
              mkdirSync(`${DIR}/prima`, { recursive: true });
              copyFileSync(`src/assets/sprites/${b.sprite}`, `${DIR}/prima/${id}.png`);
            }
            data.flags.push(flag);
            save(data);
            return send(200, flag);
          }
          if (url.startsWith('/save')) {
            // a sprite retouched by hand in the cockpit: a copy of how it was, the new pixels, and
            // never again overwritten by the museum cut (KEEP in slice_all.py)
            const rel = String(b.sprite ?? '');
            if (!/^[\w/@.-]+\.png$/.test(rel) || rel.includes('..') || !existsSync(`src/assets/sprites/${rel}`)) return send(400, { error: 'sprite?' });
            const png = Buffer.from(String(b.png ?? ''), 'base64');
            if (png.subarray(1, 4).toString() !== 'PNG') return send(400, { error: 'png?' });
            mkdirSync(`${DIR}/ritocchi`, { recursive: true });
            copyFileSync(`src/assets/sprites/${rel}`, `${DIR}/ritocchi/${Date.now().toString(36)}-${rel.replace(/\//g, '__')}`);
            writeFileSync(`src/assets/sprites/${rel}`, png);
            keep(rel.replace(/\.png$/, ''));
            const now = new Date().toISOString();
            for (const f of data.flags) if (f.sprite === rel && f.state === 'aperta') Object.assign(f, { state: 'risolta', risolta: now, ritocco: true });
            save(data);
            return send(200, { ok: true });
          }
          if (url.startsWith('/state')) {
            const f = data.flags.find((x) => x.id === b.id);
            if (!f || !STATES.includes(b.state)) return send(400, { error: 'id o stato?' });
            f.state = b.state;
            f[b.state === 'aperta' ? 'reopened' : b.state] = new Date().toISOString();
            save(data);
            return send(200, f);
          }
          send(404, { error: 'boh' });
        } catch (e) {
          send(500, { error: String(e instanceof Error ? e.message : e) });
        }
      });
    },
  };
}
