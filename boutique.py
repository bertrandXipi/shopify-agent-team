"""Shopify layer: session tokens, token exchange, Admin GraphQL, read helpers, validated writes.

The offline access token lives in data/boutique.json (chmod 600, outside Git). It is never printed, logged or
handed to an agent: agents only see the results of the read helpers below, and every write goes through
`executer()` after a human validated it in the UI.
"""
import base64
import hashlib
import hmac
import json
import os
import time
import urllib.error
import urllib.request

RACINE = os.path.dirname(os.path.abspath(__file__))
DATA = os.path.join(RACINE, "data")
FICHIER = os.path.join(DATA, "boutique.json")
VERSION_API = os.environ.get("SHOPIFY_API_VERSION", "2025-10")


def _contexte_ssl():
    """python.org builds on macOS ship without system CAs: use certifi when it is there."""
    import ssl
    try:
        import certifi
        return ssl.create_default_context(cafile=certifi.where())
    except ImportError:  # python3 -I (agents' MCP) skips user site-packages: macOS system bundle
        return ssl.create_default_context(cafile="/etc/ssl/cert.pem" if os.path.exists("/etc/ssl/cert.pem") else None)


SSL = _contexte_ssl()


def cle_api():
    return os.environ.get("SHOPIFY_API_KEY", "")


def secret_api():
    return os.environ.get("SHOPIFY_API_SECRET", "")


# ---------- stored install ----------

def installation():
    try:
        with open(FICHIER, encoding="utf-8") as f:
            return json.load(f)
    except (OSError, ValueError):
        return {}


def sauver_installation(shop, jeton, scopes):
    os.makedirs(DATA, exist_ok=True)
    tmp = FICHIER + ".tmp"
    with open(os.open(tmp, os.O_WRONLY | os.O_CREAT | os.O_TRUNC, 0o600), "w", encoding="utf-8") as f:
        json.dump({"shop": shop, "jeton": jeton, "scopes": scopes, "t": int(time.time())}, f)
    os.replace(tmp, FICHIER)


def boutique():
    """Public view of the install (no token)."""
    i = installation()
    return {"shop": i.get("shop"), "scopes": i.get("scopes"), "installee": bool(i.get("jeton"))}


# ---------- session token (App Bridge id token, HS256 signed with the app secret) ----------

def _b64(s):
    return base64.urlsafe_b64decode(s + "=" * (-len(s) % 4))


def verifier_jeton_session(jwt):
    """Returns the payload of a valid App Bridge session token, else None."""
    secret = secret_api()
    if not jwt or not secret:
        return None
    try:
        tete, corps, sig = jwt.split(".")
        attendu = hmac.new(secret.encode(), f"{tete}.{corps}".encode(), hashlib.sha256).digest()
        if not hmac.compare_digest(attendu, _b64(sig)):
            return None
        p = json.loads(_b64(corps))
    except (ValueError, TypeError):
        return None
    now = time.time()
    if p.get("exp", 0) < now - 5 or p.get("nbf", 0) > now + 5 or p.get("aud") != cle_api():
        return None
    dest = str(p.get("dest", ""))
    if not dest.startswith("https://") or not dest.endswith(".myshopify.com"):
        return None
    p["shop"] = dest[len("https://"):]
    return p


def echanger_jeton(shop, id_token):
    """Token exchange (managed install): id token -> offline access token, stored in data/boutique.json."""
    corps = json.dumps({
        "client_id": cle_api(), "client_secret": secret_api(),
        "grant_type": "urn:ietf:params:oauth:grant-type:token-exchange",
        "subject_token": id_token, "subject_token_type": "urn:ietf:params:oauth:token-type:id_token",
        "requested_token_type": "urn:shopify:params:oauth:token-type:offline-access-token",
    }).encode()
    req = urllib.request.Request(f"https://{shop}/admin/oauth/access_token", data=corps, method="POST",
                                 headers={"Content-Type": "application/json", "Accept": "application/json"})
    with urllib.request.urlopen(req, timeout=20, context=SSL) as r:
        d = json.loads(r.read())
    sauver_installation(shop, d["access_token"], d.get("scope", ""))
    return {"shop": shop, "scopes": d.get("scope", "")}


def verifier_webhook(brut, signature):
    secret = secret_api()
    if not secret or not signature:
        return False
    attendu = base64.b64encode(hmac.new(secret.encode(), brut, hashlib.sha256).digest()).decode()
    return hmac.compare_digest(attendu, signature)


# ---------- GraphQL ----------

class ErreurShopify(Exception):
    pass


