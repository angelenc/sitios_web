/** Programas de la tarjeta gráfica para `escena.ts` (WebGL2, sin librerías). */

const CABEZA = `#version 300 es
precision highp float;
precision highp sampler2DShadow;
`;

/** Fondo del marco: el color vivo de cada capítulo (FONDOS en escena.ts). */
const PAPEL = `
uniform vec3 uClaro, uHondo;
vec3 papel(vec2 p) {
  float d = length((p - vec2(.42, .62)) * vec2(1., .85));
  return mix(uClaro, uHondo, smoothstep(.05, .95, d));
}`;

const RUIDO = `
float azar(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
float ruido(vec2 p) {
  vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f);
  return mix(mix(azar(i), azar(i + vec2(1, 0)), f.x), mix(azar(i + vec2(0, 1)), azar(i + 1.), f.x), f.y);
}`;

/**
 * La mano sobre la tela: cuánto se mueve hacia fuera un punto, en unidades de la prenda (0,5 = 250 mm). Tres dedos que hunden,
 * la tela que se junta delante al acariciar, un pellizco con pliegues en abanico y la onda que queda al soltar.
 */
const TOQUE = `
uniform vec3 uMano, uDir, uLado, uSale; uniform float uFuerza, uRapido, uAlza, uOla, uPulso, uGesto; uniform vec4 uCalma;
const float MANO = 1.7; // más grande que una mano real, para que el gesto se lea en la figura
float toque(vec3 b) {
  vec3 q = (b - uMano) / MANO; float u = dot(q, uDir), w = dot(q, uLado), z = dot(q, uSale);
  float d2 = u * u + w * w, d = sqrt(d2);
  if (d > .5) return 0.;
  float dedos = 0., giro = atan(w, u);
  for (int i = -1; i <= 1; i++) { vec2 c = vec2(u + abs(float(i)) * .012, w - float(i) * .043); dedos += exp(-dot(c, c) / .0008); }
  float h = -uFuerza * (.005 * min(dedos, 1.1) + .017 * exp(-d2 / .0075));
  // tirantez: pliegues largos que salen de donde se aprieta
  h += (uFuerza * .006 + uAlza * .011) * cos(giro * 5. + 1.) * exp(-d / .15) * smoothstep(.02, .11, d);
  float delante = smoothstep(0., .07, u) * exp(-max(u, 0.) / .1) * exp(-w * w / .012);
  h += uRapido * uFuerza * .02 * delante * (.65 + .35 * sin(u * 62. - uPulso * .5));
  h += uOla * .0085 * sin(d * 34. - uPulso) * exp(-d / .17) * smoothstep(.02, .1, d);
  h += uAlza * .062 * exp(-d2 / (.004 + d * .05));
  // alrededor del bordado (centro y cuánto se calma) la tela se mueve menos: el logo siempre se lee
  float calma = 1. - uCalma.w * (1. - smoothstep(.1, .34, length(b - uCalma.xyz)));
  return h * calma * uGesto * MANO * exp(-z * z / .02);
}
/* la tela se va un poco con los dedos */
vec3 arrastre(vec3 b) { vec3 q = (b - uMano) / MANO; return uDir * .03 * uRapido * uFuerza * exp(-dot(q, q) / .006); }
vec3 cuesta(vec3 b) {
  if (uFuerza + uAlza + uOla < .002) return vec3(0.);
  const float e = .003; float h = toque(b);
  return vec3(toque(b + vec3(e, 0, 0)) - h, toque(b + vec3(0, e, 0)) - h, toque(b + vec3(0, 0, e)) - h) / e;
}`;

/**
 * Sarga lisa y suave, copiada de la foto de referencia: trazos cortos que suben a la derecha a 33°, escalonados hilo por hilo.
 * `q` va en periodos de la diagonal, con la y hacia arriba. Da la luz del trazo, de 0 a 1.
 */
