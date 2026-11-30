// Fondo "La Nube" del Hero con vgpu (WebGPU).
//
// Es una mejora progresiva: si el navegador no tiene WebGPU, o algo falla al
// iniciar, el canvas se quita y quedan los degradados CSS de `.hero__scan`.
// Con `prefers-reduced-motion` se dibuja un solo cuadro quieto.
//
// Se sincroniza con la animación de arranque del Hero por eventos de `window`:
//   kumobi:boot  { detail: { progreso: 0..1 } } — avance de las líneas escritas
//   kumobi:acceso                              — terminó el arranque
import { clock, effect, frame, frameLoop, init, surface } from 'vgpu';
import laNube from '../shaders/la-nube.wgsl';

type Loop = ReturnType<typeof frameLoop>;

const REVEAL_DURACION = 1.4; // segundos que tarda la nube en estabilizarse

export async function iniciarNube(canvas: HTMLCanvasElement): Promise<void> {
  const quitar = () => canvas.remove();
  if (!('gpu' in navigator)) return quitar();

  const reducido = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  let gpu: Awaited<ReturnType<typeof init>>;
  try {
    gpu = await init();
  } catch {
    return quitar();
  }

  try {
    const salida = surface(gpu, canvas, { dpr: [1, 1.5] });
    const aspecto = () => salida.size[0] / Math.max(1, salida.size[1]);

    // Estado del arranque. Si el arranque ya terminó (o no hay animación), se
    // empieza con la nube estable.
    const bootTerminado = reducido || document.documentElement.dataset.kumobiBoot === 'listo';
    let objetivo = bootTerminado ? 1 : 0;
    let reveal = objetivo;

    const puntero = { x: 0.5, y: 0.5 };
    const punteroSuave = { x: 0.5, y: 0.5 };

    const nube = effect(gpu, laNube, {
      set: {
        params: { time: 0, aspect: aspecto(), reveal, pointer: [0.5, 0.5] },
      },
    });
    salida.onResize(() => nube.set({ params: { aspect: aspecto() } }));

    if (reducido) {
      nube.set({ params: { time: 12 } });
      frame(gpu, (f) => f.pass(salida, nube));
      canvas.classList.add('is-ready');
      return;
    }

    window.addEventListener('kumobi:boot', (e) => {
      const p = (e as CustomEvent<{ progreso: number }>).detail?.progreso ?? 0;
      objetivo = Math.max(objetivo, p * 0.35);
    });
    window.addEventListener('kumobi:acceso', () => (objetivo = 1));

    // El puntero solo cuenta con mouse; en táctil la nube deriva sola.
    if (window.matchMedia('(pointer: fine)').matches) {
      window.addEventListener(
        'pointermove',
        (e) => {
          const r = canvas.getBoundingClientRect();
          puntero.x = (e.clientX - r.left) / Math.max(1, r.width);
          puntero.y = (e.clientY - r.top) / Math.max(1, r.height);
        },
        { passive: true },
      );
    }

    const reloj = clock(gpu);
    let ultimo = 0;
    let loop: Loop | null = null;
    const arrancar = () => {
      if (loop) return;
      loop = frameLoop(gpu, (frame) => {
        const t = reloj.time;
        const dt = Math.min(0.1, Math.max(0, t - ultimo));
        ultimo = t;
        // reveal sube hacia el objetivo a velocidad fija.
        reveal = Math.min(objetivo, reveal + dt / REVEAL_DURACION);
        punteroSuave.x += (puntero.x - punteroSuave.x) * Math.min(1, dt * 3);
        punteroSuave.y += (puntero.y - punteroSuave.y) * Math.min(1, dt * 3);
        nube.set({
          params: { time: t, reveal, pointer: [punteroSuave.x, punteroSuave.y] },
        });
        frame.pass(salida, nube);
      });
      canvas.classList.add('is-ready');
    };
    const detener = () => {
      loop?.stop();
      loop = null;
    };

    // No gastar GPU (ni batería) cuando el Hero no se ve.
    new IntersectionObserver(([entrada]) => {
      if (entrada?.isIntersecting) arrancar();
      else detener();
    }).observe(canvas);

    gpu.lost.then(() => {
      detener();
      quitar();
    });
  } catch (err) {
    console.warn('[la-nube] sin fondo WebGPU:', err);
    gpu.dispose();
    quitar();
  }
}