def gql(requete, variables=None):
    i = installation()
    if not i.get("jeton"):
        raise ErreurShopify("App pas encore installée : ouvre-la une fois dans l'admin Shopify.")
    req = urllib.request.Request(
        f"https://{i['shop']}/admin/api/{VERSION_API}/graphql.json",
        data=json.dumps({"query": requete, "variables": variables or {}}).encode(), method="POST",
        headers={"Content-Type": "application/json", "X-Shopify-Access-Token": i["jeton"]})
    try:
        with urllib.request.urlopen(req, timeout=30, context=SSL) as r:
            d = json.loads(r.read())
    except urllib.error.HTTPError as e:
        raise ErreurShopify(f"HTTP {e.code} : {e.read()[:300].decode('utf-8', 'replace')}")
    if d.get("errors"):
        raise ErreurShopify(json.dumps(d["errors"], ensure_ascii=False)[:500])
    return d["data"]


def _erreurs_utilisateur(res):
    for v in (res or {}).values():
        if isinstance(v, dict) and v.get("userErrors"):
            raise ErreurShopify("; ".join(f"{'.'.join(e.get('field') or [])} {e.get('message')}" for e in v["userErrors"]))
    return res


def _argent(m):
    m = (m or {}).get("shopMoney") or {}
    return float(m.get("amount") or 0)


# ---------- read helpers (what agents see) ----------

Q_PRODUITS = """query($n:Int!,$q:String){products(first:$n,query:$q,sortKey:TITLE){nodes{
 id title handle status vendor productType tags descriptionHtml totalInventory onlineStoreUrl
 seo{title description}
 variants(first:10){nodes{id title sku price compareAtPrice inventoryQuantity inventoryItem{id tracked}}}}}}"""


def produits(recherche=None, n=100):
    d = gql(Q_PRODUITS, {"n": min(int(n), 250), "q": recherche})
    out = []
    for p in d["products"]["nodes"]:
        texte = _sans_html(p.get("descriptionHtml") or "")
        out.append({
            "id": p["id"], "titre": p["title"], "handle": p["handle"], "statut": p["status"], "marque": p["vendor"],
            "type": p["productType"], "tags": p["tags"], "description": texte[:600],
            "longueur_description": len(texte), "seo_titre": (p.get("seo") or {}).get("title"),
            "seo_description": (p.get("seo") or {}).get("description"), "stock_total": p["totalInventory"],
            "variantes": [{"id": v["id"], "titre": v["title"], "sku": v["sku"], "prix": v["price"],
                           "prix_barre": v["compareAtPrice"], "stock": v["inventoryQuantity"],
                           "inventory_item": (v.get("inventoryItem") or {}).get("id")}
                          for v in p["variants"]["nodes"]],
        })
    return out


Q_COMMANDES = """query($n:Int!,$q:String){orders(first:$n,query:$q,sortKey:CREATED_AT,reverse:true){nodes{
 id name createdAt displayFinancialStatus displayFulfillmentStatus cancelledAt note tags
 totalPriceSet{shopMoney{amount currencyCode}}
 customer{id displayName}
 lineItems(first:30){nodes{title quantity sku variant{id}}}}}}"""


def commandes(recherche=None, n=100):
    d = gql(Q_COMMANDES, {"n": min(int(n), 250), "q": recherche})
    return [{
        "id": o["id"], "numero": o["name"], "date": o["createdAt"], "paiement": o["displayFinancialStatus"],
        "expedition": o["displayFulfillmentStatus"], "annulee": bool(o.get("cancelledAt")), "note": o.get("note"),
        "tags": o["tags"], "total": _argent(o["totalPriceSet"]),
        "devise": ((o["totalPriceSet"] or {}).get("shopMoney") or {}).get("currencyCode"),
        "client": (o.get("customer") or {}).get("displayName"),
        "articles": [{"titre": li["title"], "quantite": li["quantity"], "sku": li["sku"],
                      "variante": (li.get("variant") or {}).get("id")} for li in o["lineItems"]["nodes"]],
    } for o in d["orders"]["nodes"]]


def stocks(seuil=5):
    """Every tracked variant with its stock and its sales over the last 30 days (from orders)."""
    ventes = {}
    for o in commandes("created_at:>=" + time.strftime("%Y-%m-%d", time.localtime(time.time() - 30 * 86400)), 250):
        if o["annulee"]:
            continue
        for a in o["articles"]:
            if a["variante"]:
                ventes[a["variante"]] = ventes.get(a["variante"], 0) + a["quantite"]
    lignes = []
    for p in produits(n=250):
        for v in p["variantes"]:
            vendu = ventes.get(v["id"], 0)
            par_jour = vendu / 30
            lignes.append({
                "produit": p["titre"], "produit_id": p["id"], "statut_produit": p["statut"], "variante": v["titre"],
                "variante_id": v["id"], "sku": v["sku"], "stock": v["stock"], "vendu_30j": vendu,
                "jours_de_stock": round(v["stock"] / par_jour, 1) if par_jour and v["stock"] is not None else None,
                "alerte": (v["stock"] or 0) <= seuil, "inventory_item": v["inventory_item"],
            })
    lignes.sort(key=lambda x: (x["stock"] if x["stock"] is not None else 9999))
    return {"seuil": seuil, "lignes": lignes}


