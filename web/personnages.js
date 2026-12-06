// claudebot characters — one body shape + one color, no mouth, two black "capsule" eyes.
// Each eye is a thick stroke with round caps along a quadratic curve: a short stroke is a round dot,
// a long one a stick, a bent one an arc. Expressions morph continuously (spring), the eyes blink,
// glance around and follow the pointer, and the body squashes / hops / bobs / breathes with the mood.
(() => {
const COULEURS = {
  noir: "#f2f1ee", bleu: "#4f8df7", violet: "#9a6bff", brun: "#b07a4a", orange: "#ff7a3d",
  turquoise: "#2ec4b0", magenta: "#f0559e", vert: "#43c463", jaune: "#f5c33b", rouge: "#f2545b",
};
const OMBRE = {
  noir: "#c9c7c1", bleu: "#2f6ad8", violet: "#7547e0", brun: "#8a5a32", orange: "#e0571b",
  turquoise: "#169c8b", magenta: "#cc347c", vert: "#2a9c49", jaune: "#d29d16", rouge: "#cf3239",
};
// The Xipirons squid (after the Xipirons logo), redrawn as a single simple silhouette in the 64×64 box.
const XIPIRON = "M32 8C40 8 46 14.5 46 26C46 33.5 45 39.8 43.6 44C47.2 46 51.4 46.5 54.4 44.5C56.4 43.2 58.5 45.2 57.3 47.4"
  + "C54.5 52.4 48.6 53.6 43.8 51.8C43.8 56.5 41.8 61 38.8 61C36.2 61 35 58.4 34.6 56C34 59 33.2 61.8 32 61.8"
  + "C30.8 61.8 30 59 29.4 56C29 58.4 27.8 61 25.2 61C22.2 61 20.2 56.5 20.2 51.8C15.4 53.6 9.5 52.4 6.7 47.4"
  + "C5.5 45.2 7.6 43.2 9.6 44.5C12.6 46.5 16.8 46 20.4 44C19 39.8 18 33.5 18 26C18 14.5 24 8 32 8Z";
const CORPS = {
  // simplified Xipirons squid: one solid silhouette, long mantle + rounded tentacles, the two outer ones curling up
  xipiron: c => `<path d="${XIPIRON}" fill="${c}"/>`,
  galet: c => `<path d="M33 7c14 0 25 9 25 24 0 16-11 27-26 27C17 58 6 48 6 33 6 17 18 7 33 7z" fill="${c}"/>`,
  goutte: c => `<path d="M32 5c6 10 23 20 23 35a23 23 0 0 1-46 0C9 25 26 15 32 5z" fill="${c}"/>`,
  nuage: c => `<g fill="${c}"><circle cx="22" cy="36" r="15"/><circle cx="42" cy="36" r="15"/><circle cx="32" cy="24" r="16"/><rect x="12" y="34" width="40" height="17" rx="8"/></g>`,
  etoile: c => `<path d="M32 9l6.6 14.2 15.4 1.9-11.3 10.7 2.9 15.3L32 43.6 18.4 51.1l2.9-15.3L10 25.1l15.4-1.9z" fill="${c}" stroke="${c}" stroke-width="9" stroke-linejoin="round"/>`,
  trefle: c => `<g fill="${c}"><circle cx="22" cy="23" r="13"/><circle cx="42" cy="23" r="13"/><circle cx="22" cy="42" r="13"/><circle cx="42" cy="42" r="13"/></g>`,
  maison: c => `<path d="M32 9 54 27v22a6 6 0 0 1-6 6H16a6 6 0 0 1-6-6V27z" fill="${c}" stroke="${c}" stroke-width="7" stroke-linejoin="round"/>`,
  coeur: c => `<path d="M32 55S7 41 7 23.5A12.5 12.5 0 0 1 32 17a12.5 12.5 0 0 1 25 6.5C57 41 32 55 32 55z" fill="${c}"/>`,
  fleur: c => `<g fill="${c}">${[0, 60, 120, 180, 240, 300].map(a => {
    const r = a * Math.PI / 180; return `<circle cx="${(32 + 15 * Math.cos(r)).toFixed(1)}" cy="${(33 + 15 * Math.sin(r)).toFixed(1)}" r="11"/>`;
  }).join("")}<circle cx="32" cy="33" r="15"/></g>`,
  bulle: c => `<path d="M14 10h36a8 8 0 0 1 8 8v24a8 8 0 0 1-8 8H30l-12 9v-9h-4a8 8 0 0 1-8-8V18a8 8 0 0 1 8-8z" fill="${c}" stroke="${c}" stroke-width="2" stroke-linejoin="round"/>`,
};
const YEUX_Y = { xipiron: 35, galet: 32, goutte: 38, nuage: 35, etoile: 32, trefle: 33, maison: 38, coeur: 30, fleur: 33, bulle: 29 };
const BAS = { xipiron: 61, galet: 58, goutte: 63, nuage: 51, etoile: 52, trefle: 55, maison: 55, coeur: 55, fleur: 59, bulle: 59 };
const YEUX_X = { xipiron: [26, 38] };       // eye centres (default 25 / 39)
const YEUX_ECHELLE = { xipiron: 0.86 };     // narrower body: slightly smaller eyes
const ENCRE = "#121214";
// Paramètres : fond (sombre / clair) and avatar palette (couleurs / sobres = Anthropic look: clay orange, warm greys, black).
// [light-background value, dark-background value]
const SOBRES = {
  noir: ["#141413", "#f0eee6"], orange: ["#d97757", "#d97757"], brun: ["#a9583e", "#c26a4a"], rouge: ["#c6613f", "#c6613f"],
  magenta: ["#e3967b", "#e3967b"], jaune: ["#ecc1aa", "#ecc1aa"], bleu: ["#3d3d3a", "#8a8984"], violet: ["#5e5d59", "#b0aea5"],
  turquoise: ["#87867f", "#6b6a65"], vert: ["#b0aea5", "#4a4945"],
};
const reglage = k => document.documentElement.dataset[k] || "";
function assombrir(hex, k = .82) {
  const n = parseInt(hex.slice(1), 16);
  const c = [n >> 16, (n >> 8) & 255, n & 255].map(v => Math.round(v * k).toString(16).padStart(2, "0"));
  return "#" + c.join("");
}
function clair(hex) {
  const n = parseInt(hex.slice(1), 16);
  return (.299 * (n >> 16) + .587 * ((n >> 8) & 255) + .114 * (n & 255)) / 255 > .45;
}
function teinte(couleur) {
  const fondClair = reglage("fond") === "clair";
  if (reglage("pictos") === "sobres") { const p = SOBRES[couleur] || SOBRES.violet; return p[fondClair ? 0 : 1]; }
  if (couleur === "noir" && fondClair) return "#26262a";  // the "noir" agent is drawn off-white on dark: black on white
  return COULEURS[couleur] || COULEURS.violet;
}
function ombre(couleur) {
  if (reglage("pictos") === "sobres" || (couleur === "noir" && reglage("fond") === "clair")) return assombrir(teinte(couleur));
  return OMBRE[couleur] || OMBRE.violet;
}

// ---------- eye shapes: [x0, y0, cx, cy, x1, y1, width] relative to the eye centre (left eye) ----------
const seg = (x0, y0, x1, y1, w) => [x0, y0, (x0 + x1) / 2, (y0 + y1) / 2, x1, y1, w];
const arc = (x0, y0, cx, cy, x1, y1, w) => [x0, y0, cx, cy, x1, y1, w];
const miroir = e => [-e[0], e[1], -e[2], e[3], -e[4], e[5], e[6]];
const paire = (g, d) => [g, d || miroir(g)];
const EXPR = {
  neutre: paire(seg(0, -4.4, 0, 4.4, 5.6)),            // stick
  rond: paire(seg(0, -0.01, 0, 0.01, 8)),              // round dot
  content: paire(arc(-3.7, 1.8, 0, -4.2, 3.7, 1.8, 3.4)), // happy arcs ^ ^
  surpris: paire(seg(0, -5, 0, 5, 7.6)),               // wide open
  triste: paire(arc(2, -3.6, 0, 0, -2, 3.6, 5.6)),     // sticks leaning, outer side down
  endormi: paire(arc(-3.8, -0.3, 0, 2.6, 3.8, -0.3, 2.8)),
  plisse: paire(seg(-3.3, 0, 3.3, 0, 4.4)),           // squinting, horizontal
  curieux: [seg(0, -4, 0, 4, 7.6), seg(0, -2, 0, 2, 5)], // one big, one small
  confus: [arc(1, -4, -3.4, 0, 1, 4, 3.2), arc(1, -4, -3.4, 0, 1, 4, 3.2)],
  inquiet: paire(arc(-0.9, -3.6, 0, 0, 0.9, 3.6, 6.2)),
};
// each mood is a little script of expressions the engine plays (with blinks between)
const SCENES = {
  neutre: [["neutre", 4.2], ["rond", 1.6], ["neutre", 5.5], ["curieux", 1.3]],
  content: [["content", 3]],
  occupe: [["plisse", 1.4], ["curieux", 1.2], ["neutre", 1], ["plisse", 1.1], ["rond", 0.8]],
  inquiet: [["inquiet", 1.6], ["surpris", 0.9], ["confus", 1.4]],
  triste: [["triste", 4]],
  endormi: [["endormi", 6]],
  surpris: [["surpris", 1.2], ["rond", 1.2]],
};

let n = 0;
function personnage(forme, couleur, taille = 44, humeur = "neutre", graine = "") {
  const c = teinte(couleur);
  const o = ombre(couleur);
  const encre = clair(c) ? ENCRE : "#f0eee6";  // dark body: light eyes
  const f = CORPS[forme] ? forme : "galet";
  const cle = (graine || forme + couleur) + ":" + taille;
  return `<svg class="perso" data-k="${cle}" data-h="${humeur || "neutre"}" data-f="${f}" viewBox="0 0 64 64" width="${taille}" height="${taille}" aria-hidden="true">
    <g class="corps"><g transform="translate(0 2)" opacity=".35">${CORPS[f](o)}</g>${CORPS[f](c)}
    <ellipse cx="22" cy="${YEUX_Y[f] - 13}" rx="6" ry="3.2" fill="#fff" opacity=".2" transform="rotate(-25 22 ${YEUX_Y[f] - 13})"/>
    <g class="yeux"><path class="oeil" fill="none" stroke="${encre}" stroke-linecap="round"/><path class="oeil" fill="none" stroke="${encre}" stroke-linecap="round"/></g></g></svg>`;
}

function humeurDe(b, extra = {}) {
  if (!b) return "neutre";
  if (extra.joie) return "content";
  if (b.attente) return "inquiet";
  if (b.occupe) return "occupe";
  if (b.erreur) return "triste";
  if (b.non_lus) return "content";
  if (b.activite && Date.now() - b.activite > 3 * 86400e3) return "endormi";
  return "neutre";
}

// ---------- animation engine ----------
const ETATS = new Map();   // key -> state (survives re-renders, so expressions keep morphing)
const souris = { x: -1e4, y: -1e4, t: 0 };
addEventListener("pointermove", e => { souris.x = e.clientX; souris.y = e.clientY; souris.t = performance.now(); }, { passive: true });
const calme = matchMedia("(prefers-reduced-motion: reduce)");
const hasard = k => { let h = 2166136261; for (const ch of k) { h ^= ch.charCodeAt(0); h = Math.imul(h, 16777619); } return (h >>> 0) / 4294967296; };
const copie = e => e.map(x => x.slice());

function etat(cle, humeur) {
  let s = ETATS.get(cle);
  if (!s) {
    const r = hasard(cle);
    const scene = SCENES[humeur] || SCENES.neutre;
    s = { yeux: copie(EXPR[scene[0][0]]), cible: scene[0][0], humeur, pas: 0, finPas: 0, phase: r * 10,
      clign: 0, prochainClign: 1 + r * 4, regard: [0, 0], regardCible: [0, 0], prochainRegard: 2 + r * 3,
      bond: 0, sq: [1, 1], lift: 0, tilt: 0 };
    ETATS.set(cle, s);
  }
  return s;
}

function chemin(cx, cy, e, lid) {
  // lid squeezes the eye vertically around its centre (blink)
  const y = v => cy + v * lid;
  return `M${(cx + e[0]).toFixed(2)} ${y(e[1]).toFixed(2)}Q${(cx + e[2]).toFixed(2)} ${y(e[3]).toFixed(2)} ${(cx + e[4]).toFixed(2)} ${y(e[5]).toFixed(2)}`;
}

let avant = performance.now();
function image(t) {
  const dt = Math.min(0.05, (t - avant) / 1000); avant = t;
  const sec = t / 1000;
  const vus = document.querySelectorAll("svg.perso");
  for (const svg of vus) {
    const cle = svg.dataset.k, humeur = svg.dataset.h || "neutre";
    const s = etat(cle, humeur);
    const scene = SCENES[humeur] || SCENES.neutre;
    // mood change: start its scene and give a little bounce
    if (s.humeur !== humeur) { s.humeur = humeur; s.pas = 0; s.finPas = sec + scene[0][1]; s.cible = scene[0][0]; s.bond = 1; s.prochainClign = sec + 0.05; }
    if (sec > s.finPas) { s.pas = (s.pas + 1) % scene.length; s.cible = scene[s.pas][0]; s.finPas = sec + scene[s.pas][1] * (0.75 + hasard(cle + s.pas) * 0.5); }
    // morph eyes toward the target expression (critically damped)
    const k = 1 - Math.exp(-dt * (calme.matches ? 60 : 11));
    const cible = EXPR[s.cible];
    for (let i = 0; i < 2; i++) for (let j = 0; j < 7; j++) s.yeux[i][j] += (cible[i][j] - s.yeux[i][j]) * k;
    // blink
    if (sec > s.prochainClign && humeur !== "endormi" && s.cible !== "content") { s.clign = 1; s.prochainClign = sec + 2.5 + hasard(cle + Math.floor(sec)) * 4.5; if (hasard(cle + "d" + Math.floor(sec)) < 0.2) s.prochainClign = sec + 0.32; }
    s.clign = Math.max(0, s.clign - dt / 0.16);
    const lid = s.clign > 0 ? Math.max(0.08, Math.abs(s.clign * 2 - 1)) : 1;
    // gaze: follow the pointer when it moved recently and is near, otherwise glance around
    const r = svg.getBoundingClientRect();
    if (!r.width) continue;
    const mx = souris.x - (r.left + r.width / 2), my = souris.y - (r.top + r.height / 2);
    const proche = t - souris.t < 4000 && Math.hypot(mx, my) < 420;
    if (proche) s.regardCible = [Math.max(-1, Math.min(1, mx / 160)) * 2.4, Math.max(-1, Math.min(1, my / 160)) * 1.8];
    else if (humeur === "occupe") s.regardCible = [Math.sin(sec * 2.6 + s.phase) * 2.2, -0.6];
    else if (sec > s.prochainRegard) {
      const h = hasard(cle + Math.floor(sec));
      s.regardCible = h < 0.45 ? [0, 0] : [(h - 0.7) * 6, (hasard(cle + "y" + Math.floor(sec)) - 0.5) * 2];
      s.prochainRegard = sec + 1.5 + h * 3.5;
    }
    if (humeur === "endormi") s.regardCible = [0, 1];
    const kg = 1 - Math.exp(-dt * 9);
    s.regard[0] += (s.regardCible[0] - s.regard[0]) * kg;
    s.regard[1] += (s.regardCible[1] - s.regard[1]) * kg;
    // body: squash / lift / tilt by mood
    let sx = 1, sy = 1, lift = 0, tilt = 0, dx = 0;
    const p = sec + s.phase;
    if (humeur === "content") { const c = (p % 2.6) / 2.6; if (c > 0.72) { const u = Math.sin((c - 0.72) / 0.28 * Math.PI); lift = -3.2 * u; sx = 1 - 0.05 * u; sy = 1 + 0.05 * u; } }
    if (humeur === "occupe") { lift = -1.1 * Math.abs(Math.sin(p * 3.2)); tilt = 2.6 * Math.sin(p * 1.6); }
    if (humeur === "endormi") { const u = (Math.sin(p * 1.4) + 1) / 2; sx = 1 + 0.035 * u; sy = 1 - 0.035 * u; }
    if (humeur === "triste") { lift = 1.4; sx = 1.03; sy = 0.97; tilt = -3; }
    if (humeur === "inquiet") { dx = Math.sin(p * 38) * 0.45; }
    if (s.bond > 0) { const u = Math.sin(s.bond * Math.PI); sx *= 1 + 0.08 * u; sy *= 1 - 0.08 * u; lift -= 2 * Math.sin((1 - s.bond) * Math.PI) * (s.bond < 0.6 ? 1 : 0); s.bond = Math.max(0, s.bond - dt / 0.45); }
    if (calme.matches) { sx = sy = 1; lift = tilt = dx = 0; }
    const bas = BAS[svg.dataset.f] || 58;
    const corps = svg.firstElementChild;
    corps.setAttribute("transform", `translate(${(32 + dx).toFixed(2)} ${(bas + lift).toFixed(2)}) rotate(${tilt.toFixed(2)}) scale(${sx.toFixed(3)} ${sy.toFixed(3)}) translate(-32 -${bas})`);
    const f = svg.dataset.f;
    const y = YEUX_Y[f] || 32, xs = YEUX_X[f] || [25, 39], ech = YEUX_ECHELLE[f] || 1;
    const yeux = corps.lastElementChild.children;
    for (let i = 0; i < 2; i++) {
      const e = ech === 1 ? s.yeux[i] : s.yeux[i].map(v => v * ech);
      yeux[i].setAttribute("d", chemin(xs[i] + s.regard[0] * ech, y + s.regard[1] * ech, e, lid));
      yeux[i].setAttribute("stroke-width", e[6].toFixed(2));
    }
  }
  requestAnimationFrame(image);
}
requestAnimationFrame(image);

window.Persos = { personnage, humeurDe, FORMES: Object.keys(CORPS), COULEURS: Object.keys(COULEURS), teinte };
})();
