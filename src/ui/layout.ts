/**
 * Keeps the DOM overlay (#hud) exactly on top of the game canvas, and decides whether the
 * pads fit in the side bands or must float over the game (narrow screens).
 */
export function trackCanvas(app: HTMLElement, hud: HTMLElement, canvas: HTMLCanvasElement): () => void {
  const update = () => {
    const a = app.getBoundingClientRect();
    const c = canvas.getBoundingClientRect();
    hud.style.left = `${c.left - a.left}px`;
    hud.style.top = `${c.top - a.top}px`;
    hud.style.width = `${c.width}px`;
    hud.style.height = `${c.height}px`;
    app.style.setProperty('--px', `${c.height / 160}px`); // one game pixel in CSS px
    const band = c.left - a.left;
    app.style.setProperty('--band', `${band}px`);
    app.classList.toggle('pads-overlay', band < 120);
  };
  update();
  const ro = new ResizeObserver(update);
  ro.observe(app);
  ro.observe(canvas);
  window.addEventListener('orientationchange', update);
  return update;
}