def ventes(jours=30):
    debut = time.strftime("%Y-%m-%d", time.localtime(time.time() - int(jours) * 86400))
    cs = [c for c in commandes("created_at:>=" + debut, 250) if not c["annulee"]]
    ca = round(sum(c["total"] for c in cs), 2)
    par_produit, par_jour = {}, {}
    for c in cs:
        j = c["date"][:10]
        par_jour[j] = round(par_jour.get(j, 0) + c["total"], 2)
        for a in c["articles"]:
            x = par_produit.setdefault(a["titre"], {"produit": a["titre"], "quantite": 0})
            x["quantite"] += a["quantite"]
    return {"periode_jours": int(jours), "depuis": debut, "commandes": len(cs), "chiffre_affaires": ca,
            "panier_moyen": round(ca / len(cs), 2) if cs else 0, "devise": cs[0]["devise"] if cs else None,
            "top_produits": sorted(par_produit.values(), key=lambda x: -x["quantite"])[:10],
            "par_jour": dict(sorted(par_jour.items()))}


def _sans_html(h):
    import re
    return re.sub(r"\s+", " ", re.sub(r"<[^>]+>", " ", h)).strip()


def emplacement_principal():
    d = gql("{locations(first:5){nodes{id name isActive}}}")
    for l in d["locations"]["nodes"]:
        if l["isActive"]:
            return l["id"]
    raise ErreurShopify("aucun entrepôt actif")


# ---------- full Admin API: free reads, any mutation as a validation card ----------
import re as _re_admin

# Never, even after validation: billing, app/staff/security plumbing, publishing a theme live, bulk blind writes.
MUTATIONS_INTERDITES = _re_admin.compile(
    r"^(app(Uninstall|Subscription|Purchase|Usage|Revoke)|webhookSubscription|eventBridge|pubSub|storefrontAccessToken|"
    r"staffMember|bulkOperationRun|themePublish|themeDelete|delegateAccessToken|shopifyPaymentsPayout)", _re_admin.I)
IRREVERSIBLES = _re_admin.compile(r"(Delete|Remove|Cancel|Refund|Capture|Complete|Close|Archive|Void|Unpublish|Bulk)", _re_admin.I)


def _sans_commentaires(q):
    return _re_admin.sub(r"#[^\n]*", "", q or "")


def _operation(q):
    s = _sans_commentaires(q).strip()
    if s.startswith("{"):
        return "query"
    m = _re_admin.match(r"(query|mutation|subscription)\b", s)
    return m.group(1) if m else ""


def champs_racine(q):
    """Top-level fields of the operation (the mutations it runs)."""
    s = _sans_commentaires(q)
    i = s.find("{")
    if i < 0:
        return []
    out, prof, j = [], 0, i
    while j < len(s):
        c = s[j]
        if c == "{":
            prof += 1
        elif c == "}":
            prof -= 1
        elif c == "(" and prof == 1:  # skip arguments
            k = 1
            while k and j + 1 < len(s):
                j += 1
                k += {"(": 1, ")": -1}.get(s[j], 0)
        elif prof == 1:
            m = _re_admin.match(r"(\w+)\s*:\s*(\w+)|(\w+)", s[j:])
            if m:
                out.append(m.group(2) or m.group(3))
                j += m.end() - 1
        j += 1
    return out


def lire_admin(requete, variables=None, max_car=30000):
    """Any read-only Admin GraphQL query (agents: same reach as the merchant, minus the protected data Shopify withholds)."""
    if _operation(requete) != "query":
        raise ErreurShopify("lecture seulement : une requête « query { … } ». Pour modifier : proposer_action type admin_graphql.")
    txt = json.dumps(gql(requete, variables), ensure_ascii=False)
    return {"donnees": json.loads(txt)} if len(txt) <= max_car else {"tronque": True, "debut": txt[:max_car]}


_SCHEMA = {}


