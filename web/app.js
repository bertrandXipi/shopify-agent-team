// claudebot UI: bots on the left, one conversation on the right, one input bar.
// Threads, replies, reactions, bookmarks, pins, multi-step choices, media viewer, Max usage, native bridge.
const $ = s => document.querySelector(s);
const P = window.Persos;
const NATIF = !!(window.webkit && window.webkit.messageHandlers && window.webkit.messageHandlers.claudebot);
const natif = msg => { if (NATIF) window.webkit.messageHandlers.claudebot.postMessage(msg); };
const etat = {
  bots: [], courant: null, messages: [], approbations: {}, annotations: {}, occupe: false, filEnCours: null,
  live: "", liveFil: "", reflexion: false, pieces: [], reponseA: null, fil: null, joie: {},
};
let memoire = {};
try { memoire = JSON.parse(localStorage.getItem("claudebot") || "{}"); } catch (e) { memoire = {}; }
const garder = () => { try { localStorage.setItem("claudebot", JSON.stringify(memoire)); } catch (e) { /* private mode */ } };

// Inside the Shopify admin, every call carries an App Bridge session token (verified by the server).
const jeton = async () => { try { return window.shopify && shopify.idToken ? await shopify.idToken() : ""; } catch (e) { return ""; } };
const api = async (chemin, corps) => {
  const t = await jeton(), h = t ? { Authorization: "Bearer " + t } : {};
  const r = await fetch(chemin, corps === undefined ? { headers: h } : { method: "POST", headers: { ...h, "Content-Type": "application/json" }, body: JSON.stringify(corps) });
  const j = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(j.erreur || r.statusText);
  return j;
};
const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const toast = t => { const e = $("#toast"); e.textContent = t; e.hidden = false; clearTimeout(toast.h); toast.h = setTimeout(() => e.hidden = true, 2200); };
const heure = t => new Date(t).toLocaleTimeString("fr-FR", { hour: "2-digit", minute: "2-digit" });
const perso = (b, taille, extra) => b ? P.personnage(b.forme, b.couleur, taille, P.humeurDe(b, extra || { joie: etat.joie[b.id] > Date.now() }), b.id) : "";