const LISA = `
float lisa(vec2 q) {
  float col = floor(q.x / .62), x = (col + .5) * .62;
  float f = q.y * .839 - mix(x, q.x, .55) * .545 + (azar(vec2(col, 3.)) - .5) * .1;
  float lomo = 1. - abs(2. * fract(f) - 1.);
  float hilo = 1. - .22 * smoothstep(.3, .5, abs(q.x / .62 - col - .5));
  return smoothstep(.2, .82, lomo) * hilo * (.62 + .55 * azar(vec2(col, floor(f)))) * (.88 + .24 * ruido(vec2(col * .8, q.y * .12)));
}`;

export const FONDO_V = `${CABEZA}
out vec2 vP;
void main() { vP = vec2((gl_VertexID << 1) & 2, gl_VertexID & 2); gl_Position = vec4(vP * 2. - 1., .9999, 1.); }`;

export const FONDO_F = `${CABEZA}
in vec2 vP; out vec4 color;
${PAPEL}
void main() { color = vec4(papel(vP), 1.); }`;

/* ---------- piezas de la prenda ---------- */

export const PIEZA_V = `${CABEZA}
layout(location = 0) in vec3 aPos;
layout(location = 1) in vec3 aNormal;
layout(location = 2) in vec2 aUv;
layout(location = 3) in vec3 aDato;
uniform mat4 uVista, uSol; uniform vec3 uMueve; uniform float uHondura, uOnda, uFase;
${TOQUE}
out vec2 vUv; out vec3 vN, vM, vBase, vDato; out vec4 vSol;
void main() {
  vec3 p = aPos + uSale * toque(aPos) + arrastre(aPos);
  float a = p.x * 8. + uFase * 1.1, b = p.y * 6.5 + uFase * .9;
  p.z = p.z * uHondura + uOnda * (sin(a) + sin(b) * .8);
  p += uMueve;
  vec3 n = vec3(aNormal.xy * uHondura, aNormal.z);
  n.xy -= n.z * uOnda * vec2(8. * cos(a), 5.2 * cos(b));
  vN = normalize(n); vUv = aUv; vDato = aDato; vBase = aPos; vM = p;
  vSol = uSol * vec4(p + vN * .006, 1.);
  gl_Position = uVista * vec4(p, 1.);
}`;