def schema_admin(nom):
    """Exact shape of a mutation, query or type of the Admin API (version used by the app)."""
    if "mutations" not in _SCHEMA:
        champs = "name description args{name type{kind name ofType{kind name ofType{kind name ofType{name}}}}}"
        d = gql("{__schema{mutationType{fields{%s}} queryType{fields{%s}}}}" % (champs, champs))["__schema"]
        _SCHEMA["mutations"] = {f["name"]: f for f in d["mutationType"]["fields"]}
        _SCHEMA["requetes"] = {f["name"]: f for f in d["queryType"]["fields"]}

    def typ(t):
        if not t:
            return ""
        if t.get("kind") == "NON_NULL":
            return typ(t.get("ofType")) + "!"
        if t.get("kind") == "LIST":
            return "[" + typ(t.get("ofType")) + "]"
        return t.get("name") or typ(t.get("ofType"))

    def base(t):
        while t and not t.get("name"):
            t = t.get("ofType")
        return (t or {}).get("name")

    for genre in ("mutations", "requetes"):
        f = _SCHEMA[genre].get(nom)
        if f:
            entrees = {}
            for a in f["args"]:
                n = base(a["type"])
                if n and n not in entrees:
                    t = gql("query($n:String!){__type(name:$n){kind inputFields{name description type{kind name ofType{kind name ofType{kind name ofType{name}}}}} enumValues{name}}}",
                            {"n": n})["__type"]
                    if t and t["kind"] in ("INPUT_OBJECT", "ENUM"):
                        entrees[n] = [f"{x['name']}: {typ(x['type'])}" for x in t.get("inputFields") or []] or \
                            [e["name"] for e in t.get("enumValues") or []]
            return {"genre": genre[:-1], "nom": nom, "description": (f["description"] or "")[:600],
                    "arguments": [f"{a['name']}: {typ(a['type'])}" for a in f["args"]], "types_entree": entrees,
                    "version_api": VERSION_API}
    t = gql("query($n:String!){__type(name:$n){kind description fields{name type{kind name ofType{kind name ofType{name}}}} "
            "inputFields{name type{kind name ofType{kind name ofType{name}}}} enumValues{name}}}", {"n": nom})["__type"]
    if t:
        return {"genre": "type", "nom": nom, "kind": t["kind"], "description": (t["description"] or "")[:400],
                "champs": [f"{x['name']}: {typ(x['type'])}" for x in (t.get("fields") or t.get("inputFields") or [])],
                "valeurs": [e["name"] for e in t.get("enumValues") or []]}
    proches = [n for n in list(_SCHEMA["mutations"]) + list(_SCHEMA["requetes"]) if nom.lower()[:4] in n.lower()][:25]
    return {"erreur": f"« {nom} » inconnu dans l'API {VERSION_API}", "proches": proches}


def verifier_mutation(v):
    q = v.get("mutation") or ""
    if _operation(q) != "mutation":
        raise ErreurShopify("valeurs.mutation doit être une opération « mutation … { … } »")
    noms = champs_racine(q)
    if not noms:
        raise ErreurShopify("aucune mutation trouvée")
    for n in noms:
        if MUTATIONS_INTERDITES.match(n):
            raise ErreurShopify(f"refus : {n} n'est jamais fait par l'équipe (facturation, accès, publication du thème en ligne)")
    if not isinstance(v.get("variables") or {}, dict):
        raise ErreurShopify("valeurs.variables doit être un objet JSON")
    return noms


# ---------- writes: only ever called after a human validated the proposal ----------

def avant(type_, cible, valeurs=None):
    """Current values for the 'before / after' shown on the validation card."""
    if type_ in ("fiche_produit", "statut_produit"):
        p = gql("query($id:ID!){product(id:$id){title status descriptionHtml seo{title description}}}", {"id": cible})["product"]
        if not p:
            raise ErreurShopify("produit introuvable")
        return {"titre": p["title"], "statut": p["status"], "description": _sans_html(p["descriptionHtml"] or ""),
                "seo_titre": p["seo"]["title"], "seo_description": p["seo"]["description"]}
    if type_ in ("prix", "reassort"):
        v = gql("query($id:ID!){productVariant(id:$id){title price inventoryQuantity product{title} inventoryItem{id}}}",
                {"id": cible})["productVariant"]
        if not v:
            raise ErreurShopify("variante introuvable")
        return {"produit": v["product"]["title"], "variante": v["title"], "prix": v["price"],
                "stock": v["inventoryQuantity"], "inventory_item": v["inventoryItem"]["id"]}
    if type_ in ("theme_copie", "theme_fichier"):
        th = _theme(cible)
        out = {"theme": th["name"], "role": th["role"]}
        if type_ == "theme_fichier":
            if th["role"] == "MAIN":
                raise ErreurShopify("refus : c'est le thème en ligne. Propose d'abord theme_copie, puis écris dans la copie.")
            try:
                out["contenu"] = theme_lire(cible, (valeurs or {}).get("fichier", ""), 6000)["contenu"]
            except ErreurShopify:
                out["contenu"] = "(nouveau fichier)"
        return out
    if type_ == "admin_graphql":
        noms = verifier_mutation(valeurs or {})
        out = {"mutations": noms, "irreversible": [n for n in noms if IRREVERSIBLES.search(n)]}
        if not (valeurs or {}).get("lecture_avant"):
            raise ErreurShopify("ajoute valeurs.lecture_avant : une query qui montre l'état actuel de ce que tu modifies "
                                "(le marchand voit l'avant, et l'après est relu avec la même query après validation)")
        if True:
            out["etat_avant"] = json.dumps(lire_admin(valeurs["lecture_avant"], valeurs.get("variables_lecture"), 8000),
                                           ensure_ascii=False, indent=1)[:8000]
        return out
    if type_ == "article_blog":
        b = gql("query($id:ID!){blog(id:$id){title}}", {"id": cible})["blog"]
        if not b:
            raise ErreurShopify("blog introuvable (cible = id du blog, voir contenus)")
        return {"blog": b["title"]}
    return {}