// ---------- tiny markdown ----------
const FICHIER = /(^|[\s(«"'`])((?:\/Users\/[^\s)»"'`<]+|~\/Sites\/[^\s)»"'`<]+)\.(png|jpe?g|gif|webp|svg|pdf))(?=[\s)»"'`.,;:!?]|$)/gi;
function urlFichier(chemin) { return "/api/fichier?chemin=" + encodeURIComponent(chemin.replace(/^~\//, "~/")); }
function inline(s) {
  return s
    .replace(/`([^`]+)`/g, (_, c) => `<code>${c}</code>`)
    .replace(/\*\*([^*]+)\*\*/g, "<strong>$1</strong>")
    .replace(/(^|[^*\w])\*([^*\n]+)\*/g, "$1<em>$2</em>")
    .replace(/\[([^\]]+)\]\((https?:\/\/[^)\s]+|\/[^)\s]*)\)/g, '<a href="$2" target="_blank" rel="noopener">$1</a>')
    .replace(/(^|[\s(])(https?:\/\/[^\s<)]+)/g, '$1<a href="$2" target="_blank" rel="noopener">$2</a>');
}
function markdown(src) {
  const blocs = [];
  src = esc(src).replace(/```(\w*)\n?([\s\S]*?)```/g, (_, l, c) => { blocs.push(`<pre><code>${c.replace(/\n$/, "")}</code></pre>`); return `\u0000${blocs.length - 1}\u0000`; });
  const out = []; let liste = null, para = [], table = [];
  const fermer = () => {
    if (para.length) { out.push(`<p>${inline(para.join("<br>"))}</p>`); para = []; }
    if (liste) { out.push(`<${liste.t}>${liste.items.map(i => `<li>${inline(i)}</li>`).join("")}</${liste.t}>`); liste = null; }
    if (table.length) {
      const lignes = table.filter(l => !/^\|?\s*:?-{2,}/.test(l)).map(l => l.replace(/^\||\|$/g, "").split("|").map(c => inline(c.trim())));
      out.push(`<table>${lignes.map((l, i) => `<tr>${l.map(c => i ? `<td>${c}</td>` : `<th>${c}</th>`).join("")}</tr>`).join("")}</table>`); table = [];
    }
  };
  for (const l of src.split("\n")) {
    let m;
    if (/^\u0000\d+\u0000$/.test(l.trim())) { fermer(); out.push(l.trim()); continue; }
    if (!l.trim()) { fermer(); continue; }
    if (/^\s*\|.*\|\s*$/.test(l)) { if (para.length || liste) { const t = table; table = []; fermer(); table = t; } table.push(l.trim()); continue; }
    if ((m = l.match(/^(#{1,4})\s+(.*)/))) { fermer(); out.push(`<h${m[1].length + 1}>${inline(m[2])}</h${m[1].length + 1}>`); continue; }
    if ((m = l.match(/^\s*[-*•]\s+(.*)/))) { if (para.length || (liste && liste.t !== "ul")) fermer(); liste = liste || { t: "ul", items: [] }; liste.items.push(m[1]); continue; }
    if ((m = l.match(/^\s*\d+[.)]\s+(.*)/))) { if (para.length || (liste && liste.t !== "ol")) fermer(); liste = liste || { t: "ol", items: [] }; liste.items.push(m[1]); continue; }
    if ((m = l.match(/^&gt;\s?(.*)/))) { fermer(); out.push(`<blockquote>${inline(m[1])}</blockquote>`); continue; }
    if (liste) { liste.items[liste.items.length - 1] += " " + l.trim(); continue; }
    if (table.length) fermer();
    para.push(l);
  }
  fermer();
  return out.join("").replace(/\u0000(\d+)\u0000/g, (_, i) => blocs[+i]);
}
// images and PDFs named in a message: uploaded files and files under ~/Sites
function medias(texte) {
  const vus = new Set(), out = [];
  for (const m of texte.matchAll(/(\/api\/bots\/[a-z0-9-]+\/fichiers\/[^\s)]+\.(png|jpe?g|gif|webp|pdf))/gi)) vus.add(m[1]);
  for (const m of texte.matchAll(FICHIER)) vus.add(urlFichier(m[2]));
  for (const u of vus) {
    const nom = decodeURIComponent(u.split(/[/=]/).pop()).split("/").pop();
    if (/\.pdf$/i.test(u)) out.push(`<button class="fichier-chip" data-voir="${esc(u)}" data-type="pdf"><svg viewBox="0 0 24 24"><path d="M7 3h7l5 5v13H7zM14 3v5h5"/></svg>${esc(nom)}</button>`);
    else out.push(`<img class="joint" src="${esc(u)}" alt="${esc(nom)}" data-voir="${esc(u)}" loading="lazy" onerror="this.remove()">`);
  }
  return out.length ? `<div class="medias">${out.join("")}</div>` : "";
}
// ```choix block: ["A","B"] or {"question","options","libre"} or {"etapes":[{"question","options"}],"libre"}
function extraireChoix(texte) {
  const m = texte.match(/```choix\s*\n?([\s\S]*?)```\s*$/);
  if (!m) return { texte, choix: null };
  try {
    let c = JSON.parse(m[1]);
    if (Array.isArray(c)) c = { options: c, libre: true };
    if (!c.etapes) c = { etapes: [{ question: c.question || "", options: c.options || [] }], libre: c.libre !== false };
    c.etapes = c.etapes.map(e => ({ question: String(e.question || ""), options: (e.options || []).map(o => typeof o === "string" ? o : (o.label || o.value || "")).filter(Boolean).slice(0, 8) }));
    return { texte: texte.slice(0, m.index).trim(), choix: c };
  } catch (e) { return { texte, choix: null }; }
}

// ---------- sidebar ----------
const ETOILE = '<svg viewBox="0 0 10 10"><path d="M5 .6l1.3 2.8 3 .4-2.2 2.1.6 3L5 7.4 2.3 8.9l.6-3L.7 3.8l3-.4z"/></svg>';
const DEPARTEMENTS = [
  { id: "ventes", nom: "Ventes et clients", cles: ["support", "expedition", "b2b", "ventes"] },
  { id: "catalogue", nom: "Catalogue", cles: ["fiches", "stocks", "contenus", "geo"] },
  { id: "site", nom: "Site et design", cles: ["design", "dev", "conversion", "vitesse"] },
  { id: "pilotage", nom: "Pilotage", cles: ["vigie", "mesure", "pub"] },
];
function rendreCote() {
  const p = etat.bots.find(b => b.principal) || etat.bots[0];
  const autres = etat.bots.filter(b => b !== p);
  const hp = p ? `<div class="avatar">${perso(p, 76)}<span class="etoile">${ETOILE}</span></div><div class="nom">${esc(p.nom)}</div>` : "";
  if ($("#principal").dataset.h !== hp) { $("#principal").innerHTML = hp; $("#principal").dataset.h = hp; }
  $("#principal").classList.toggle("selection", !!p && etat.courant === p.id);
  $("#principal").onclick = () => p && ouvrir(p.id);
  const ligne = b => `
    <button class="ligne ${b.id === etat.courant ? "selection" : ""} ${b.non_lus && b.id !== etat.courant ? "non-lus" : ""}" data-id="${b.id}">
      ${perso(b, 40)}
      <span class="txt"><div class="nom">${esc(b.nom)} <span class="fonction">${esc(b.fonction || "")}</span></div><div class="apercu">${b.attente ? "Attend votre validation" : esc(b.apercu || "Prêt")}</div></span>
      ${b.occupe ? '<span class="occupe"></span>' : (b.non_lus && b.id !== etat.courant ? '<span class="non-lu"></span>' : "<span></span>")}
    </button>`;
  const groupes = DEPARTEMENTS.map(d => ({ ...d, bots: autres.filter(b => d.cles.includes(b.fonction_cle)) }));
  const rangés = new Set(groupes.flatMap(g => g.bots));
  const reste = autres.filter(b => !rangés.has(b));
  if (reste.length) groupes.push({ id: "autres", nom: "Autres", bots: reste });
  const courant = groupes.find(g => g.bots.some(b => b.id === etat.courant));
  if (courant && memoire.dep_suivi !== etat.courant) { memoire.departement = courant.id; memoire.dep_suivi = etat.courant; garder(); }
  const hl = groupes.filter(g => g.bots.length).map(g => {
    const ouvert = memoire.departement === g.id;
    const signal = g.bots.some(b => b.occupe) ? '<span class="occupe"></span>'
      : g.bots.some(b => b.attente || (b.non_lus && b.id !== etat.courant)) ? '<span class="non-lu"></span>' : "";
    return `<div class="departement ${ouvert ? "ouvert" : ""}">
      <button class="dep-tete" data-dep="${g.id}"><svg viewBox="0 0 24 24" class="chevron"><path d="M9 6l6 6-6 6"/></svg>
        <span class="dep-nom">${g.nom}</span>
        <span class="dep-visages">${ouvert ? "" : g.bots.map(b => perso(b, 22)).join("")}</span>${ouvert ? "" : signal}</button>
      ${ouvert ? `<div class="dep-corps">${g.bots.map(ligne).join("")}</div>` : ""}</div>`;
  }).join("");
  if ($("#liste").dataset.h !== hl) { $("#liste").innerHTML = hl; $("#liste").dataset.h = hl; }
  $("#liste").querySelectorAll(".ligne").forEach(e => e.onclick = () => ouvrir(e.dataset.id));
  $("#liste").querySelectorAll("[data-dep]").forEach(e => e.onclick = () => {  // accordion: one department open at a time
    memoire.departement = memoire.departement === e.dataset.dep ? "" : e.dataset.dep; garder(); rendreCote();
  });
  const total = etat.bots.reduce((n, b) => n + (b.id !== etat.courant || document.hidden ? b.non_lus || 0 : 0), 0);
  document.title = total ? `(${total}) Équipe` : "Équipe";
  natif({ badge: total });
}
async function chargerBots() {
  const r = await api("/api/bots");
  etat.bots = r.bots;
  rendreCote(); rendreEntete();
}
const bot = () => etat.bots.find(b => b.id === etat.courant);
function rendreEntete() {
  const b = bot();
  const h = b ? `${perso(b, 28)}<span>${esc(b.nom)}</span><span class="moteur" title="${esc(b.moteur_libelle || "")}">${esc(b.fonction || "")}</span>` : "";
  if ($("#entete").dataset.h !== h) { $("#entete").innerHTML = h; $("#entete").dataset.h = h; }
  if (b) $("#texte").placeholder = `Écrire à ${b.nom}`;
  rendreSuggestions();
  rendreEpingles();
}

// ---------- conversation ----------
async function ouvrir(id, cible) {
  if (etat.courant !== id) { fermerFil(); annulerReponse(); }
  etat.courant = id; memoire.dernier = id; garder();
  history.replaceState(null, "", "#" + id);
  document.querySelector("#app").classList.add("dans-conv");
  const r = await api(`/api/bots/${id}/messages`);
  if (etat.courant !== id) return;
  Object.assign(etat, { messages: r.messages, approbations: r.approbations, annotations: r.annotations || {}, occupe: r.occupe, live: "", reflexion: r.occupe });
  r.messages.forEach(m => vus.add(m.id)); vus.add("_");
  dernierHtml = "";
  rendreCote(); rendreEntete(); rendreMessages(true); majEnvoi();
  if (cible) allerA(cible);
  api(`/api/bots/${id}/lu`, {}).catch(() => {});
  const b = bot(); if (b) b.non_lus = 0;
  if (window.innerWidth > 760) $("#texte").focus();
}
function allerA(mid) {
  const m = etat.messages.find(x => x.id === mid);
  if (m && m.fil && m.fil !== mid) { ouvrirFil(m.fil); setTimeout(() => surligner($("#fil-messages"), mid), 60); return; }
  surligner($("#messages"), mid);
}
function surligner(boite, mid) {
  const e = boite && boite.querySelector(`[data-m="${mid}"]`);
  if (e) { e.scrollIntoView({ block: "center" }); e.classList.remove("surligne"); void e.offsetWidth; e.classList.add("surligne"); }
}
const ICONES = {
  Commande: '<path d="M4 6l5 5-5 5M11 17h8"/>', Lecture: '<path d="M4 5h6a3 3 0 0 1 3 3v11a2 2 0 0 0-2-2H4zM20 5h-6a3 3 0 0 0-3 3"/>',
  Modification: '<path d="M14 5l5 5L9 20H4v-5z"/>', Écriture: '<path d="M14 5l5 5L9 20H4v-5z"/>', Recherche: '<circle cx="11" cy="11" r="6"/><path d="m16 16 4 4"/>',
  Routine: '<circle cx="12" cy="12" r="8"/><path d="M12 8v4l3 2"/>', Message: '<path d="M4 6h16v10H9l-5 4z"/>', Brouillon: '<path d="M4 6h16v12H4zM4 7l8 6 8-6"/>',
  Mémorisé: '<path d="M12 4a6 6 0 0 0-3 11v3h6v-3a6 6 0 0 0-3-11zM10 21h4"/>', cockpit: '<rect x="4" y="5" width="16" height="12" rx="2"/><path d="M9 21h6"/>', défaut: '<circle cx="12" cy="12" r="2.5"/>',
};
function icone(texte) {
  const cle = Object.keys(ICONES).find(k => texte.startsWith(k)) || (texte.includes("web") ? "Recherche" : "défaut");
  return `<svg viewBox="0 0 24 24">${ICONES[cle]}</svg>`;
}
function jourDe(t) {
  const d = new Date(t), auj = new Date();
  const hier = new Date(); hier.setDate(auj.getDate() - 1);
  if (d.toDateString() === auj.toDateString()) return "Aujourd’hui";
  if (d.toDateString() === hier.toDateString()) return "Hier";
  return d.toLocaleDateString("fr-FR", { weekday: "long", day: "numeric", month: "long" });
}
const REACTIONS = ["👍", "❤️", "😂", "🎉", "👀", "✅", "🙏", "🔥"];
function outilsMessage(m) {
  const a = etat.annotations[m.id] || {};
  return `<div class="outils-msg">
    <button data-o="reagir" title="Réagir"><svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="8"/><path d="M9 14.5c1.6 1.6 4.4 1.6 6 0M9.5 10h0M14.5 10h0"/></svg></button>
    <button data-o="repondre" title="Répondre"><svg viewBox="0 0 24 24"><path d="M10 7 5 12l5 5M5 12h9a5 5 0 0 1 5 5v1"/></svg></button>
    ${m.fil ? "" : `<button data-o="fil" title="Répondre dans un fil"><svg viewBox="0 0 24 24"><path d="M5 6h14v9H10l-5 4z"/><path d="M9 10h6"/></svg></button>`}
    <button data-o="copier" title="Copier"><svg viewBox="0 0 24 24"><rect x="8" y="8" width="11" height="11" rx="2"/><path d="M5 15V6a1 1 0 0 1 1-1h9"/></svg></button>
    <button data-o="signet" class="${a.signet ? "on" : ""}" title="${a.signet ? "Retirer des signets" : "Ajouter aux signets"}"><svg viewBox="0 0 24 24"><path d="M7 4h10v16l-5-4-5 4z"/></svg></button>
    <button data-o="epingle" class="${a.epingle ? "on" : ""}" title="${a.epingle ? "Désépingler" : "Épingler"}"><svg viewBox="0 0 24 24"><path d="M9 4h6l-1 5 3 3H7l3-3zM12 12v8"/></svg></button>
  </div>`;
}
function citationHtml(mid) {
  const m = etat.messages.find(x => x.id === mid);
  if (!m) return "";
  const qui = m.role === "moi" ? "Toi" : m.role === "bot" ? (bot() || {}).nom : (m.de || "");
  return `<button class="citation" data-aller="${mid}"><b>${esc(qui)}</b> ${esc(m.texte.replace(/```[\s\S]*?```/g, "").slice(0, 140))}</button>`;
}
function reactionsHtml(m) {
  const a = etat.annotations[m.id] || {};
  const r = a.reactions || [];
  const tags = [a.signet ? '<span class="tag">Signet</span>' : "", a.epingle ? '<span class="tag">Épinglé</span>' : ""].join("");
  return r.length || tags ? `<div class="reactions">${r.map(x => `<button data-reaction="${x}" data-mid="${m.id}">${x}</button>`).join("")}${tags}</div>` : "";
}
function htmlMessage(m, b, dernierBot, dansFil) {
  const t = heure(m.t);
  const repl = m.reponse_a && m.reponse_a !== m.fil ? citationHtml(m.reponse_a) : "";
  const nbFil = !dansFil ? etat.messages.filter(x => x.fil === m.id).length : 0;
  const lienFil = nbFil ? `<button class="lien-fil" data-ouvrir-fil="${m.id}">${nbFil} réponse${nbFil > 1 ? "s" : ""} dans le fil</button>` : "";
  const enveloppe = (cls, corps) => `<div class="ligne-msg ${cls}" data-m="${m.id}">${outilsMessage(m)}<div class="msg ${cls}" title="${t}">${repl}${corps}</div>${reactionsHtml(m)}${lienFil}</div>`;
  if (m.role === "moi") return enveloppe("moi", markdown(m.texte.replace(/\n(Image jointe|Fichier joint) : [^\n]*/g, "")) + medias(m.texte));
  if (m.role === "bot") {
    const { texte, choix } = extraireChoix(m.texte);
    const boutons = choix && m.id === dernierBot ? htmlChoix(m.id, choix) : "";
    return enveloppe("bot", markdown(texte) + medias(texte)) + boutons;
  }
  if (m.role === "autre_bot") {
    const auteur = etat.bots.find(x => x.id === m.de_id);
    return enveloppe("bot autre", `<div class="de">${auteur ? P.personnage(auteur.forme, auteur.couleur, 16, "neutre", auteur.id) : ""}${esc(m.de || "Un bot")}</div>${markdown(m.texte)}`);
  }
  if (m.role === "routine") {
    const nom = m.routine === "création" ? "Création du bot" : `Routine · ${m.routine}`;
    return `<div class="action" data-m="${m.id}" title="${esc(m.texte)}">${icone("Routine")}<span>${esc(nom)} · ${t}</span></div>`;
  }
  if (m.role === "erreur") return `<div class="ligne-msg" data-m="${m.id}"><div class="msg erreur">${esc(m.texte)}</div></div>`;
  if (m.role === "maquette") return `<div class="carte maquette" data-m="${m.id}"><div class="titre"><span class="pastille"></span>Maquette · ${esc(m.texte)}</div>
    ${m.note ? `<div class="detail">${esc(m.note)}</div>` : ""}<div class="boutons"><button class="bouton principal" data-maquette="${esc(m.maquette)}">Voir la maquette</button></div></div>`;
  if (m.role === "approbation" && (etat.approbations[m.approbation] || {}).type) return carteProposition(m, etat.approbations[m.approbation], b);
  if (m.role === "approbation") {
    const a = etat.approbations[m.approbation] || {};
    const detail = a.entree ? (a.entree.command || a.entree.to || JSON.stringify(a.entree, null, 1)) : "";
    let pied;
    if (!a.decision) pied = `<div class="boutons"><button class="bouton principal" data-appro="${m.approbation}" data-d="autoriser">Autoriser une fois</button><button class="bouton" data-appro="${m.approbation}" data-d="toujours" title="Ajoute une règle : ce geste ne sera plus demandé">Toujours autoriser</button><button class="bouton" data-appro="${m.approbation}" data-d="refuser">Refuser</button></div>`;
    else pied = `<div class="verdict ${a.decision === "autoriser" ? "ok" : ""}">${{ autoriser: "Autorisé", refuser: "Refusé", expiree: "Demande expirée" }[a.decision] || a.decision}${a.toujours ? " · règle ajoutée" : ""}</div>`;
    return `<div class="carte" data-m="${m.id}"><div class="titre"><span class="pastille"></span>Approbation nécessaire</div>
      <div class="detail">${esc(b ? b.nom : "Le bot")} veut faire : ${esc(m.texte)}</div>${detail ? `<pre>${esc(String(detail).slice(0, 1200))}</pre>` : ""}${pied}</div>`;
  }
  return `<div class="action" data-m="${m.id}" title="${esc(m.texte)} · ${t}">${icone(m.texte)}<span>${esc(m.texte)}</span></div>`;
}
// Validation card: what the agent wants to change, before / after, applied on Shopify only on « Valider ».
const CHAMPS = { titre: "Titre", description: "Description", seo_titre: "Titre SEO", seo_description: "Méta-description", prix: "Prix (€)", statut: "Statut", quantite: "Quantité ajoutée", objet: "Objet", texte: "Message", fichier: "Fichier du thème", contenu: "Contenu", code: "Code", pourcentage: "Remise (%)", montant: "Remise (€)", minimum: "Panier minimum", debut: "Début", fin: "Fin", nom: "Nom" };
function carteProposition(m, a, b) {
  const v = a.valeurs || {}, av = a.avant || {};
  const lignes = Object.keys(v).filter(k => CHAMPS[k]).map(k => {
    let avant = av[k];
    if (k === "quantite") avant = av.stock;
    if (k === "contenu" && a.type === "theme_fichier") avant = av.contenu;
    const apres = k === "quantite" ? `+${v[k]} → stock ${(+av.stock || 0) + (+v[k] || 0)}` : v[k];
    return `<div class="champ-propo"><div class="c-nom">${CHAMPS[k]}</div>${avant !== undefined && k !== "objet" && k !== "texte" ? `<div class="c-avant">${esc(avant === null || avant === "" ? "(vide)" : avant)}</div>` : ""}<div class="c-apres">${esc(apres)}</div></div>`;
  }).join("");
  const blocs = a.type !== "admin_graphql" ? lignes : `
    ${(av.irreversible || []).length ? `<div class="alerte-propo">Geste difficile à annuler : ${esc(av.irreversible.join(", "))}</div>` : ""}
    ${av.etat_avant ? `<div class="champ-propo"><div class="c-nom">État actuel</div><div class="c-avant sans-barre">${esc(av.etat_avant)}</div></div>` : ""}
    ${a.apres ? `<div class="champ-propo"><div class="c-nom">État relu après</div><div class="c-apres">${esc(a.apres)}</div></div>` : ""}
    <details class="code-propo"><summary>Détail technique (${esc((av.mutations || []).join(", "))})</summary><pre>${esc(v.mutation || "")}</pre>${v.variables ? `<pre>${esc(JSON.stringify(v.variables, null, 1))}</pre>` : ""}</details>`;
  const etats = { autoriser: ["ok", "Appliqué sur Shopify"], refuser: ["", "Refusé"], echec: ["", "Échec"], en_cours: ["", "Application en cours…"], expiree: ["", "Expirée"] };
  const pied = !a.decision
    ? `<div class="boutons"><button class="bouton principal" data-appro="${m.approbation}" data-d="autoriser">${a.type === "message_client" ? "Valider la réponse" : "Valider et appliquer"}</button><button class="bouton" data-appro="${m.approbation}" data-d="refuser">Refuser</button></div>`
    : `<div class="verdict ${etats[a.decision]?.[0] || ""}">${etats[a.decision]?.[1] || esc(a.decision)}${a.resultat ? " · " + esc(a.resultat) : ""}</div>`;
  return `<div class="carte proposition" data-m="${m.id}"><div class="titre"><span class="pastille"></span>${a.decision ? "Proposition" : "Validation nécessaire"}</div>
    <div class="detail">${esc(b ? b.nom : "L'agent")} propose : ${esc(a.description)}</div>${a.raison ? `<div class="raison">${esc(a.raison)}</div>` : ""}
    <div class="champs-propo">${blocs}</div>${pied}</div>`;
}
function htmlChoix(mid, c) {
  const pas = (memoire["choix-" + mid] || []);
  if (pas.length >= c.etapes.length) return "";
  const e = c.etapes[pas.length];
  const progres = c.etapes.length > 1 ? `<div class="choix-q"><span class="etape">${pas.length + 1}/${c.etapes.length}</span>${esc(e.question)}</div>` : (e.question ? `<div class="choix-q">${esc(e.question)}</div>` : "");
  return `<div class="choix" data-choix-mid="${mid}">${progres}<div class="choix-b">${e.options.map(o => `<button data-choix="${esc(o)}">${esc(o)}</button>`).join("")}${c.libre ? `<button class="libre" data-choix-libre>Autre chose…</button>` : ""}</div></div>`;
}

// Rendering without flicker: rebuilt only when it really changed, only new messages animate,
// the streamed answer updates a single element (#live).
const vus = new Set();
let dernierHtml = "";
function htmlListe(msgs, b, dansFil) {
  const dernierBot = [...msgs].reverse().find(m => m.role !== "action")?.role === "bot" ? [...msgs].reverse().find(m => m.role === "bot")?.id : null;
  let html = "", jour = "", i = 0;
  while (i < msgs.length) {
    const m = msgs[i];
    const j = jourDe(m.t);
    if (j !== jour && !dansFil) { html += `<div class="jour">${j}</div>`; jour = j; }
    if (m.role === "action") {
      let k = i; while (k < msgs.length && msgs[k].role === "action") k++;
      const n = k - i;
      if (n > 3 && !memoire["ouvert-" + m.id]) {
        html += `<div class="actions-groupe" data-ouvrir="${m.id}">${n} actions · ${esc(msgs[k - 1].texte)}</div>`;
        i = k; continue;
      }
    }
    html += htmlMessage(m, b, dernierBot, dansFil);
    i++;
  }
  return html;
}
function poser(boite, html, cle) {
  if (boite.dataset.h === html) return false;
  boite.dataset.h = html;
  const tmp = document.createElement("div");
  tmp.innerHTML = html;
  tmp.querySelectorAll("[data-m]").forEach(e => { if (!vus.has(e.dataset.m)) { if (vus.size) e.classList.add("neuf"); vus.add(e.dataset.m); } });
  tmp.insertAdjacentHTML("beforeend", `<div class="live" id="${cle}"></div>`);
  boite.replaceChildren(...tmp.childNodes);
  return true;
}
function majLive(enBas) {
  for (const [cle, fil, filId] of [["live", $("#fil"), null], ["live-fil", $("#fil-corps"), etat.fil]]) {
    const live = document.getElementById(cle);
    if (!live || !fil) continue;
    const ici = (etat.filEnCours || null) === (filId || null);
    const proche = fil.scrollHeight - fil.scrollTop - fil.clientHeight < 140;
    const html = !ici ? "" : etat.live ? `<div class="msg bot">${markdown(extraireChoix(etat.live).texte)}</div>`
      : (etat.reflexion || etat.occupe) ? `<div class="ecrit"><i></i><i></i><i></i></div>` : "";
    if (live.dataset.html !== html) { live.innerHTML = html; live.dataset.html = html; }
    if (enBas || proche) fil.scrollTop = fil.scrollHeight;
  }
}
function rendreMessages(enBas) {
  const fil = $("#fil");
  const proche = fil.scrollHeight - fil.scrollTop - fil.clientHeight < 140;
  const b = bot();
  if (!b) { $("#messages").innerHTML = ""; $("#messages").dataset.h = ""; return; }
  const msgs = etat.messages.filter(m => !m.fil || m.fil === m.id);
  if (!msgs.length && !etat.live && !etat.reflexion) {
    poser($("#messages"), `<div class="vide">${perso(b, 96)}<div class="nom">${esc(b.nom)}</div><div class="mission">${esc(b.mission || "Dis-moi ce que je peux faire pour toi.")}</div></div>`, "live");
  } else poser($("#messages"), htmlListe(msgs, b, false), "live");
  if (etat.fil) rendreFil();
  majLive(enBas || proche);
}

// ---------- threads ----------
function ouvrirFil(mid) {
  etat.fil = mid;
  $("#panneau-fil").hidden = false;
  document.querySelector("#app").classList.add("avec-fil");
  $("#fil-messages").dataset.h = "";
  rendreFil(true);
  $("#texte-fil").focus();
}
function fermerFil() {
  etat.fil = null;
  $("#panneau-fil").hidden = true;
  document.querySelector("#app").classList.remove("avec-fil");
}
function rendreFil(enBas) {
  const racine = etat.messages.find(m => m.id === etat.fil);
  if (!racine) return;
  const b = bot();
  const msgs = [racine, ...etat.messages.filter(m => m.fil === etat.fil && m.id !== etat.fil)];
  poser($("#fil-messages"), htmlListe(msgs, b, true), "live-fil");
  majLive(enBas);
}
$("#fermer-fil").onclick = fermerFil;

// ---------- pins ----------
function rendreEpingles() {
  const ids = Object.entries(etat.annotations).filter(([, a]) => a.epingle).map(([k]) => k);
  const msgs = etat.messages.filter(m => ids.includes(m.id));
  const h = msgs.length ? `<svg viewBox="0 0 24 24"><path d="M9 4h6l-1 5 3 3H7l3-3zM12 12v8"/></svg><span>${msgs.length > 1 ? msgs.length + " messages épinglés" : esc(msgs[0].texte.slice(0, 90))}</span>` : "";
  const e = $("#epingles");
  if (e.dataset.h !== h) { e.innerHTML = h; e.dataset.h = h; }
  e.hidden = !h;
  e.onclick = () => {
    if (msgs.length === 1) return allerA(msgs[0].id);
    modale(`<h2>Messages épinglés</h2>${msgs.map(m => `<button class="resultat" data-aller-modale="${m.id}"><span></span><div><div class="r-t">${esc(m.texte.slice(0, 220))}</div></div></button>`).join("")}`);
    $("#modale").querySelectorAll("[data-aller-modale]").forEach(x => x.onclick = () => { fermer(); allerA(x.dataset.allerModale); });
  };
}

// ---------- clicks inside conversations ----------
async function clicConversation(e) {
  const c = e.target.closest("[data-choix]");
  if (c) {
    const boite = c.closest("[data-choix-mid]"), mid = boite.dataset.choixMid;
    const m = etat.messages.find(x => x.id === mid);
    const ch = extraireChoix(m.texte).choix;
    const pas = (memoire["choix-" + mid] || []).concat([c.dataset.choix]);
    memoire["choix-" + mid] = pas; garder();
    if (pas.length >= ch.etapes.length) {
      const texte = ch.etapes.length > 1 ? ch.etapes.map((s, i) => `${s.question} ${pas[i]}`).join("\n") : pas[0];
      envoyer(texte, { fil: m.fil || (e.currentTarget.id === "fil-messages" ? etat.fil : null) });
    } else rendreMessages();
    return;
  }
  if (e.target.closest("[data-choix-libre]")) { $("#texte").focus(); return; }
  const mq = e.target.closest("[data-maquette]");
  if (mq) { const r = await api(`/api/maquettes/${mq.dataset.maquette}`); return voirMaquette(r.html); }
  const a = e.target.closest("[data-appro]");
  if (a) {
    a.parentElement.querySelectorAll("button").forEach(x => x.disabled = true);
    const r = await api(`/api/approbations/${a.dataset.appro}/decider`, { decision: a.dataset.d });
    etat.approbations[r.id] = r; dernierHtml = ""; $("#messages").dataset.h = ""; rendreMessages();
    if (a.dataset.d === "toujours") toast("Règle ajoutée : il ne demandera plus pour ce geste");
    return;
  }
  const g = e.target.closest("[data-ouvrir]");
  if (g) { memoire["ouvert-" + g.dataset.ouvrir] = 1; garder(); $("#messages").dataset.h = ""; rendreMessages(); return; }
  const f = e.target.closest("[data-ouvrir-fil]");
  if (f) return ouvrirFil(f.dataset.ouvrirFil);
  const al = e.target.closest("[data-aller]");
  if (al) return allerA(al.dataset.aller);
  const v = e.target.closest("[data-voir]");
  if (v) return visionneuse(v.dataset.voir, v.dataset.type);
  const re = e.target.closest("[data-reaction]");
  if (re) return annoter(re.dataset.mid, { reaction: re.dataset.reaction });
  const o = e.target.closest("[data-o]");
  if (o) {
    const mid = o.closest("[data-m]").dataset.m;
    const m = etat.messages.find(x => x.id === mid);
    const a2 = etat.annotations[mid] || {};
    if (o.dataset.o === "copier") { await navigator.clipboard.writeText(m.texte.replace(/```choix[\s\S]*?```/g, "").trim()); toast("Copié"); }
    if (o.dataset.o === "repondre") repondreA(mid);
    if (o.dataset.o === "fil") ouvrirFil(mid);
    if (o.dataset.o === "signet") { await annoter(mid, { signet: !a2.signet }); toast(a2.signet ? "Retiré des signets" : "Ajouté aux signets"); }
    if (o.dataset.o === "epingle") annoter(mid, { epingle: !a2.epingle });
    if (o.dataset.o === "reagir") choisirReaction(o, mid);
  }
}
$("#messages").addEventListener("click", clicConversation);
$("#fil-messages").addEventListener("click", clicConversation);
async function annoter(mid, champs) {
  const r = await api(`/api/bots/${etat.courant}/annoter`, { mid, ...champs });
  etat.annotations[mid] = r.annotation;
  $("#messages").dataset.h = ""; $("#fil-messages").dataset.h = "";
  rendreMessages(); rendreEpingles();
}
function choisirReaction(bouton, mid) {
  document.querySelectorAll(".palette").forEach(x => x.remove());
  const p = document.createElement("div");
  p.className = "palette";
  p.innerHTML = REACTIONS.map(x => `<button>${x}</button>`).join("");
  bouton.closest(".ligne-msg").appendChild(p);
  p.onclick = ev => { const x = ev.target.closest("button"); if (x) { annoter(mid, { reaction: x.textContent }); p.remove(); } };
  setTimeout(() => document.addEventListener("click", () => p.remove(), { once: true }), 0);
}
function repondreA(mid) {
  etat.reponseA = mid;
  const m = etat.messages.find(x => x.id === mid);
  $("#reponse-a").innerHTML = `<span>En réponse à <b>${esc(m.texte.slice(0, 90))}</b></span><button type="button" title="Annuler">×</button>`;
  $("#reponse-a").hidden = false;
  $("#reponse-a button").onclick = annulerReponse;
  $("#texte").focus();
}
function annulerReponse() { etat.reponseA = null; $("#reponse-a").hidden = true; }

// media viewer
function visionneuse(url, type) {
  const v = $("#visionneuse");
  v.innerHTML = `<button class="rond fermer-v" title="Fermer (Échap)"><svg viewBox="0 0 24 24"><path d="M6 6l12 12M18 6 6 18"/></svg></button>
    <a class="rond ouvrir-v" href="${esc(url)}" target="_blank" title="Ouvrir à part"><svg viewBox="0 0 24 24"><path d="M14 5h5v5M19 5l-8 8M10 5H5v14h14v-5"/></svg></a>
    ${type === "pdf" || /\.pdf/i.test(url) ? `<iframe src="${esc(url)}"></iframe>` : `<img src="${esc(url)}" alt="">`}`;
  v.hidden = false;
  v.onclick = e => { if (e.target === v || e.target.closest(".fermer-v")) v.hidden = true; };
}

function voirMaquette(html) {
  const v = $("#visionneuse");
  v.innerHTML = `<button class="rond fermer-v" title="Fermer (Échap)"><svg viewBox="0 0 24 24"><path d="M6 6l12 12M18 6 6 18"/></svg></button>
    <div class="cadre-maquette"><div class="bascule-ecran"><button data-l="100%" class="ok">Ordinateur</button><button data-l="390px">Téléphone</button></div><iframe sandbox="allow-scripts" class="maquette-iframe"></iframe></div>`;
  const f = v.querySelector("iframe"); f.srcdoc = html;
  v.hidden = false;
  v.onclick = e => {
    const b = e.target.closest("[data-l]");
    if (b) { f.style.width = b.dataset.l; v.querySelectorAll("[data-l]").forEach(x => x.classList.toggle("ok", x === b)); return; }
    if (e.target === v || e.target.closest(".fermer-v")) v.hidden = true;
  };
}
function rendreSuggestions() {
  const b = bot(), z = $("#suggestions");
  if (!z) return;
  const h = b && (b.suggestions || []).length ? b.suggestions.map(t => `<button type="button" data-sugg="${esc(t)}">${esc(t)}</button>`).join("") : "";
  if (z.dataset.h !== h) { z.innerHTML = h; z.dataset.h = h; }
  z.hidden = !h;
}
document.addEventListener("click", e => {
  const s = e.target.closest("[data-sugg]");
  if (!s || s.disabled) return;
  $("#suggestions").querySelectorAll("button").forEach(x => x.disabled = true);  // one click = one message
  setTimeout(() => $("#suggestions").querySelectorAll("button").forEach(x => x.disabled = false), 4000);
  envoyer(s.dataset.sugg);
});

// ---------- sending ----------
function brancherSaisie(zone, form, options) {
  const ajuster = () => { zone.style.height = "auto"; zone.style.height = Math.min(zone.scrollHeight, 220) + "px"; majEnvoi(); };
  zone.addEventListener("input", ajuster);
  zone.addEventListener("keydown", e => {
    if (e.key === "Enter" && !e.shiftKey && !e.isComposing) { e.preventDefault(); form.requestSubmit(); }
    if (e.key === "Escape" && etat.reponseA) annulerReponse();
  });
  form.addEventListener("submit", e => {
    e.preventDefault();
    const t = zone.value.trim();
    if (!t && !etat.pieces.length) { if (etat.occupe) api(`/api/bots/${etat.courant}/arreter`, {}); return; }
    zone.value = ""; ajuster();
    envoyer(t, options());
  });
}
function majEnvoi() {
  const btn = $("#b-envoyer");
  const plein = $("#texte").value.trim() || etat.pieces.length;
  btn.classList.toggle("texte", !!plein);
  btn.classList.toggle("stop", !plein && etat.occupe);
  btn.classList.toggle("inactif", !plein && !etat.occupe);
  btn.title = plein ? "Envoyer" : etat.occupe ? "Arrêter la réponse" : "Envoyer";
}
brancherSaisie($("#texte"), $("#saisie"), () => ({ reponse_a: etat.reponseA }));
brancherSaisie($("#texte-fil"), $("#saisie-fil"), () => ({ fil: etat.fil, reponse_a: etat.fil }));
async function envoyer(t, opt = {}) {
  if (!etat.courant) return;
  const pieces = etat.pieces.map(p => `\n${/\.(png|jpe?g|gif|webp)$/i.test(p.nom) ? "Image jointe" : "Fichier joint"} : ${p.chemin}  (aperçu ${p.url})`).join("");
  const texte = (t + pieces).trim();
  if (!texte) return;
  etat.pieces = []; rendrePieces(); annulerReponse(); majEnvoi();
  etat.reflexion = true; etat.filEnCours = opt.fil || null;
  try { await api(`/api/bots/${etat.courant}/envoyer`, { texte, fil: opt.fil || null, reponse_a: opt.reponse_a || null }); }
  catch (err) { toast(err.message); etat.reflexion = false; }
}

// attachments
$("#b-joindre").onclick = () => $("#fichier").click();
$("#fichier").onchange = async e => { for (const f of e.target.files) await joindre(f); e.target.value = ""; };
async function joindre(f) {
  if (!etat.courant) return;
  const r = await fetch(`/api/bots/${etat.courant}/fichier?nom=${encodeURIComponent(f.name || "image.png")}`, { method: "POST", body: f });
  const j = await r.json();
  etat.pieces.push({ ...j, nom: f.name || j.nom }); rendrePieces(); majEnvoi();
}
function rendrePieces() {
  $("#pieces").innerHTML = etat.pieces.map((p, i) => `<span class="piece">${/\.(png|jpe?g|gif|webp)$/i.test(p.nom) ? `<img src="${esc(p.url)}" alt="">` : ""}${esc(p.nom.slice(0, 24))}<button type="button" data-i="${i}">×</button></span>`).join("");
  $("#pieces").querySelectorAll("button").forEach(b => b.onclick = () => { etat.pieces.splice(+b.dataset.i, 1); rendrePieces(); majEnvoi(); });
}
document.addEventListener("paste", e => {
  const fichiers = [...(e.clipboardData?.files || [])];
  if (fichiers.length) { e.preventDefault(); fichiers.forEach(joindre); }
});
document.addEventListener("dragover", e => e.preventDefault());
document.addEventListener("drop", e => { e.preventDefault(); [...e.dataTransfer.files].forEach(joindre); });

// ---------- live events ----------
async function brancher() {
  const t = await jeton();
  const src = new EventSource("/api/flux" + (t ? "?token=" + encodeURIComponent(t) : ""));
  src.onerror = () => { if (src.readyState === EventSource.CLOSED || t) { src.close(); setTimeout(brancher, 2000); } };
  src.onmessage = e => {
    dernierFlux = Date.now();
    const ev = JSON.parse(e.data);
    const ici = ev.bot && ev.bot === etat.courant;
    const b = etat.bots.find(x => x.id === ev.bot);
    if (ev.type === "delta" && ici) { etat.filEnCours = ev.fil || null; etat.live += ev.texte; etat.reflexion = false; majLive(); }
    else if (ev.type === "reflexion" && ici) { etat.filEnCours = ev.fil || null; etat.reflexion = true; majLive(); }
    else if (ev.type === "message") {
      if (ici) {
        if (!etat.messages.some(m => m.id === ev.message.id)) etat.messages.push(ev.message);
        if (ev.message.role === "bot") { if (etat.live) vus.add(ev.message.id); etat.live = ""; }
        rendreMessages(ev.message.role === "moi");
        if (!document.hidden) api(`/api/bots/${ev.bot}/lu`, {}).catch(() => {});
      }
      if (b && ["bot", "moi", "autre_bot"].includes(ev.message.role)) {
        b.apercu = ev.message.texte.replace(/```choix[\s\S]*?```/g, "").slice(0, 140);
        b.erreur = false;
        if ((!ici || document.hidden) && ev.message.role !== "moi") b.non_lus = (b.non_lus || 0) + 1;
        rendreCote();
      }
      if (b && ev.message.role === "erreur") { b.erreur = true; rendreCote(); }
    }
    else if (ev.type === "approbation") {
      etat.approbations[ev.approbation.id] = ev.approbation;
      if (b) { b.attente = !ev.approbation.decision; rendreCote(); rendreEntete(); }
      if (!ev.approbation.decision) notifier(b, "Approbation nécessaire : " + ev.approbation.description);
      if (ici) { $("#messages").dataset.h = ""; $("#fil-messages").dataset.h = ""; rendreMessages(); }
    }
    else if (ev.type === "annotation" && ici) { etat.annotations[ev.mid] = ev.annotation; $("#messages").dataset.h = ""; rendreMessages(); rendreEpingles(); }
    else if (ev.type === "etat") {
      if (b) b.occupe = ev.occupe;
      if (ici) { etat.occupe = ev.occupe; if (ev.occupe) etat.filEnCours = ev.fil || null; if (!ev.occupe) { etat.reflexion = false; etat.live = ""; } majLive(); majEnvoi(); }
      rendreCote(); rendreEntete();
    }
    else if (ev.type === "fin_tour") {
      if (ici) { etat.live = ""; majLive(); }
      if (b) {
        etat.joie[b.id] = Date.now() + 5000; rendreCote(); rendreEntete();
        setTimeout(() => { rendreCote(); rendreEntete(); }, 5100);
        const dernier = ici ? [...etat.messages].reverse().find(m => m.role === "bot") : null;
        if (!ici || document.hidden) notifier(b, dernier ? dernier.texte : b.apercu || "a répondu");
      }
    }
    else if (ev.type === "bots") chargerBots();
    else if (ev.type === "routines" && $("#modale").dataset.vue === "routines") vueRoutines();
  };
  src.addEventListener("open", () => { chargerBots(); if (etat.courant) ouvrir(etat.courant); });
}
function notifier(b, texte) {
  if (!b || (!document.hidden && b.id === etat.courant)) return;
  const corps = (texte || "").replace(/```choix[\s\S]*?```/g, "").replace(/\*\*/g, "").slice(0, 160);
  if (NATIF) return natif({ notif: { titre: b.nom, texte: corps, bot: b.id } });
  if (!("Notification" in window) || Notification.permission !== "granted") return;
  const n = new Notification(b.nom, { body: corps, tag: b.id });
  n.onclick = () => { window.focus(); ouvrir(b.id); n.close(); };
}

// ---------- modal ----------
function modale(html, vue) {
  $("#modale").innerHTML = `<button class="rond petit fermer" data-fermer title="Fermer"><svg viewBox="0 0 24 24"><path d="M6 6l12 12M18 6 6 18"/></svg></button>${html}`;
  $("#modale").dataset.vue = vue || "";
  $("#modale").onclick = null;
  $("#modale").hidden = false; $("#voile").hidden = false;
  $("#modale").querySelectorAll("[data-fermer]").forEach(b => b.onclick = fermer);
}
function fermer() { $("#modale").hidden = true; $("#voile").hidden = true; $("#modale").dataset.vue = ""; }
$("#voile").onclick = fermer;
function commande(nom, arg) {
  if (nom === "nouveau") return vueBot(null);
  if (nom === "chercher") return vueRecherche();
  if (nom === "routines") return vueRoutines();
  if (nom === "signets") return vueSignets();
  if (nom === "compte") return vueCompte();
  if (nom === "reglages") return etat.courant && vueBot(etat.courant);
  if (nom === "ouvrir" && arg) return ouvrir(arg);
  if (nom === "actif") { if (etat.courant) api(`/api/bots/${etat.courant}/lu`, {}).catch(() => {}); const b = bot(); if (b) b.non_lus = 0; return rendreCote(); }
  if (nom === "precedent" || nom === "suivant") {
    const i = etat.bots.findIndex(b => b.id === etat.courant);
    const n = etat.bots[(i + (nom === "suivant" ? 1 : -1) + etat.bots.length) % etat.bots.length];
    if (n) ouvrir(n.id);
  }
}
window.claudebotCmd = commande;
document.addEventListener("keydown", e => {
  if (e.key === "Escape") {
    if (!$("#visionneuse").hidden) { $("#visionneuse").hidden = true; return; }
    if (!$("#modale").hidden) { fermer(); return; }
    if (etat.fil) { fermerFil(); return; }
  }
  if (NATIF) return; // the native menus own the shortcuts
  const k = e.key.toLowerCase();
  if ((e.metaKey || e.ctrlKey) && k === "k") { e.preventDefault(); commande("chercher"); }
  if ((e.metaKey || e.ctrlKey) && k === "n") { e.preventDefault(); commande("nouveau"); }
  if ((e.metaKey || e.ctrlKey) && (e.key === "[" || e.key === "]")) { e.preventDefault(); commande(e.key === "]" ? "suivant" : "precedent"); }
});
document.addEventListener("visibilitychange", () => { if (!document.hidden) commande("actif"); });

function editeurPerso(forme, couleur) {
  return `<div class="editeur-perso"><div id="apercu-perso">${P.personnage(forme, couleur, 84, "content")}</div><div>
    <div class="grille" id="g-formes">${P.FORMES.map(f => `<button type="button" data-forme="${f}" class="${f === forme ? "ok" : ""}">${P.personnage(f, couleur, 28)}</button>`).join("")}</div>
    <div class="grille" id="g-couleurs" style="margin-top:8px">${P.COULEURS.map(c => `<button type="button" data-couleur="${c}" class="${c === couleur ? "ok" : ""}"><span class="teinte" style="background:${P.teinte(c)}"></span></button>`).join("")}</div>
  </div></div>`;
}
function brancherEditeur(sel) {
  const maj = () => {
    $("#apercu-perso").innerHTML = P.personnage(sel.forme, sel.couleur, 84, "surpris");
    $("#g-formes").innerHTML = P.FORMES.map(f => `<button type="button" data-forme="${f}" class="${f === sel.forme ? "ok" : ""}">${P.personnage(f, sel.couleur, 28)}</button>`).join("");
    $("#g-couleurs").querySelectorAll("button").forEach(b => b.classList.toggle("ok", b.dataset.couleur === sel.couleur));
  };
  $("#modale").onclick = e => {
    const f = e.target.closest("[data-forme]"), c = e.target.closest("[data-couleur]");
    if (f) { sel.forme = f.dataset.forme; maj(); }
    if (c) { sel.couleur = c.dataset.couleur; maj(); }
  };
}
function quand(r) {
  const j = r.jours || [];
  const jours = j.length === 7 ? "Tous les jours" : j.join("-") === "lun-mar-mer-jeu-ven" ? "Du lundi au vendredi" : j.join(", ");
  return `${jours} à ${r.heure}`;
}
function htmlRoutine(r, avecBot) {
  const b = avecBot && etat.bots.find(x => x.id === r.bot_id);
  return `<div class="routine"><div><div class="r-nom">${esc(r.nom)}</div><div class="r-quand">${avecBot && b ? `<span class="r-bot">${P.personnage(b.forme, b.couleur, 16, "neutre", b.id)}${esc(b.nom)} · ${quand(r)}</span>` : quand(r)}${r.derniere ? ` · dernière : ${esc(r.derniere)}` : ""}</div></div>
    <div class="r-actions"><button class="mini" data-lancer="${r.id}" data-bot="${r.bot_id || etat.courant}">Lancer</button>
    <button class="interrupteur ${r.actif ? "on" : ""}" data-basculer="${r.id}" data-bot="${r.bot_id || etat.courant}" data-actif="${r.actif ? 1 : 0}" title="${r.actif ? "Active" : "En pause"}"></button></div>
    <div class="r-consigne" title="${esc(r.consigne)}">${esc(r.consigne)}</div></div>`;
}
function brancherRoutines(apres) {
  $("#modale").querySelectorAll("[data-basculer]").forEach(b => b.onclick = async () => {
    await api(`/api/bots/${b.dataset.bot}/routine`, { id: b.dataset.basculer, actif: b.dataset.actif !== "1" }); apres();
  });
  $("#modale").querySelectorAll("[data-lancer]").forEach(b => b.onclick = async () => {
    await api(`/api/bots/${b.dataset.bot}/lancer_routine`, { id: b.dataset.lancer }); fermer(); ouvrir(b.dataset.bot);
  });
}
async function vueBot(id) {
  const nouveau = !id;
  const d = nouveau ? { bot: { nom: "", forme: P.FORMES[etat.bots.length % P.FORMES.length], couleur: P.COULEURS[(etat.bots.length + 3) % P.COULEURS.length], mission: "", modele: "opus" }, routines: [], memoire: "" } : await api(`/api/bots/${id}`);
  const b = d.bot, sel = { forme: b.forme, couleur: b.couleur };
  modale(`<h2>${nouveau ? "Nouveau bot" : esc(b.nom)}</h2>
    ${editeurPerso(sel.forme, sel.couleur)}
    <label class="champ"><span>Nom</span><input id="f-nom" value="${esc(b.nom)}" placeholder="Ex. Veilleur, Compta, Seo…" maxlength="60"></label>
    <label class="champ"><span>Ce qu’il fait (sa mission)</span><textarea id="f-mission" placeholder="Ex. Tous les matins, cherche les appels d’offres web et IA et m’envoie les 5 meilleurs.">${esc(b.mission)}</textarea></label>
    ${nouveau ? "" : `<h3>Identité</h3><div class="identite"><div><span>Fonction</span>${esc(b.fonction || "")}</div><div><span>E-mail</span>${esc((b.identite || {}).email || "")}</div><div><span>Téléphone</span>${esc((b.identite || {}).telephone || "")}</div><div><span>Canaux</span>${esc(((b.identite || {}).canaux || []).join(", "))}</div></div>
    <label class="champ"><span>Modèle</span><select id="f-modele">${[["sonnet", "Sonnet (rapide, par défaut)"], ["opus", "Opus (le plus fort)"], ["haiku", "Haiku (le plus économe)"]].map(([k, l]) => `<option value="${k}" ${(b.modele || "sonnet") === k ? "selected" : ""}>${l}</option>`).join("")}</select></label>

    <h3>Routines</h3>${d.routines.length ? d.routines.map(r => htmlRoutine(r)).join("") : `<div class="r-quand" style="color:var(--doux);font-size:14px">Aucune routine.</div>`}
    <h3>Droits</h3><div class="r-quand" style="color:var(--doux);font-size:14px">Lecture du catalogue, des commandes et des stocks. Aucune écriture directe : chaque modification passe par une carte de validation.</div>
    <h3>Mémoire</h3><textarea class="memoire" id="f-memoire">${esc(d.memoire)}</textarea>`}
    <div class="pied"><div class="droite">${nouveau ? "" : `<button class="bouton danger" id="f-suppr">Supprimer</button><button class="bouton" id="f-oublier" title="Repart d’une session neuve, la conversation reste">Nouvelle session</button>`}</div>
    <div class="droite"><button class="bouton" data-fermer>Annuler</button><button class="bouton principal" id="f-ok">${nouveau ? "Créer" : "Enregistrer"}</button></div></div>`, "bot");
  brancherEditeur(sel);
  if (!nouveau) brancherRoutines(() => vueBot(id));
  setTimeout(() => $("#f-nom").focus(), 30);
  $("#f-ok").onclick = async () => {
    const corps = { nom: $("#f-nom").value.trim() || "Nouveau bot", mission: $("#f-mission").value.trim(), forme: sel.forme, couleur: sel.couleur };
    if (!nouveau) { corps.modele = $("#f-modele").value; corps.memoire = $("#f-memoire").value; }
    const r = await api(nouveau ? "/api/bots" : `/api/bots/${id}/maj`, corps);
    fermer(); await chargerBots(); ouvrir(r.bot.id);
  };
  if (!nouveau) {
    $("#modale").querySelectorAll("[data-retirer-regle]").forEach(x => x.onclick = async ev => {
      ev.stopPropagation();
      const regles = (b.toujours || []).filter((_, i) => i !== +x.dataset.retirerRegle);
      await api(`/api/bots/${id}/maj`, { toujours: regles }); vueBot(id);
    });
    $("#f-suppr").onclick = async () => {
      if ($("#f-suppr").dataset.sur !== "1") { $("#f-suppr").dataset.sur = "1"; $("#f-suppr").textContent = "Confirmer la suppression"; return; }
      await api(`/api/bots/${id}/maj`, { supprime: true }); fermer(); await chargerBots(); if (etat.bots[0]) ouvrir(etat.bots[0].id);
    };
    $("#f-oublier").onclick = async () => { await api(`/api/bots/${id}/oublier`, {}); fermer(); toast("Nouvelle session : il repart de sa mémoire"); };
    const pr = $("#f-principal"); if (pr) pr.onclick = async () => { await api(`/api/bots/${id}/maj`, { principal: true }); fermer(); chargerBots(); };
  }
}
async function vueRoutines() {
  const { routines } = await api("/api/routines");
  modale(`<h2>Routines</h2>${routines.length ? routines.map(r => htmlRoutine(r, true)).join("") : `<p style="color:var(--doux)">Aucune routine. Demande à un bot : « tous les jours à 8 h, envoie-moi … ».</p>`}`, "routines");
  brancherRoutines(vueRoutines);
}
async function vueSignets() {
  const { signets } = await api("/api/signets");
  modale(`<h2>Signets</h2>${signets.length ? signets.map(r => { const b = etat.bots.find(x => x.id === r.bot) || {}; return `<button class="resultat" data-bot="${r.bot}" data-m="${r.id}">${P.personnage(b.forme, b.couleur, 32, "neutre", b.id)}<div><div>${esc(r.nom)} <span class="r-heure">${new Date(r.t).toLocaleDateString("fr-FR")}</span></div><div class="r-t">${esc(r.texte)}</div></div></button>`; }).join("") : `<p style="color:var(--doux)">Aucun signet. Survole un message et clique sur le marque-page.</p>`}`, "signets");
  $("#modale").querySelectorAll(".resultat").forEach(e => e.onclick = () => { fermer(); ouvrir(e.dataset.bot, e.dataset.m); });
}
function jaugeHtml(nom, j) {
  if (!j) return `<div class="jauge"><div class="j-tete"><span>${nom}</span><span>—</span></div></div>`;
  const reset = j.reset ? new Date(j.reset) : null;
  const quand2 = reset ? reset.toLocaleString("fr-FR", { weekday: "short", hour: "2-digit", minute: "2-digit" }) : "";
  return `<div class="jauge"><div class="j-tete"><span>${nom}</span><span>${j.pct} %</span></div><div class="j-barre"><i style="width:${Math.min(100, j.pct)}%" class="${j.pct > 85 ? "haut" : ""}"></i></div><div class="j-pied">Remise à zéro ${esc(quand2)}</div></div>`;
}
async function vueCompte() {
  const q = await api("/api/quota").catch(() => ({}));
  const pushOk = !NATIF && "serviceWorker" in navigator && "PushManager" in window;
  modale(`<h2>Bertrand Vernot</h2>
    <h3>Forfait Claude Max</h3>${jaugeHtml("Fenêtre de 5 heures", q.cinq_h)}${jaugeHtml("Semaine", q.sept_j)}
    <div class="j-pied">${q.age_s != null ? `Relevé il y a ${Math.round(q.age_s / 60)} min` : "Relevé indisponible"}</div>
    ${pushOk ? `<h3>Notifications sur cet appareil</h3><div class="pied" style="margin-top:0"><button class="bouton" id="b-push">Activer</button><button class="bouton" id="b-push-test">Tester</button></div>` : ""}
    <h3>Raccourcis</h3><div class="raccourcis"><span>⌘K</span>Rechercher<span>⌘N</span>Nouveau bot<span>⌘[ ⌘]</span>Bot précédent / suivant<span>⇧⌘R</span>Routines<span>⇧⌘D</span>Signets<span>⌘,</span>Réglages du bot</div>`, "compte");
  if (pushOk) {
    $("#b-push").onclick = async () => { try { await abonnerPush(); toast("Notifications activées"); } catch (e) { toast(e.message); } };
    $("#b-push-test").onclick = () => api("/api/notif/tester", {}).then(() => toast("Envoyée"));
  }
}
async function abonnerPush() {
  const reg = await navigator.serviceWorker.register("/sw.js");
  if ((await Notification.requestPermission()) !== "granted") throw new Error("Notifications refusées");
  const { cle } = await api("/api/notif/cle");
  const brut = Uint8Array.from(atob(cle.replace(/-/g, "+").replace(/_/g, "/") + "==".slice(0, (4 - cle.length % 4) % 4)), c => c.charCodeAt(0));
  const ab = await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: brut });
  await api("/api/notif/abonner", { abonnement: ab.toJSON() });
}
function vueRecherche() {
  modale(`<h2>Rechercher</h2><div class="recherche"><input id="q" placeholder="Bots et messages…"></div><div id="res" style="margin-top:10px"></div>`, "recherche");
  const q = $("#q"); q.focus();
  let h;
  q.oninput = () => {
    clearTimeout(h);
    h = setTimeout(async () => {
      const t = q.value.trim().toLowerCase();
      const bots = etat.bots.filter(b => t && b.nom.toLowerCase().includes(t));
      const { resultats } = t.length > 1 ? await api(`/api/recherche?q=${encodeURIComponent(t)}`) : { resultats: [] };
      const surl = s => esc(s).replace(new RegExp(esc(t).replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), "gi"), m => `<mark>${m}</mark>`);
      $("#res").innerHTML = bots.map(b => `<button class="resultat" data-bot="${b.id}">${P.personnage(b.forme, b.couleur, 32, "neutre", b.id)}<div><div>${esc(b.nom)}</div><div class="r-t">${esc(b.mission || "")}</div></div></button>`).join("")
        + resultats.map(r => { const b = etat.bots.find(x => x.id === r.bot) || {}; return `<button class="resultat" data-bot="${r.bot}" data-m="${r.id}">${P.personnage(b.forme, b.couleur, 32, "neutre", b.id)}<div><div>${esc(r.nom)} <span class="r-heure">${new Date(r.t).toLocaleDateString("fr-FR")}</span></div><div class="r-t">${surl(r.texte)}</div></div></button>`; }).join("")
        || (t ? `<p style="color:var(--doux)">Aucun résultat</p>` : "");
      $("#res").querySelectorAll(".resultat").forEach(e => e.onclick = () => { fermer(); ouvrir(e.dataset.bot, e.dataset.m); });
    }, 160);
  };
}
$("#b-nouveau").onclick = () => vueBot(null);
$("#b-chercher").onclick = vueRecherche;
$("#b-routines").onclick = vueRoutines;
$("#b-moi").onclick = async e => {
  e.stopPropagation();
  const m = $("#menu-compte");
  if (!m.hidden) { m.hidden = true; return; }
  m.hidden = false;
  document.addEventListener("click", () => { m.hidden = true; }, { once: true });
};
$("#menu-compte").onclick = e => {
  const b = e.target.closest("[data-menu]"); if (!b) return;
  $("#menu-compte").hidden = true;
  ({ usage: vueCompte, mobile: vueMobile, routines: vueRoutines, signets: vueSignets, parametres: vueParametres })[b.dataset.menu]();
};
function vueMobile() {
  const url = "https://macbook-pro-de-bertrand-2.tail1e71d1.ts.net:8445/";
  modale(`<h2>Sur le téléphone</h2>
    <p class="note" style="font-size:14px;color:var(--doux)">claudebot reste sur ton Mac ; le téléphone y accède par Tailscale (réseau privé, rien d’ouvert sur Internet).</p>
    <h3>Adresse</h3><label class="champ"><input readonly value="${url}" onclick="this.select()"></label>
    <h3>Installer</h3><p class="note" style="font-size:14px;color:var(--doux)">Ouvre l’adresse dans Chrome ou Safari sur le téléphone, puis « Ajouter à l’écran d’accueil ». Dans le menu du compte, active les notifications.</p>
    <div class="pied"><span></span><div class="droite"><button class="bouton" id="m-copier">Copier l’adresse</button><button class="bouton principal" data-fermer>OK</button></div></div>`);
  $("#m-copier").onclick = () => navigator.clipboard.writeText(url).then(() => toast("Adresse copiée"));
}
async function vueParametres() {
  const p = (await api("/api/parametres")).parametres;
  const seg = (nom, opts) => `<div class="segment" data-seg="${nom}">${opts.map(([v, l]) => `<button type="button" data-v="${v}" class="${p[nom] === v ? "ok" : ""}">${l}</button>`).join("")}</div>`;
  const racine = document.documentElement, avant = { fond: racine.dataset.fond, pictos: racine.dataset.pictos };
  const apercu = () => `<div class="apercu-pictos">${etat.bots.slice(0, 8).map(b => P.personnage(b.forme, b.couleur, 34, "content")).join("")}</div>`;
  modale(`<h2>Paramètres</h2>
    <h3>Fond</h3>
    ${seg("fond", [["sombre", "Sombre"], ["clair", "Blanc"]])}
    <h3>Couleurs de l’équipe</h3>
    ${seg("pictos", [["couleurs", "Couleurs vives"], ["sobres", "Sobre : orange, gris, noir"]])}
    <div id="p-apercu">${apercu()}</div>
    <p class="note">« Sobre » reprend la palette d’Anthropic : orange argile, gris chauds et noir, pour les personnages comme pour les boutons et vos messages. Le réglage vaut pour toute l’équipe.</p>
    <div class="pied"><span></span><div class="droite"><button class="bouton" id="p-annuler">Annuler</button><button class="bouton principal" id="p-ok">Enregistrer</button></div></div>`, "parametres");
  const val = nom => { const b = $(`[data-seg="${nom}"] .ok`); return b ? b.dataset.v : p[nom]; };
  $("#modale").querySelectorAll("[data-seg]").forEach(s => s.onclick = e => {
    const b = e.target.closest("[data-v]"); if (!b) return;
    s.querySelectorAll("button").forEach(x => x.classList.toggle("ok", x === b));
    racine.dataset[s.dataset.seg] = b.dataset.v;  // live preview
    $("#p-apercu").innerHTML = apercu();
  });
  $("#p-annuler").onclick = () => { Object.assign(racine.dataset, avant); fermer(); };
  $("#p-ok").onclick = async () => {
    await api("/api/parametres", { fond: val("fond"), pictos: val("pictos") });
    location.reload();  // redraw every character with the new palette
  };
}
$("#entete").onclick = () => etat.courant && vueBot(etat.courant);

// phone: back button
const retour = document.createElement("button");
retour.className = "rond retour"; retour.innerHTML = '<svg viewBox="0 0 24 24"><path d="M15 5l-7 7 7 7"/></svg>';
retour.onclick = () => { document.querySelector("#app").classList.remove("dans-conv"); history.replaceState(null, "", "#"); };
$("#conv").prepend(retour);

// Fallback when the live stream does not get through (tunnel / proxy buffering): poll every 3 s.
let dernierFlux = 0;
async function rattraper() {
  if (Date.now() - dernierFlux < 20000 || document.hidden) return;
  try {
    await chargerBots();
    if (!etat.courant) return;
    const id = etat.courant, r = await api(`/api/bots/${id}/messages`);
    if (etat.courant !== id) return;
    const sig = x => x.messages.length + ":" + (x.messages.at(-1) || {}).id + ":" + JSON.stringify(Object.values(x.approbations || {}).map(a => a.decision));
    const avant = sig({ messages: etat.messages, approbations: etat.approbations });
    if (sig(r) !== avant || etat.occupe !== r.occupe) {
      Object.assign(etat, { messages: r.messages, approbations: r.approbations, annotations: r.annotations || {}, occupe: r.occupe, reflexion: r.occupe });
      dernierHtml = ""; $("#messages").dataset.h = ""; rendreMessages(true); majLive(); majEnvoi();
    }
  } catch (e) { /* next round */ }
}
setInterval(rattraper, 3000);

// ---------- start ----------
(async () => {
  if (window.shopify) document.body.classList.add("dans-admin");  // Sidekick's floating bar covers the bottom
  if (window.shopify) {  // first open in the admin: the server swaps the session token for an offline token
    const r = await api("/api/installer", {}).catch(e => ({ erreur: e.message }));
    if (r.shop) $("#nom-boutique").textContent = r.shop.replace(".myshopify.com", "");
    if (r.erreur) toast("Installation : " + r.erreur);
  } else api("/api/boutique").then(r => { if (r.shop) $("#nom-boutique").textContent = r.shop.replace(".myshopify.com", ""); }).catch(() => {});
  await chargerBots();
  const voulu = location.hash.slice(1);
  const id = etat.bots.some(b => b.id === voulu) ? voulu : etat.bots.some(b => b.id === memoire.dernier) ? memoire.dernier : (etat.bots[0] || {}).id;
  if (id && (window.innerWidth > 760 || voulu)) ouvrir(id); else if (id) { etat.courant = null; }
  brancher();
  if (!NATIF && "Notification" in window && Notification.permission === "default" && window.innerWidth > 760) {
    document.addEventListener("click", () => Notification.requestPermission(), { once: true });
  }
  setInterval(rendreCote, 60000); // moods drift (asleep after 3 days...)
})();