/** Sarga de algodón mate: difusa suave, reflejo ancho y brillo de fibra a contraluz, que es lo que dibuja los pliegues en negro. */
export const PIEZA_F = `${CABEZA}
in vec2 vUv; in vec3 vN, vM, vBase, vDato; in vec4 vSol;
uniform sampler2DShadow uSombra;
uniform vec3 uLuz, uOjo, uTono; uniform vec2 uMarco;
uniform float uFirme, uApagar, uSuave;
out vec4 color;
${PAPEL}${RUIDO}${LISA}${TOQUE}
const float FIBRA = .5;
float sombra() {
  vec3 p = vSol.xyz / vSol.w * .5 + .5;
  if (p.x < 0. || p.x > 1. || p.y < 0. || p.y > 1.) return 1.;
  float s = 0.;
  for (int i = -2; i <= 2; i++) for (int j = -2; j <= 2; j++)
    s += texture(uSombra, vec3(p.xy + vec2(i, j) * uSuave, p.z - .0035));
  return s / 25.;
}
void main() {
  float fuera = step(.5, vDato.z);
  vec3 tono = uTono, n = normalize(vN), v = normalize(uOjo - vM);
  vec3 g = cuesta(vBase);
  n = normalize(n - (g - n * dot(g, n)) * mix(-1., 1., fuera));
  float hueco = mix(.4, 1.3, smoothstep(.1, .85, vDato.y)) * mix(.7, 1., fuera);
  {
    // la diagonal de la sarga se ve al acercarse y se funde antes de hacerse ruido
    vec2 q = vec2(vUv.x, -vUv.y) / 3.2;
    float ver = (1. - smoothstep(.3, .8, length(fwidth(q)))) * (1. - uFirme);
    if (ver > 0.) tono *= mix(1., .5 + 1.15 * lisa(q), ver);
    if (uFirme > .5) {
      // acanalado del cuello: canales a lo alto de la banda
      float r = vUv.x / 3.2, ve = 1. - smoothstep(.25, .6, fwidth(r));
      tono *= mix(1., .62 + .6 * smoothstep(.05, .5, abs(fract(r) - .5)), ve);
      vec3 lado = normalize(cross(vec3(0., 1., 0.), n) + 1e-4);
      n = normalize(n + lado * sin(fract(r) * 6.2832) * .32 * ve);
    }
    // costuras del mismo color: un surco en la unión y un pespunte a 5 mm
    float aa = fwidth(vDato.x) + .3;
    tono *= 1. - .22 * (1. - smoothstep(.2, 1.2 + aa, vDato.x));
    float hebra = smoothstep(.3, .42, abs(fract((vUv.x + vUv.y) / 3.) - .5)) * (1. - smoothstep(.12, .4, fwidth(vUv.x + vUv.y) / 3.));
    tono *= 1. - (.13 - .1 * hebra) * (1. - smoothstep(.3, .3 + aa, abs(vDato.x - 5.))) * (1. - smoothstep(1.1, 2.8, aa));
  }
  // algodón: motas de fibra y un hilo algo disparejo, no un negro de plástico
  float mota = (ruido(vUv * .55) - .5) * .1 + (ruido(vUv * vec2(.9, .06)) - .5) * .1;
  tono *= 1. + mota;
  vec3 base = pow(tono, vec3(2.2));
  float rug = mix(.78, .72, uFirme);
  float s = mix(1., sombra(), .74), nl = dot(n, uLuz), nv = max(dot(n, v), .001);
  vec3 m = normalize(uLuz + v); float nm = max(dot(n, m), 0.), l = max(nl, 0.);
  float difusa = max((nl + .2) / 1.2, 0.) * s;
  float cielo = .5 + .5 * n.y;
  vec3 c = base * hueco * (mix(vec3(.27, .26, .255), vec3(.4, .41, .43), cielo) + vec3(.6, .59, .57) * difusa);
  float a2 = rug * rug * rug * rug, d = nm * nm * (a2 - 1.) + 1.;
  c += .04 * a2 / (3.1416 * d * d) * l * s * .5;
  float fina = pow(1. - nm * nm, 1.1) / (4. * (l + nv - l * nv) + .05);
  c += FIBRA * mix(base, vec3(.6), .3) * (fina * l * s * .5 + pow(1. - nv, 3.) * .34 * hueco);
  color = vec4(mix(pow(c, vec3(1. / 2.2)), papel(gl_FragCoord.xy / uMarco), uApagar * .86), 1.);
}`;

export const SOMBRA_F = `${CABEZA}
void main() {}`;

/* ---------- tela ampliada ---------- */

export const TELA_V = `${CABEZA}
uniform mat4 uVista;
out vec2 vP;
void main() { vP = (vec2(gl_VertexID & 1, gl_VertexID >> 1) * 2. - 1.) * 14.; gl_Position = uVista * vec4(vP, 0., 1.); }`;

/**
 * Tres tejidos como relieve: `relieve` da la altura y qué hilo está arriba; la luz, la sombra entre hilos y la fibra salen de ahí.
 * vP está en unidades del bordado (el logo mide 2).
 */
