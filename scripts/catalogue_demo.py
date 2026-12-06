"""Seed the DEV store with a fictional French fine-food catalogue and test orders.

Usage: python3 scripts/catalogue_demo.py            (after the app was opened once in the admin)
       python3 scripts/catalogue_demo.py --verifier (only print what is there)

Refuses to run on a store whose plan is not a development / partner test store.
The catalogue is deliberately imperfect so the agents have real work: empty or thin descriptions, missing SEO,
low stock, one out-of-stock product, customer notes on two orders.
Orders are created with sendReceipt=false: no e-mail leaves the store.
"""
import os
import random
import sys
import time

sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), ".."))
import boutique  # noqa: E402

MARQUE = "L'Épicerie des Collines (démo)"
TAG = "demo-equipe"
P = [  # title, type, price, stock, description (may be empty on purpose), seo title, seo description
    ("Rillettes de sardines au citron", "Conserves de poisson", "6.90", 34,
     "Des sardines pêchées en Atlantique, travaillées à la main avec du citron confit et une pointe de poivre. "
     "À tartiner sur du pain grillé à l'apéritif.\n\nBocal de 90 g. Après ouverture, à conserver au frais et à consommer "
     "sous 3 jours.", "Rillettes de sardines au citron confit, 90 g", "Rillettes artisanales de sardines au citron confit, "
     "à tartiner à l'apéritif. Bocal de 90 g."),
    ("Sardines millésimées à l'huile d'olive", "Conserves de poisson", "8.50", 3,
     "Sardines de l'année, mises en boîte à l'huile d'olive vierge extra. Elles s'affinent avec le temps.", "", ""),
    ("Terrine de campagne au piment d'Espelette", "Terrines", "5.90", 0, "Terrine.", "", ""),
    ("Confiture de cerises noires", "Confitures", "7.20", 18, "", "", ""),
    ("Miel de châtaignier 500 g", "Miels", "12.90", 6,
     "Un miel ambré, puissant, légèrement amer, récolté en lisière de forêt. Pot de 500 g.", "Miel de châtaignier 500 g", ""),
    ("Piment d'Espelette AOP en poudre 40 g", "Épices", "9.80", 52,
     "Piment d'Espelette AOP séché et moulu. Doux et parfumé, il remplace le poivre dans toute la cuisine. Pot de 40 g.", "", ""),
    ("Huile d'olive vierge extra 50 cl", "Huiles", "14.50", 22,
     "Huile d'olive vierge extra de première pression à froid, fruitée verte. Bouteille de 50 cl.", "Huile d'olive vierge extra 50 cl",
     "Huile d'olive vierge extra fruité vert, première pression à froid, bouteille de 50 cl."),
    ("Soupe de poissons de roche 780 g", "Soupes", "9.90", 2, "Soupe.", "", ""),
    ("Gâteau basque à la cerise", "Pâtisseries", "18.00", 9,
     "Pâte sablée au beurre, crème d'amande et confiture de cerises noires. Pour 6 personnes.", "", ""),
    ("Coffret découverte de l'épicerie", "Coffrets", "39.00", 11,
     "Rillettes de sardines, terrine, confiture de cerises noires et piment d'Espelette, dans une boîte cadeau.", "", ""),
    ("Chocolat noir 70 % tablette 100 g", "Chocolats", "5.50", 40, "", "", ""),
    ("Tapenade noire aux olives de Nyons", "Tartinables", "6.20", 15,
     "Olives noires, câpres et anchois, simplement mixés. Pot de 100 g.", "Tapenade noire 100 g", ""),
]
NOTES = {3: "Bonjour, ma commande n'est toujours pas arrivée et c'est pour un anniversaire samedi. Pouvez-vous me dire où elle en est ?",
         9: "C'est un cadeau : pouvez-vous ne pas mettre la facture dans le colis et ajouter un petit mot « Joyeux anniversaire Lucie » ?"}
PRENOMS = ["Claire", "Hugo", "Inès", "Julien", "Léa", "Marc", "Nina", "Olivier", "Pauline", "Romain", "Sophie", "Thomas"]


def verifier_boutique_de_test():
    shop = boutique.gql("{shop{name myshopifyDomain currencyCode plan{partnerDevelopment shopifyPlus displayName}}}")["shop"]
    if not (shop["plan"] or {}).get("partnerDevelopment"):
        sys.exit(f"REFUS : {shop['myshopifyDomain']} n'est pas une boutique de développement ({shop['plan']}).")
    print(f"Boutique de test : {shop['name']} ({shop['myshopifyDomain']})")
    return shop


