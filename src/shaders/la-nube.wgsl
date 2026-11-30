// "La Nube" — niebla de fondo del Hero.
//
// Ruido fBm con domain warping (el ruido deforma sus propias coordenadas),
// pintado con la paleta de la marca. `reveal` va de 0 a 1 con la animación de
// arranque: en 0 la señal está interferida (bandas, estática, aberración
// cromática); en 1 la nube queda estable.
import { fbmPerlin2d } from "@vgpu/wgsl-std/noise/perlin";
import { hash2 } from "@vgpu/wgsl-std/hash";

struct Params {
  time: f32,
  aspect: f32,
  reveal: f32,
  pointer: vec2f,
  scroll: f32,   // 0..1: cuánto has bajado a través del Hero (descenso)
  fuego: f32,    // 0..1: comando `dragon` de la terminal
}
@group(0) @binding(0) var<uniform> params: Params;

const ASFALTO = vec3f(0.051, 0.051, 0.051);
const FUEGO = vec3f(1.0, 0.243, 0.118);
const ORO = vec3f(1.0, 0.722, 0.0);
const GLITCH = vec3f(0.224, 1.0, 0.078);

fn nube(p: vec2f, t: f32) -> f32 {
  let q = vec2f(
    fbmPerlin2d(p + vec2f(0.0, t * 0.10), 4, 2.0, 0.5),
    fbmPerlin2d(p + vec2f(5.2, 1.3 - t * 0.08), 4, 2.0, 0.5),
  );
  return fbmPerlin2d(p + 1.8 * q + vec2f(t * 0.05, 0.0), 5, 2.0, 0.5);
}

fn color(uv: vec2f, t: f32) -> vec3f {
  // Descenso: al bajar, la nube sube y se estira, como si la atravesaras.
  let bajada = params.scroll;
  var p = vec2f((uv.x - 0.5) * params.aspect, uv.y - 0.5 + bajada * 0.9) * (2.2 - bajada * 0.8);
  // El puntero abre la nube a su alrededor.
  let ptr = vec2f((params.pointer.x - 0.5) * params.aspect, params.pointer.y - 0.5) * 2.2;
  let d = length(p - ptr);
  p = p + (p - ptr) * 0.12 * exp(-d * d * 1.5);

  let n = nube(p, t) * 0.5 + 0.5;            // 0..1
  let densidad = smoothstep(0.38, 0.9, n) * (1.0 - bajada * 0.6);
  var c = mix(ASFALTO, FUEGO * 0.5, densidad);
  c = mix(c, ORO * 0.6, smoothstep(0.78, 0.97, n) * 0.5);
  // Brillo rojo y verde tenue en esquinas opuestas, como los degradados que había antes.
  c += FUEGO * 0.10 * exp(-length(uv - vec2f(0.15, 0.2)) * 3.0);
  // Modo dragón: la nube se enciende.
  c = mix(c, mix(FUEGO * 0.9, ORO, smoothstep(0.7, 0.95, n)) * (densidad + 0.15), params.fuego * 0.75);
  c += GLITCH * 0.035 * exp(-length(uv - vec2f(0.85, 0.75)) * 3.5);
  return c;
}

@fragment fn fs_main(@location(0) uv: vec2f) -> @location(0) vec4f {
  let t = params.time;
  let ruido = 1.0 - clamp(params.reveal, 0.0, 1.0);   // 1 = señal interferida

  // Bandas horizontales que desplazan la imagen.
  let banda = floor(uv.y * 48.0);
  let salto = step(0.86, hash2(vec2f(banda, floor(t * 14.0))).x);
  let desplazamiento = (hash2(vec2f(banda, t)).y - 0.5) * 0.12 * salto * ruido;
  let uvd = vec2f(uv.x + desplazamiento, uv.y);

  // Aberración cromática: cada canal se muestrea un poco corrido. Cuesta tres
  // muestras, así que solo se paga mientras hay interferencia.
  var c: vec3f;
  if (ruido > 0.001) {
    let ab = vec2f(0.012 * ruido, 0.0);
    c = vec3f(color(uvd + ab, t).r, color(uvd, t).g, color(uvd - ab, t).b);
  } else {
    c = color(uvd, t);
  }

  // Estática y pérdida de señal.
  let estatica = hash2(uv * 917.0 + vec2f(t * 61.0, t * 13.0)).x;
  c = mix(c, vec3f(estatica) * 0.35, ruido * 0.55);
  c *= mix(1.0, 0.35, ruido * step(0.93, hash2(vec2f(floor(t * 9.0), 3.0)).x));

  // Viñeta, más oscura del lado izquierdo, donde vive el texto del Hero.
  let v = smoothstep(1.25, 0.25, length((uv - vec2f(0.5)) * vec2f(1.2, 1.0)));
  c *= mix(0.45, 1.0, v) * mix(0.6, 1.0, smoothstep(0.1, 0.85, uv.x));

  return vec4f(c, 1.0);
}
