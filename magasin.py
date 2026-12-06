"""Storage for claudebot: one folder per bot under data/bots/<id>/.

bot.json        identity (name, shape, color, mission, principal, claude session id, read marker)
messages.jsonl  conversation, one JSON object per line
memoire.md      long-term memory the bot writes to
routines.json   scheduled tasks
"""
import json
import os
import re
import threading
import time
import uuid

RACINE = os.path.dirname(os.path.abspath(__file__))
DATA = os.path.join(RACINE, "data")
BOTS = os.path.join(DATA, "bots")
VERROU = threading.RLock()

FORMES = ["xipiron", "galet", "goutte", "nuage", "etoile", "trefle", "maison", "coeur", "fleur", "bulle"]
COULEURS = ["noir", "bleu", "violet", "brun", "orange", "turquoise", "magenta", "vert", "jaune", "rouge"]


def _lire(chemin, defaut):
    try:
        with open(chemin, encoding="utf-8") as f:
            return json.load(f)
    except (OSError, ValueError):
        return defaut


def _ecrire(chemin, valeur):
    os.makedirs(os.path.dirname(chemin), exist_ok=True)
    tmp = chemin + ".tmp"
    with open(tmp, "w", encoding="utf-8") as f:
        json.dump(valeur, f, ensure_ascii=False, indent=1)
    os.replace(tmp, chemin)


def dossier(bot_id):
    if not re.fullmatch(r"[a-z0-9-]{4,64}", bot_id or ""):
        raise ValueError("identifiant de bot invalide")
    return os.path.join(BOTS, bot_id)


def maintenant_ms():
    return int(time.time() * 1000)


# ---------- bots ----------

def bot(bot_id):
    b = _lire(os.path.join(dossier(bot_id), "bot.json"), None)
    return b


def bots():
    with VERROU:
        if not os.path.isdir(BOTS):
            return []
        out = []
        for d in os.listdir(BOTS):
            b = _lire(os.path.join(BOTS, d, "bot.json"), None)
            if b and not b.get("supprime"):
                out.append(b)
        out.sort(key=lambda b: (not b.get("principal"), -(b.get("activite") or 0)))
        return out


def trouver(nom_ou_id):
    n = (nom_ou_id or "").strip().lower()
    for b in bots():
        if b["id"] == n or b["nom"].lower() == n:
            return b
    for b in bots():
        if b["nom"].lower().startswith(n):
            return b
    return None


def creer_bot(nom, forme=None, couleur=None, mission="", principal=False, bot_id=None, cree=None):
    with VERROU:
        nom = (nom or "").strip()[:60] or "Nouveau bot"
        existants = bots()
        i = len(existants)
        b = {
            "id": bot_id or uuid.uuid4().hex[:12],
            "nom": nom,
            "forme": forme if forme in FORMES else FORMES[i % len(FORMES)],
            "couleur": couleur if couleur in COULEURS else COULEURS[(i + 3) % len(COULEURS)],
            "mission": mission.strip(),
            "principal": bool(principal),
            "modele": "opus",
            "session": None,
            "cree": cree or maintenant_ms(),
            "activite": cree or maintenant_ms(),
            "lu": cree or maintenant_ms(),
        }
        if principal:
            for autre in existants:
                if autre.get("principal"):
                    maj_bot(autre["id"], principal=False)
        _ecrire(os.path.join(dossier(b["id"]), "bot.json"), b)
        if not os.path.exists(chemin_memoire(b["id"])):
            with open(chemin_memoire(b["id"]), "w", encoding="utf-8") as f:
                f.write(f"# Mémoire de {nom}\n\n")
        return b


def maj_bot(bot_id, **champs):
    with VERROU:
        b = bot(bot_id)
        if not b:
            raise KeyError(bot_id)
        for k, v in champs.items():
            if k in ("forme",) and v not in FORMES:
                continue
            if k in ("couleur",) and v not in COULEURS:
                continue
            b[k] = v
        _ecrire(os.path.join(dossier(bot_id), "bot.json"), b)
        return b


# ---------- messages ----------

def messages(bot_id, depuis=0):
    chemin = os.path.join(dossier(bot_id), "messages.jsonl")
    out = []
    try:
        with open(chemin, encoding="utf-8") as f:
            for ligne in f:
                try:
                    m = json.loads(ligne)
                except ValueError:
                    continue
                if m.get("t", 0) >= depuis:
                    out.append(m)
    except OSError:
        pass
    return out