export const TELA_F = `${CABEZA}
in vec2 vP;
uniform vec3 uLuz, uOjo; uniform vec2 uMarco;
uniform float uDensidad, uDe, uA, uCambio, uUrdimbre, uTrama, uApagar, uFundir;
out vec4 color;
uniform float uEscala, uFluye, uReloj; uniform vec2 uCentro;
${PAPEL}${RUIDO}${LISA}${TOQUE}
const float PI = 3.14159265;
struct Hilo { float h; float cual; float largo; float ancho; float id; };

Hilo oxford(vec2 p) {
  p += .045 * vec2(sin(p.y * 1.3 + p.x * .7), sin(p.x * 1.1 - p.y * .6));
  vec2 c = floor(p), f = fract(p) - .5;
  // urdimbre: hilos en pares que corren a lo largo
  float lado = f.x < 0. ? -1. : 1., r = .245, dx = f.x - lado * .245;
  float zu = .3 * cos(PI * (p.y - .5) + PI * c.x);
  float u = abs(dx) < r ? zu + sqrt(r * r - dx * dx) * 1.25 : -2.;
  // trama: un hilo más grueso que los cruza
  float rt = .47, zt = -.3 * cos(PI * (p.x - .5) + PI * c.y);
  float t = abs(f.y) < rt ? zt + sqrt(rt * rt - f.y * f.y) * .95 : -2.;
  if (max(u, t) < -1.) return Hilo(-.62, 2., 0., 0., 0.);
  if (u > t) return Hilo(u, 0., p.y, dx / r, c.x * 2. + lado);
  return Hilo(t, 1., p.x, f.y / rt, c.y + 71.);
}
/* punto: columnas de mallas en V */
Hilo malla(vec2 p, float inclina) {
  float col = floor(p.x); vec2 f = vec2(fract(p.x) - .5, p.y);
  float lado = f.x < 0. ? -1. : 1., ax = abs(f.x);
  float y = f.y - ax * inclina, fila = floor(y), t = fract(y) - .5;
  float pierna = (ax - .25) / .25;
  float perfil = max(0., 1. - t * t * 4.3) * max(0., 1. - pierna * pierna * .8);
  return Hilo(sqrt(perfil) * .42, 0., ax * lado * 2. + y * .3, t * 2., col * 3. + fila * 17. + lado);
}
/* 1 en el acercamiento a la tela; 0 bajo el bordado, que lleva el relieve suave de antes */
float cerca() { return 1. - smoothstep(1., 1.4, uDensidad); }
/* distancia al centro de la celdilla más cercana, alternadas: de cerca son hoyitos ovalados y pequeños */
float celda(vec2 p) {
  vec2 q = p / vec2(4., 4.8);
  vec2 a = abs(fract(q) - .5), b = abs(fract(q + .5) - .5);
  vec2 forma = mix(vec2(1., 1.1), vec2(2.1, .95), cerca());
  return min(length(a * forma), length(b * forma));
}
Hilo pique(vec2 p) {
  Hilo m = malla(p * vec2(2., 2.5), 1.15);
  float d = celda(p);
  // tela lisa y mate: la malla apenas se nota y el hoyito tiene el borde marcado
  m.h = mix(m.h * .5 + smoothstep(.1, .46, d) * .7 - .22, m.h * .08 + smoothstep(.12, .34, d) * .55 + smoothstep(.3, .55, d) * .14 - .28, cerca());
  m.ancho *= 1. - .6 * cerca();
  return m;
}
Hilo dryfit(vec2 p) {
  Hilo m = malla(p * vec2(1.35, 1.5), .75);
  vec2 q = p / vec2(4. / 1.35, 5. / 1.5); q.x += .5 * mod(floor(q.y), 2.);
  float poro = 1. - smoothstep(.07, .17, length((fract(q) - .5) * vec2(1., 1.12)));
  m.h = m.h * .55 - poro * .6;
  if (poro > .75) m.cual = 2.;
  return m;
}
float escala(float k) { return k < .5 ? 66. : k < 1.5 ? 26. : 50.; }
Hilo tela(vec2 p, float k) {
  if (k < .5) return pique(p);
  if (k < 1.5) return oxford(p);
  return dryfit(p);
}

/* caída de la tela en pliegues anchos: fase de la onda. Vale 0 en la celdilla que señala la etiqueta */
const vec2 CAIDA = vec2(.83, .56);
float pliegue(vec2 b) { vec2 o = vec2(2., 2.4) / 66.; return dot(b - o, CAIDA) * 30. + (ruido(b * 8. + 3.) - ruido(o * 8. + 3.)) * 2.4; }

/* punto del plano en la medida de la mano, que siempre ocupa lo mismo del cuadro */
vec3 aMano(vec2 p) { return vec3((p - uCentro) / uEscala, 0.); }
/* inclinación de la tela: lo que hace la mano y unos pliegues anchos que pasan despacio */
vec2 relieve(vec2 p, out float hondo) {
  vec3 b = aMano(p); vec2 g = cuesta(b).xy;
  hondo = toque(b);
  float o = dot(b.xy, vec2(.83, .56)) * 9. + ruido(b.xy * 2.6 + uReloj * .12) * 3.4 - uReloj * .55;
  hondo += uFluye * .012 * sin(o);
  return g + uFluye * .3 * cos(o) * vec2(.83, .56);
}

/* cuánto avanza la tela de un pixel al siguiente. Se mide una vez en main: medirlo dentro del ciclo obligaba al
   compilador a copiar entero cada tejido, y preparar este efecto tardaba más de 4 s */
vec2 porX, porY;
const float T = 1. / 118.; // periodo de la diagonal
vec3 pintarSarga(vec2 base, vec2 g, float hondo) {
  vec2 q = base / T;
  float px = length(abs(porX) + abs(porY)) / T, lejos = smoothstep(.28, .75, px);
  float l = mix(lisa(q), .42, lejos);
  float d = max(.05, px * .5), fino = (1. - lejos) * .16;
  vec3 n = normalize(vec3((l - lisa(q + vec2(d, 0))) * fino / d - g.x, (l - lisa(q + vec2(0, d))) * fino / d - g.y, 1.));
  // pelusa corta: solo de muy cerca, para que se sienta suave
  float cerca = 1. - smoothstep(.03, .12, px);
  l *= 1. + cerca * (ruido(q * vec2(5., 16.)) * .5 + ruido(q * vec2(11., 34.)) * .3 - .4) * .55;
  float cual = smoothstep(.3, .5, l);
  vec3 c = mix(vec3(.05, .052, .058), vec3(.25, .254, .266), l);
  vec3 v = normalize(uOjo - vec3(base, 0.)), m = normalize(uLuz + v);
  float dif = max(dot(n, uLuz), 0.), nm = max(dot(n, m), 0.);
  vec3 r = c * (.42 + 1.02 * dif) * clamp(1. + hondo * 5., .6, 1.25);
  r += vec3(.9, .95, 1.) * (.075 * pow(nm, 7.) + .05 * pow(1. - max(dot(n, v), 0.), 3.)) * (.55 + .6 * l);
  float ap = mix(uTrama, uUrdimbre, cual);
  return mix(r, papel(gl_FragCoord.xy / uMarco) * .92, ap * .72);
}

vec3 pintar(vec2 base, float k) {
  float hundido; vec2 g = relieve(base, hundido);
  base -= arrastre(aMano(base)).xy * uEscala + g * hundido * uEscala * .2;
  if (k > 2.5) return pintarSarga(base, g, hundido);
  bool cruzada = k > .5 && k < 1.5;
  float e = escala(k) * uDensidad; vec2 p = base * e;
  float px = max(length(porX), length(porY)) * e;
  float cae = k < .5 ? cerca() * (1. - smoothstep(.07, .18, px)) : 0., onda = 0.;
  if (cae > 0.) {
    onda = pliegue(base);
    p += CAIDA * sin(onda) * .45 * cae; // en las laderas los hoyitos se ven más juntos
  }
  float lejos = smoothstep(.22, .85, px);
  Hilo o = tela(p, k);
  float d = max(.02, px * .6);
  vec3 n = normalize(vec3(o.h - tela(p + vec2(d, 0), k).h, o.h - tela(p + vec2(0, d), k).h, d * 1.05));
  if (o.cual < 1.5) {
    // torcido del hilo y fibras sueltas, solo de cerca
    float fino = 1. - smoothstep(.02, .12, px);
    float torcido = sin((o.largo * 5.5 + o.ancho * 1.1) * PI * 2.) * .16;
    vec2 hebra = vec2(o.largo * 4. + o.ancho * 1.6, o.ancho * 11. + o.id * 13.);
    float fibra = ruido(hebra) * .6 + ruido(hebra * vec2(2.3, 2.7)) * .4 - .5;
    vec2 eje = o.cual < .5 ? vec2(1, 0) : vec2(0, 1);
    n = normalize(n + vec3(eje * (torcido + fibra * .5) * (k < .5 ? 1. - .6 * cerca() : 1.) + eje.yx * torcido * .6, 0.) * fino);
  }
  n = normalize(mix(n, vec3(0, 0, 1), lejos * .92));
  if (cae > 0.) n = normalize(n + vec3(CAIDA * sin(onda) * .5 * cae, 0.));
  n = normalize(n - vec3(g, 0.) * .9);
  // sombra que unos hilos echan sobre otros
  float s = 1.;
  if (lejos < .9) for (int i = 1; i <= 5; i++) {
    float r = float(i) * .13;
    float tapa = tela(p + uLuz.xy / uLuz.z * r * .8, k).h - (o.h + r * .72);
    s = min(s, 1. - smoothstep(0., .22, tapa) * .62);
  }
  vec3 c;
  if (k < .5) c = vec3(.02, .5, .6) * mix(mix(.55, 1.35, mix(smoothstep(.1, .42, celda(p)), .55, lejos)), mix(.5, 1.02, mix(smoothstep(.13, .31, celda(p)), .8, lejos)), cerca());
  else if (k < 1.5) c = o.cual < .5 ? vec3(.1, .33, .78) : vec3(.74, .83, .96);
  else c = vec3(.97, .35, .22);
  if (o.cual > 1.5) c = k < 1.5 ? vec3(.12, .16, .25) : c * .5;
  c *= (1. + (azar(vec2(o.id, k)) - .5) * .1 * (1. - lejos)) * (1. - .34 * pow(abs(o.ancho), 2.5) * (1. - lejos));
  if (k > .5 && k < 1.5) c = mix(c, vec3(.32, .5, .86), lejos);
  float hondo = mix(smoothstep(-.7, .35, o.h) * .5 + .5, .93, lejos);
  hondo *= clamp(1. + hundido * 5., .6, 1.25);
  hondo *= mix(1., .5 + .68 * smoothstep(-1., .75, cos(onda)), cae); // el valle del pliegue queda en sombra
  vec3 v = normalize(uOjo - vec3(base, 0.)), m = normalize(uLuz + v);
  float dif = max(dot(n, uLuz), 0.);
  // algodón cruzado: luz repartida, o los hilos claros parecen de metal
  if (cruzada) { dif = mix(dif, .62, .78); hondo = mix(hondo, 1., .2); }
  float brillo = pow(max(dot(n, m), 0.), k > 1.5 ? 34. : 14.) * (k > 1.5 ? .3 : k < .5 ? mix(.05, .025, cerca()) : .015) * s;
  // canto claro de las fibras a contraluz
  float pelusa = pow(1. - max(dot(n, v), 0.), 3.) * (k > .5 && k < 1.5 ? .05 : .22) * (1. - lejos);
  vec3 r = c * hondo * (vec3(.36, .35, .39) + vec3(.92, .89, .84) * dif * s) + brillo + pelusa * c;
  if (cruzada) {
    // señalar «urdimbre» o «trama» deja encendido solo ese hilo
    float ap = o.cual < .5 ? uTrama : o.cual < 1.5 ? uUrdimbre : max(uTrama, uUrdimbre);
    r = mix(r, papel(gl_FragCoord.xy / uMarco) * (.82 + .18 * dif), ap * .8);
  }
  return r;
}
void main() {
  // la tela nueva entra en diagonal, con el borde irregular
  float frente = uCambio * 1.5 - .25;
  vec2 q = gl_FragCoord.xy / uMarco;
  float w = uCambio >= 1. ? 1. : smoothstep(.06, -.06, (q.x + 1. - q.y) * .5 + (ruido(q * 9.) - .5) * .16 - frente);
  porX = dFdx(vP); porY = dFdy(vP);
  vec3 c = vec3(0.);
  for (int i = 0; i < 2; i++) {
    float parte = i == 0 ? 1. - w : w;
    if (parte > 0.) c += parte * pintar(vP, i == 0 ? uDe : uA);
  }
  c += c * w * (1. - w) * 1.4;
  // caída de luz hacia las esquinas
  c *= 1.06 - .4 * dot(q - vec2(.42, .6), q - vec2(.42, .6));
  color = vec4(mix(c, papel(q), uApagar * .78), uFundir);
}`;