def executer(prop):
    """Apply a validated proposal. Returns a short result text."""
    t, c, v = prop["type"], prop["cible"], prop["valeurs"]
    if t == "fiche_produit":
        entree = {"id": c}
        if v.get("description"):
            entree["descriptionHtml"] = v["description"] if "<" in v["description"] else \
                "".join(f"<p>{x.strip()}</p>" for x in v["description"].split("\n\n") if x.strip())
        if v.get("titre"):
            entree["title"] = v["titre"]
        seo = {k2: v[k1] for k1, k2 in (("seo_titre", "title"), ("seo_description", "description")) if v.get(k1)}
        if seo:
            entree["seo"] = seo
        _erreurs_utilisateur(gql("mutation($p:ProductUpdateInput!){productUpdate(product:$p){product{id} userErrors{field message}}}",
                                 {"p": entree}))
        return "Fiche produit mise à jour sur Shopify."
    if t == "statut_produit":
        if v.get("statut") not in ("ACTIVE", "DRAFT", "ARCHIVED"):
            raise ErreurShopify("statut attendu : ACTIVE, DRAFT ou ARCHIVED")
        _erreurs_utilisateur(gql("mutation($p:ProductUpdateInput!){productUpdate(product:$p){product{id status} userErrors{field message}}}",
                                 {"p": {"id": c, "status": v["statut"]}}))
        return f"Produit passé en {v['statut']}."
    if t == "prix":
        pid = gql("query($id:ID!){productVariant(id:$id){product{id}}}", {"id": c})["productVariant"]["product"]["id"]
        _erreurs_utilisateur(gql("""mutation($p:ID!,$v:[ProductVariantsBulkInput!]!){productVariantsBulkUpdate(productId:$p,variants:$v){
            productVariants{id price} userErrors{field message}}}""", {"p": pid, "v": [{"id": c, "price": str(v["prix"])}]}))
        return f"Prix passé à {v['prix']} €."
    if t == "reassort":
        item = avant("prix", c)["inventory_item"]
        _erreurs_utilisateur(gql("""mutation($i:InventoryAdjustQuantitiesInput!){inventoryAdjustQuantities(input:$i){
            inventoryAdjustmentGroup{id} userErrors{field message}}}""",
                                 {"i": {"reason": "received", "name": "available", "changes": [
                                     {"delta": int(v["quantite"]), "inventoryItemId": item, "locationId": emplacement_principal()}]}}))
        return f"Stock augmenté de {int(v['quantite'])} unités."
    if t == "theme_copie":
        src = _theme(c)
        nom = (v.get("nom") or f"{src['name']} · brouillon équipe")[:50]
        out = cli_theme("duplicate", "--theme", c.rsplit("/", 1)[-1], "--name", nom, "--force", "--json", timeout=300)
        try:
            d = json.loads(out[out.index("{"):])
            nid = f"gid://shopify/OnlineStoreTheme/{(d.get('theme') or d).get('id')}"
        except ValueError:
            nid = next((t["id"] for t in themes() if t["nom"] == nom), None)
        return f"Copie brouillon créée : « {nom} » ({nid}). Aperçu : {apercu_theme(nid) if nid else '—'}"
    if t == "theme_fichier":
        th = _theme(c)
        if th["role"] in ("MAIN", "DEVELOPMENT_LOCKED", "LOCKED"):
            raise ErreurShopify("refus : on ne modifie jamais le thème en ligne, seulement une copie non publiée")
        import re as _re
        f = v["fichier"]
        if not _re.fullmatch(r"(assets|blocks|config|layout|locales|sections|snippets|templates)/[\w.\-/]+", f) or ".." in f:
            raise ErreurShopify("nom de fichier de thème invalide")
        num = c.rsplit("/", 1)[-1]
        dossier = os.path.join(DATA, "themes", num)
        os.makedirs(os.path.dirname(os.path.join(dossier, f)), exist_ok=True)
        with open(os.path.join(dossier, f), "w", encoding="utf-8") as h:
            h.write(v["contenu"])
        cli_theme("push", "--theme", num, "--path", dossier, "--only", f, "--nodelete", timeout=300)
        return f"Fichier {f} écrit dans « {th['name']} » (non publié). Aperçu : {apercu_theme(c)}"
    if t == "article_blog":
        r = _erreurs_utilisateur(gql("""mutation($a:ArticleCreateInput!){articleCreate(article:$a){article{id title}
            userErrors{field message}}}""", {"a": {"blogId": c, "title": v["titre"], "body": v["contenu"], "isPublished": False,
                                                    "author": {"name": v.get("auteur") or "L'équipe"},
                                                    **({"summary": v["resume"]} if v.get("resume") else {})}}))
        return f"Article « {r['articleCreate']['article']['title']} » créé en brouillon (non publié)."
    if t == "code_promo":
        debut = v.get("debut") or time.strftime("%Y-%m-%dT00:00:00Z", time.gmtime())
        valeur = {"percentage": float(v["pourcentage"]) / 100} if v.get("pourcentage") else \
            {"discountAmount": {"amount": str(v["montant"]), "appliesOnEachItem": False}}
        entree = {"title": v.get("titre") or v["code"], "code": v["code"], "startsAt": debut,
                  "customerSelection": {"all": True}, "customerGets": {"value": valeur, "items": {"all": True}},
                  "appliesOncePerCustomer": bool(v.get("une_fois_par_client", True))}
        if v.get("fin"):
            entree["endsAt"] = v["fin"]
        if v.get("minimum"):
            entree["minimumRequirement"] = {"subtotal": {"greaterThanOrEqualToSubtotal": str(v["minimum"])}}
        _erreurs_utilisateur(gql("""mutation($d:DiscountCodeBasicInput!){discountCodeBasicCreate(basicCodeDiscount:$d){
            codeDiscountNode{id} userErrors{field message}}}""", {"d": entree}))
        return f"Code promo {v['code']} créé."
    if t == "admin_graphql":
        verifier_mutation(v)
        r = _erreurs_utilisateur(gql(v["mutation"], v.get("variables") or {}))
        txt = "Appliqué sur Shopify : " + json.dumps(r, ensure_ascii=False)[:600]
        if v.get("lecture_apres") or v.get("lecture_avant"):
            try:
                prop["apres"] = json.dumps(lire_admin(v.get("lecture_apres") or v["lecture_avant"], v.get("variables_lecture"), 8000),
                                           ensure_ascii=False, indent=1)[:8000]
            except ErreurShopify as e:
                prop["apres"] = f"(relecture impossible : {e})"
        return txt
    if t == "message_client":
        # No e-mail leaves the app in the pilot: the validated answer is kept as a ready-to-send draft.
        return "Réponse validée et rangée dans les brouillons (aucun e-mail envoyé)."
    raise ErreurShopify(f"type d'action inconnu : {t}")