def ajouter_message(bot_id, role, texte, **extra):
    with VERROU:
        m = {"id": uuid.uuid4().hex[:10], "t": extra.pop("t", None) or maintenant_ms(), "role": role,
             "texte": texte}
        m.update({k: v for k, v in extra.items() if v is not None})
        with open(os.path.join(dossier(bot_id), "messages.jsonl"), "a", encoding="utf-8") as f:
            f.write(json.dumps(m, ensure_ascii=False) + "\n")
        b = bot(bot_id)
        if b:
            b["activite"] = max(b.get("activite") or 0, m["t"])
            if role == "moi":
                b["lu"] = m["t"]
            _ecrire(os.path.join(dossier(bot_id), "bot.json"), b)
        return m


def resume(b):
    """Sidebar row: last visible line and unread count."""
    msgs = messages(b["id"])
    dernier = next((m for m in reversed(msgs) if m["role"] in ("bot", "moi", "autre_bot")), None)
    non_lus = sum(1 for m in msgs if m["role"] in ("bot", "autre_bot") and m["t"] > (b.get("lu") or 0))
    fin = next((m for m in reversed(msgs) if m["role"] not in ("action", "approbation")), None)
    apercu = re.sub(r"```choix[\s\S]*?```", "", (dernier or {}).get("texte", "")).strip()[:140]
    return {**b, "apercu": apercu, "non_lus": non_lus, "erreur": bool(fin and fin["role"] == "erreur")}


# ---------- annotations (reactions, bookmarks, pins) ----------

def annotations(bot_id):
    return _lire(os.path.join(dossier(bot_id), "annotations.json"), {})


def annoter(bot_id, mid, reaction=None, signet=None, epingle=None):
    with VERROU:
        a = annotations(bot_id)
        x = a.setdefault(mid, {})
        if reaction:
            r = x.setdefault("reactions", [])
            if reaction in r:
                r.remove(reaction)
            else:
                r.append(reaction)
        if signet is not None:
            x["signet"] = bool(signet)
        if epingle is not None:
            x["epingle"] = bool(epingle)
        a = {k: v for k, v in a.items() if v.get("reactions") or v.get("signet") or v.get("epingle")}
        _ecrire(os.path.join(dossier(bot_id), "annotations.json"), a)
        return a.get(mid, {})


# ---------- memory ----------

def chemin_memoire(bot_id):
    return os.path.join(dossier(bot_id), "memoire.md")


def memoire(bot_id):
    try:
        with open(chemin_memoire(bot_id), encoding="utf-8") as f:
            return f.read()
    except OSError:
        return ""


def memoriser(bot_id, texte):
    with VERROU:
        with open(chemin_memoire(bot_id), "a", encoding="utf-8") as f:
            f.write(f"\n- ({time.strftime('%d/%m/%Y')}) {texte.strip()}\n")


# ---------- routines ----------

JOURS = ["lun", "mar", "mer", "jeu", "ven", "sam", "dim"]


def routines(bot_id):
    return _lire(os.path.join(dossier(bot_id), "routines.json"), [])


def toutes_routines():
    out = []
    for b in bots():
        for r in routines(b["id"]):
            out.append({**r, "bot_id": b["id"], "bot_nom": b["nom"]})
    return out


def _sauver_routines(bot_id, rs):
    _ecrire(os.path.join(dossier(bot_id), "routines.json"), rs)


def creer_routine(bot_id, nom, heure, jours, consigne, actif=True):
    if not re.fullmatch(r"([01]\d|2[0-3]):[0-5]\d", heure or ""):
        raise ValueError("heure attendue au format HH:MM")
    jours = [j for j in (jours or JOURS) if j in JOURS] or JOURS
    with VERROU:
        rs = routines(bot_id)
        r = {"id": uuid.uuid4().hex[:8], "nom": nom.strip()[:80], "heure": heure, "jours": jours,
             "consigne": consigne.strip(), "actif": bool(actif), "derniere": None}
        rs.append(r)
        _sauver_routines(bot_id, rs)
        return r


def maj_routine(bot_id, routine_id, **champs):
    with VERROU:
        rs = routines(bot_id)
        for r in rs:
            if r["id"] == routine_id or r["nom"].lower() == str(routine_id).lower():
                for k, v in champs.items():
                    if k in ("nom", "heure", "jours", "consigne", "actif", "derniere") and v is not None:
                        r[k] = v
                _sauver_routines(bot_id, rs)
                return r
        raise KeyError("routine introuvable")


def supprimer_routine(bot_id, routine_id):
    with VERROU:
        rs = [r for r in routines(bot_id) if r["id"] != routine_id and r["nom"].lower() != str(routine_id).lower()]
        _sauver_routines(bot_id, rs)