/* ---------- puntadas ---------- */

export const PUNTADA_V = `${CABEZA}
layout(location = 0) in vec3 aDe;
layout(location = 1) in vec3 aHasta;
layout(location = 2) in float aColor;
uniform mat4 uVista; uniform vec3 uNormal; uniform float uGrueso, uCorrida, uUltima, uDelante;
${TOQUE}
out vec2 vQ; out vec3 vT, vB, vM, vNor; out float vLargo, vColor, vId;
void main() {
  vec2 q = vec2(gl_VertexID & 1, gl_VertexID >> 1);
  vec3 hasta = aHasta;
  if (float(gl_InstanceID) == floor(uUltima)) hasta = mix(aDe, aHasta, max(fract(uUltima), .02));
  // la puntada va cosida: se mueve y se inclina con la tela que tiene debajo
  vec3 de = aDe + uSale * toque(aDe) + arrastre(aDe), g = cuesta((aDe + hasta) * .5);
  hasta += uSale * toque(hasta) + arrastre(hasta);
  vNor = normalize(uNormal - g + uNormal * dot(g, uNormal));
  vec3 d = hasta - de; float l = max(length(d), 1e-5);
  vT = d / l; vB = normalize(cross(vNor, vT));
  vec3 p = mix(de - vT * uGrueso * .95, hasta + vT * uGrueso * .95, q.x) + vB * (q.y * 2. - 1.) * uGrueso * (uCorrida > 0. ? 1.7 : 1.);
  // las de encima quedan un pelo más altas para que no parpadeen
  p += vNor * (uCorrida > 0. ? .0 : uGrueso * (.5 + float(gl_InstanceID % 2) * .12));
  if (uCorrida > 0.) p += (vec3(.55, -.8, 0.)) * uGrueso * 1.1;
  vQ = vec2(q.x, q.y * 2. - 1.); vLargo = l / uGrueso; vColor = aColor; vId = float(gl_InstanceID); vM = p;
  gl_Position = uVista * vec4(p, 1.);
  gl_Position.z -= uDelante * gl_Position.w; // la malla redondea los pliegues: sin esto la tela asoma entre las puntadas
}`;