# ---------- theme (read; writes only on an unpublished copy, after validation) ----------

def themes():
    return [{"id": t["id"], "nom": t["name"], "role": t["role"], "maj": t["updatedAt"]}
            for t in gql("{themes(first:20){nodes{id name role updatedAt}}}")["themes"]["nodes"]]


def theme_fichiers(theme_id, prefixe=None):
    out, apres = [], None
    for _ in range(10):
        d = gql("""query($id:ID!,$a:String){theme(id:$id){files(first:250,after:$a){nodes{filename size updatedAt}
                   pageInfo{hasNextPage endCursor}}}}""", {"id": theme_id, "a": apres})["theme"]["files"]
        out += [f for f in d["nodes"] if not prefixe or f["filename"].startswith(prefixe)]
        if not d["pageInfo"]["hasNextPage"]:
            break
        apres = d["pageInfo"]["endCursor"]
    return out


def theme_lire(theme_id, fichier, max_car=40000):
    d = gql("""query($id:ID!,$f:[String!]){theme(id:$id){files(first:1,filenames:$f){nodes{filename size
               body{... on OnlineStoreThemeFileBodyText{content}}}}}}""", {"id": theme_id, "f": [fichier]})
    n = (d["theme"]["files"]["nodes"] or [None])[0]
    if not n:
        raise ErreurShopify("fichier introuvable dans ce thème")
    c = (n.get("body") or {}).get("content")
    return {"fichier": n["filename"], "taille": n["size"], "contenu": c[:max_car] if c is not None else None,
            "tronque": bool(c and len(c) > max_car), "binaire": c is None}


def _theme(theme_id):
    t = gql("query($id:ID!){theme(id:$id){id name role}}", {"id": theme_id})["theme"]
    if not t:
        raise ErreurShopify("thème introuvable")
    return t


def cli_theme(*args, timeout=180):
    """Theme writes go through the Shopify CLI (the operator's store session): the Admin API refuses theme mutations
    to apps without a special exemption from Shopify. Never --allow-live, never --publish."""
    import subprocess
    if any(a in ("--allow-live", "-a", "--publish", "-p", "--live", "-l") for a in args):
        raise ErreurShopify("refus : jamais sur le thème en ligne")
    env = {k: v for k, v in os.environ.items() if not k.startswith("SHOPIFY_API_")}
    env["PATH"] = "/opt/homebrew/bin:/usr/local/bin:" + env.get("PATH", "/usr/bin:/bin")
    r = subprocess.run(["shopify", "theme", *args, "--store", installation()["shop"], "--no-color"],
                       capture_output=True, text=True, timeout=timeout, env=env, stdin=subprocess.DEVNULL)
    if r.returncode:
        raise ErreurShopify("CLI Shopify : " + (r.stderr or r.stdout).strip()[-400:])
    return r.stdout