def produits_existants():
    # no search query: the search index lags behind fresh writes (it caused duplicates on a rerun)
    return {p["titre"]: p for p in boutique.produits(None, 250) if TAG in p["tags"]}


def creer_produits(loc):
    deja = produits_existants()
    for titre, typ, prix, stock, desc, seo_t, seo_d in P:
        if titre in deja:
            continue
        entree = {
            "title": titre, "vendor": MARQUE, "productType": typ, "tags": [TAG, typ.lower()], "status": "ACTIVE",
            "descriptionHtml": "".join(f"<p>{x}</p>" for x in desc.split("\n\n") if x),
            "productOptions": [{"name": "Title", "values": [{"name": "Default Title"}]}],
            "variants": [{"optionValues": [{"optionName": "Title", "name": "Default Title"}], "price": prix,
                          "sku": "DEMO-" + "".join(w[0] for w in titre.split() if w[0].isalnum()).upper()[:8],
                          "inventoryItem": {"tracked": True},
                          "inventoryQuantities": [{"locationId": loc, "name": "available", "quantity": stock}]}],
        }
        if seo_t or seo_d:
            entree["seo"] = {"title": seo_t or None, "description": seo_d or None}
        r = boutique.gql("""mutation($i:ProductSetInput!){productSet(synchronous:true,input:$i){product{id} userErrors{field message}}}""",
                         {"i": entree})
        boutique._erreurs_utilisateur(r)
        print("  produit créé :", titre)


def creer_commandes(devise):
    if boutique.commandes(f"tag:{TAG}", 1):
        print("  commandes de démo déjà présentes")
        return
    random.seed(7)
    prods = [p for p in produits_existants().values() if p["stock_total"] and p["stock_total"] > 0]
    for i in range(18):
        jours = 29 - int(i * 1.6)
        lignes = random.sample(prods, k=random.choice([1, 1, 2, 3]))
        items = [{"variantId": p["variantes"][0]["id"], "quantity": random.choice([1, 1, 2])} for p in lignes]
        total = sum(float(next(p for p in lignes if p["variantes"][0]["id"] == it["variantId"])["variantes"][0]["prix"])
                    * it["quantity"] for it in items)
        prenom = PRENOMS[i % len(PRENOMS)]
        commande = {
            "lineItems": items, "financialStatus": "PAID", "tags": [TAG],
            "processedAt": time.strftime("%Y-%m-%dT10:%M:00Z", time.gmtime(time.time() - jours * 86400)),
            "fulfillmentStatus": "FULFILLED" if jours > 6 and i != 3 else None,
            "note": NOTES.get(i), "email": f"{prenom.lower()}.demo@example.com",
            "transactions": [{"kind": "SALE", "status": "SUCCESS",
                              "amountSet": {"shopMoney": {"amount": f"{total:.2f}", "currencyCode": devise}}}],
        }
        commande = {k: v for k, v in commande.items() if v is not None}
        opts = {"sendReceipt": False, "sendFulfillmentReceipt": False, "inventoryBehaviour": "BYPASS"}
        q = """mutation($o:OrderCreateOrderInput!,$x:OrderCreateOptionsInput){orderCreate(order:$o,options:$x){
               order{name} userErrors{field message}}}"""
        try:
            r = boutique._erreurs_utilisateur(boutique.gql(q, {"o": commande, "x": opts}))
        except boutique.ErreurShopify as e:
            if "email" not in str(e).lower() and "customer" not in str(e).lower():
                raise
            commande.pop("email")  # protected customer data not granted: orders without e-mail
            r = boutique._erreurs_utilisateur(boutique.gql(q, {"o": commande, "x": opts}))
        print("  commande créée :", r["orderCreate"]["order"]["name"], f"{total:.2f} {devise}", "(note client)" if i in NOTES else "")


if __name__ == "__main__":
    shop = verifier_boutique_de_test()
    if "--verifier" not in sys.argv:
        loc = boutique.emplacement_principal()
        creer_produits(loc)
        creer_commandes(shop["currencyCode"])
    ps = boutique.produits(f"tag:{TAG}", 250)
    print(f"{len(ps)} produits de démo, {len(boutique.commandes(f'tag:{TAG}', 250))} commandes de démo")