export const PUNTADA_F = `${CABEZA}
in vec2 vQ; in vec3 vT, vB, vM, vNor; in float vLargo, vColor, vId;
uniform vec3 uLuz, uOjo; uniform vec2 uMarco; uniform float uCorrida, uFundir, uApagar, uClaridad;
out vec4 color;
${PAPEL}${RUIDO}
void main() {
  float t = vQ.x * (vLargo + 1.9) - .95;                         // a lo largo, en gruesos de hilo
  float fin = max(max(-t, t - vLargo), 0.);
  float r = length(vec2(vQ.y, fin * 1.8));
  if (uCorrida > 0.) { color = vec4(.07, .1, .18, (1. - smoothstep(.15, 1., r)) * .34 * uFundir); return; }
  // de lejos el hilo mide menos de un pixel: ahí cuenta como superficie llena
  float aa = fwidth(r) + .01, lejos = smoothstep(.5, 1.3, aa), a = mix(1. - smoothstep(1. - aa, 1., r), .9, lejos);
  if (a < .02) discard;
  float alto = sqrt(max(0., 1. - vQ.y * vQ.y));
  // hundimiento en las puntas: ahí el hilo entra en la tela
  float punta = smoothstep(-.3, 1.1, min(t + .95, vLargo + .95 - t));
  float baja = (1. - punta) * (t < vLargo * .5 ? -1. : 1.);
  float cerca = 1. - smoothstep(.12, .5, fwidth(t));
  float torcido = sin((t * 1.15 + vQ.y * .8) * 6.2832) * cerca;
  float fibra = (ruido(vec2(t * 1.7 + vQ.y * 5., vQ.y * 11. + vId * 7.)) - .5) * cerca;
  vec3 n = normalize(vNor * alto + vB * (vQ.y + torcido * .2 + fibra * .5) + vT * (baja * .55 + torcido * .16));
  vec3 base = vColor < .5 ? vec3(.97, .965, .95) : vec3(.12, .74, .98);
  base *= .96 + .08 * azar(vec2(vId, 3.));
  vec3 v = normalize(uOjo - vM);
  float dif = max(dot(n, uLuz), 0.);
  // brillo de hilo: depende de hacia dónde corre (Kajiya-Kay)
  vec3 m = normalize(uLuz + v); float tm = dot(normalize(vT + vNor * (torcido * .1 - baja * .3)), m);
  float seda = pow(sqrt(max(0., 1. - tm * tm)), 42.) * alto;
  vec3 c = base * (vec3(.34, .33, .37) + vec3(.6, .585, .55) * dif) * mix(.42, 1., mix(alto, .8, lejos)) * mix(.5, 1., mix(punta, 1., lejos)) * uClaridad * (1. + .22 * lejos) + seda * .24;
  color = vec4(mix(c, papel(gl_FragCoord.xy / uMarco), uApagar * .78), a * uFundir);
}`;

