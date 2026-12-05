/* Muskelkater – Figure facade.
   The app creates figures synchronously, but the 3D engine (figure3d.js) is an ES module that loads three.js
   and the Jolt physics WebAssembly first. This facade takes the figures right away and hands them to the
   engine once it is ready; if the engine cannot start (no WebGL, blocked CDN) it falls back to the 2D
   illustrated figures from illustrate.js. */
(function () {
  const Fallback = window.Figure;
  const live = new Set();
  class Figure {
    constructor(host, ex, opts = {}) {
      this.host = host; this.ex = ex; this.opts = opts;
      live.add(this);
      if (window.FigureEngine) window.FigureEngine.attach(this);
      else if (Figure.failed) this.fallback();
    }
    set(ex) { this.ex = ex; if (this.impl) this.impl.set(ex); }
    resize() { if (this.impl && this.impl.resize) this.impl.resize(); }
    fallback() { if (!this.impl && Fallback) this.impl = new Fallback(this.host, this.ex, this.opts); }
  }
  Figure.live = live;
  Figure.failed = false;
  window.Figure = Figure;
  const fail = () => { if (Figure.failed) return; Figure.failed = true; live.forEach(f => f.fallback()); };
  window.addEventListener("fig3d-failed", fail);
  // if the engine has not arrived after a while (offline, very slow network), show the 2D figures
  setTimeout(() => { if (!window.FigureEngine) fail(); }, 15000);
})();