def apercu_theme(theme_id):
    num = theme_id.rsplit("/", 1)[-1]
    return f"https://{installation().get('shop')}/?preview_theme_id={num}"


# ---------- deterministic checks (fast path, no LLM): what Hugo reads ----------

def controles():
    ps = gql("""{products(first:250){nodes{id title status totalInventory productType tags descriptionHtml
        seo{title description} media(first:5){nodes{alt}} variants(first:20){nodes{sku price compareAtPrice
        inventoryQuantity inventoryPolicy inventoryItem{tracked}}}}}}""")["products"]["nodes"]
    pb = []

    def ajout(gravite, code, texte, produit=None, collegue=None):
        pb.append({"gravite": gravite, "code": code, "constat": texte, "produit": produit, "pour": collegue})
    titres = {}
    for p in ps:
        t, actif = p["title"], p["status"] == "ACTIVE"
        titres.setdefault(t.lower(), []).append(p["id"])
        desc = _sans_html(p["descriptionHtml"] or "")
        if actif and not p["media"]["nodes"]:
            ajout(1, "P01", "produit en ligne sans photo", t, "Iris")
        if any(not m.get("alt") for m in p["media"]["nodes"]):
            ajout(3, "P02", "photo sans texte alternatif", t, "Léon")
        if len(desc) < 150:
            ajout(2, "P03", f"description trop courte ({len(desc)} caractères)", t, "Léon")
        if not (p["seo"] or {}).get("title"):
            ajout(2, "S01", "titre SEO vide", t, "Léon")
        elif len(p["seo"]["title"]) > 60:
            ajout(3, "S02", f"titre SEO trop long ({len(p['seo']['title'])} car.)", t, "Léon")
        if not (p["seo"] or {}).get("description"):
            ajout(2, "S03", "méta-description vide", t, "Léon")
        if not p["productType"]:
            ajout(3, "P04", "pas de type de produit (filtres, Google Shopping)", t, "Léon")
        for v in p["variants"]["nodes"]:
            prix = float(v["price"] or 0)
            if prix <= 0:
                ajout(1, "X01", "prix à 0", t, "Paul")
            if v["compareAtPrice"] and float(v["compareAtPrice"]) <= prix:
                ajout(2, "X02", "prix barré inférieur ou égal au prix", t, "Paul")
            if not v["sku"]:
                ajout(3, "P05", "variante sans référence (SKU)", t, "Rose")
            if not (v.get("inventoryItem") or {}).get("tracked"):
                ajout(3, "K03", "stock non suivi", t, "Rose")
            q = v["inventoryQuantity"] or 0
            if actif and q <= 0 and v["inventoryPolicy"] == "DENY":
                ajout(1, "K01", "en ligne mais en rupture (invendable)", t, "Rose")
            elif actif and 0 < q <= 5:
                ajout(2, "K02", f"stock bas ({q})", t, "Rose")
        if p["status"] == "DRAFT" and (p["totalInventory"] or 0) > 0:
            ajout(3, "P06", "en brouillon alors qu'il y a du stock (oubli de mise en ligne ?)", t, "Léon")
    for t, ids in titres.items():
        if len(ids) > 1:
            ajout(2, "P07", f"{len(ids)} produits portent le même titre", t, "Léon")
    try:
        pol = gql("{shop{shopPolicies{type body}}}")["shop"]["shopPolicies"]
        presentes = {x["type"] for x in pol if _sans_html(x.get("body") or "")}
        for typ, nom in (("REFUND_POLICY", "politique de retour"), ("TERMS_OF_SERVICE", "CGV"),
                         ("SHIPPING_POLICY", "politique de livraison"), ("PRIVACY_POLICY", "confidentialité"),
                         ("LEGAL_NOTICE", "mentions légales")):
            if typ not in presentes:
                ajout(1 if typ in ("TERMS_OF_SERVICE", "LEGAL_NOTICE") else 2, "L01", f"{nom} absente", None, "Margot")
    except ErreurShopify:
        pass
    try:
        z = expedition()
        if not any("FR" in g["pays"] for g in z["zones"]):
            ajout(1, "E01", "aucune zone de livraison ne couvre la France", None, "Jules")
    except ErreurShopify as e:
        ajout(3, "E00", f"livraison non lisible : {str(e)[:80]}", None, "Jules")
    try:
        vieilles = commandes("fulfillment_status:unfulfilled financial_status:paid created_at:<"
                             + time.strftime("%Y-%m-%d", time.localtime(time.time() - 3 * 86400)), 50)
        if vieilles:
            ajout(1, "C01", f"{len(vieilles)} commande(s) payée(s) non expédiée(s) depuis plus de 3 jours", None, "Margot")
    except ErreurShopify as e:
        ajout(3, "C00", f"commandes non lisibles : {str(e)[:100]}", None, "Xipi")
    pb.sort(key=lambda x: x["gravite"])
    return {"produits_controles": len(ps), "problemes": len(pb), "par_gravite": {g: sum(1 for x in pb if x["gravite"] == g)
            for g in (1, 2, 3)}, "legende": "1 = fait perdre des ventes, 2 = freine, 3 = à soigner", "liste": pb[:150]}


