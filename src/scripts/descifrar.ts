// Efecto "descifrado" (inspirado en Arwes): cada carácter pasa por símbolos
// aleatorios y se fija de izquierda a derecha. Sin dependencias, < 1 KB.
//
// Se respeta prefers-reduced-motion: el texto queda tal cual, sin animar.

const SIMBOLOS = '01#%&*+=<>/\\|ABCDEFGHJKLMNPRSTUVXYZ雲蛇龍';

export const movimientoReducido = () =>
  window.matchMedia('(prefers-reduced-motion: reduce)').matches;

/** Descifra el texto de los nodos de texto de `el`. Conserva elementos hijos
 *  (como las palabras censuradas) y solo anima sus textos. */
export function descifrar(el: HTMLElement, duracion = 900): Promise<void> {
  if (movimientoReducido()) return Promise.resolve();

  const walker = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
  const nodos: { nodo: Text; final: string }[] = [];
  while (walker.nextNode()) {
    const nodo = walker.currentNode as Text;
    if (nodo.data.trim()) nodos.push({ nodo, final: nodo.data });
  }
  const total = nodos.reduce((n, x) => n + x.final.length, 0) || 1;

  return new Promise((listo) => {
    const inicio = performance.now();
    const paso = (ahora: number) => {
      const progreso = Math.min(1, (ahora - inicio) / duracion);
      let fijos = Math.floor(progreso * total);
      for (const { nodo, final } of nodos) {
        let out = '';
        for (let i = 0; i < final.length; i++) {
          const c = final[i];
          if (fijos > 0 || c === ' ' || c === '\n') out += c;
          else out += SIMBOLOS[(Math.random() * SIMBOLOS.length) | 0];
          fijos--;
        }
        nodo.data = out;
      }
      if (progreso < 1) requestAnimationFrame(paso);
      else listo();
    };
    requestAnimationFrame(paso);
  });
}

/** Descifra cada elemento `[data-descifrar]` la primera vez que entra en pantalla. */
export function descifrarAlVer(raiz: ParentNode = document) {
  const els = [...raiz.querySelectorAll<HTMLElement>('[data-descifrar]')];
  if (movimientoReducido() || !('IntersectionObserver' in window)) return;
  const io = new IntersectionObserver(
    (entradas) => {
      for (const e of entradas) {
        if (!e.isIntersecting) continue;
        io.unobserve(e.target);
        const el = e.target as HTMLElement;
        const ms = Number(el.dataset.descifrar) || Math.min(1600, 300 + el.textContent!.length * 4);
        descifrar(el, ms);
      }
    },
    { rootMargin: '0px 0px -15% 0px' },
  );
  els.forEach((el) => io.observe(el));
}