/* ---------- aguja e hilo suelto: un trazo entre dos puntos del espacio ---------- */

export const TRAZO_V = `${CABEZA}
uniform mat4 uVista; uniform vec3 uDe, uHasta; uniform float uAncho, uAspecto;
out vec2 vQ;
void main() {
  vec2 q = vec2(gl_VertexID & 1, gl_VertexID >> 1);
  vec4 a = uVista * vec4(uDe, 1.), b = uVista * vec4(uHasta, 1.);
  vec2 d = (b.xy / b.w - a.xy / a.w) * vec2(uAspecto, 1.); d = normalize(d + 1e-6);
  vec4 p = mix(a, b, q.x); p.xy += vec2(-d.y / uAspecto, d.x) * (q.y * 2. - 1.) * uAncho;
  vQ = vec2(q.x, q.y * 2. - 1.); gl_Position = p;
}`;

export const TRAZO_F = `${CABEZA}
in vec2 vQ; uniform float uMetal, uFundir; out vec4 color;
void main() {
  float filo = uMetal > .5 ? min(smoothstep(0., .22, vQ.x) * .85 + .15, sqrt(max(0., 1. - pow(max(0., vQ.x - .97) / .03, 2.)))) + .001 : 1.;
  float y = vQ.y / filo, aa = fwidth(y);
  float a = 1. - smoothstep(1. - aa, 1. + aa * .2, abs(y));
  if (uMetal > .5) {
    float banda = .42 + .5 * exp(-pow((y + .35) * 3.2, 2.)) + .22 * exp(-pow((y - .55) * 5., 2.)) - .16 * smoothstep(.6, 1., abs(y));
    vec3 c = vec3(.93, .95, 1.) * banda;
    float ojo = (1. - smoothstep(.35, .5, abs(y))) * smoothstep(.11, .125, vQ.x) * (1. - smoothstep(.175, .19, vQ.x));
    color = vec4(mix(c, vec3(.16, .12, .14), ojo), a * uFundir);
  } else color = vec4(vec3(.975, .95, .9) * (.62 + .4 * sqrt(max(0., 1. - y * y))), a * uFundir);
}`;