def expedition():
    d = gql("""{deliveryProfiles(first:10){nodes{name default profileLocationGroups{locationGroupZones(first:30){nodes{
        zone{name countries{code{countryCode}}} methodDefinitions(first:20){nodes{name active
        rateProvider{... on DeliveryRateDefinition{price{amount currencyCode}}}
        methodConditions{field operator conditionCriteria{__typename ... on MoneyV2{amount} ... on Weight{value unit}}}}}}}}}}}""")
    zones = []
    for prof in d["deliveryProfiles"]["nodes"]:
        for g in prof["profileLocationGroups"]:
            for z in g["locationGroupZones"]["nodes"]:
                zones.append({"profil": prof["name"], "zone": z["zone"]["name"],
                              "pays": [c["code"]["countryCode"] for c in z["zone"]["countries"]],
                              "tarifs": [{"nom": m["name"], "actif": m["active"],
                                          "prix": ((m.get("rateProvider") or {}).get("price") or {}).get("amount"),
                                          "conditions": [{"champ": c["field"], "op": c["operator"],
                                                          "valeur": c["conditionCriteria"]} for c in m["methodConditions"]]}
                                         for m in z["methodDefinitions"]["nodes"]]})
    return {"zones": zones}


def contenus():
    d = gql("""{pages(first:50){nodes{id title handle isPublished bodySummary}}
               blogs(first:5){nodes{id title handle articles(first:30){nodes{id title isPublished publishedAt}}}}}""")
    return {"pages": d["pages"]["nodes"], "blogs": d["blogs"]["nodes"]}


def remises():
    d = gql("""{discountNodes(first:50){nodes{id discount{__typename
        ... on DiscountCodeBasic{title status startsAt endsAt codes(first:3){nodes{code}}}
        ... on DiscountAutomaticBasic{title status startsAt endsAt}
        ... on DiscountCodeFreeShipping{title status startsAt endsAt codes(first:3){nodes{code}}}
        ... on DiscountAutomaticFreeShipping{title status startsAt endsAt}}}}}""")
    return [{"id": n["id"], **(n["discount"] or {})} for n in d["discountNodes"]["nodes"]]


def poids_page(url):
    """Weight of a public page: HTML, images, scripts, styles (sizes from HEAD requests, capped). No browser."""
    import re
    import urllib.parse
    if not url.startswith("http"):
        url = "https://" + url
    req = urllib.request.Request(url, headers={"User-Agent": "Mozilla/5.0 (equipe-ecommerce audit)"})
    t0 = time.time()
    with urllib.request.urlopen(req, timeout=20, context=SSL) as r:
        html = r.read()
        final = r.geturl()
    ttfb = round(time.time() - t0, 2)
    texte = html.decode("utf-8", "replace")
    if "password" in final and "/password" in final:
        return {"erreur": "boutique protégée par mot de passe : page publique non mesurable"}
    res = {"img": set(re.findall(r'<img[^>]+src="([^"]+)"', texte)),
           "script": set(re.findall(r'<script[^>]+src="([^"]+)"', texte)),
           "css": set(re.findall(r'<link[^>]+rel="stylesheet"[^>]+href="([^"]+)"', texte))}
    tailles = []
    for typ, urls in res.items():
        for u in list(urls)[:40]:
            u = urllib.parse.urljoin(final, u.replace("&amp;", "&"))
            try:
                h = urllib.request.Request(u, method="HEAD", headers={"User-Agent": "Mozilla/5.0"})
                with urllib.request.urlopen(h, timeout=10, context=SSL) as r2:
                    n = int(r2.headers.get("Content-Length") or 0)
            except Exception:
                n = 0
            tailles.append({"type": typ, "url": u[:160], "ko": round(n / 1024, 1),
                            "tiers": urllib.parse.urlparse(u).netloc not in (urllib.parse.urlparse(final).netloc, "cdn.shopify.com")})
    tailles.sort(key=lambda x: -x["ko"])
    return {"url": final, "temps_reponse_s": ttfb, "html_ko": round(len(html) / 1024, 1),
            "total_mesure_ko": round(len(html) / 1024 + sum(x["ko"] for x in tailles), 1),
            "scripts_tiers": sorted({urllib.parse.urlparse(x["url"]).netloc for x in tailles if x["tiers"] and x["type"] == "script"}),
            "plus_lourds": tailles[:15], "images_sans_lazy": len(re.findall(r'<img(?![^>]*loading="lazy")[^>]*>', texte))}
