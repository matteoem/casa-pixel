/**
 * Who gets the test tools (the ?parameters, window.__casa, the test panel): the dev server and
 * the test build (`npm run prova`, `vite build --mode prova`), never the published game. Both
 * are build-time constants, so the published build drops the tools entirely.
 */
export const PROVA = import.meta.env.MODE === 'prova';
export const DEV_TOOLS = import.meta.env.DEV || PROVA;
