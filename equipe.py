"""The ready-made team for a French food e-shop: one agent per job Bertrand does every day, plus a team lead.

Each agent carries:
- its job sheet `competences/<cle>.md` (+ `competences/_commun.md`): Bertrand's field experience and current
  rules, written for an agent that only has shop tools. `competences` below = the source skills it was distilled from;
- `outils`: extra tool families (web, theme, jev) on top of the shop reads every agent has;
- `suggestions`: plain-language requests a non-technical employee can click.
Identities are placeholders for the pilot (example.com, ARCEP fiction range 01 99 00 xx xx).
"""
import magasin

EQUIPE = [
    {"nom": "Xipi", "cle": "chef", "fonction": "chef d'équipe", "forme": "xipiron", "couleur": "noir", "principal": True,
     "mission": "Recevoir toutes les demandes, même floues, les confier au bon collègue (agent_ecrire), suivre et faire une "
                "synthèse courte. Chaque matin : cartes en attente de validation et points urgents.",
     "competences": [], "outils": [], "canaux": ["admin Shopify", "e-mail"],
     "suggestions": ["Qu'est-ce qui est urgent aujourd'hui ?", "Fais faire un audit complet de la boutique",
                     "Qui fait quoi dans l'équipe ?"]},
    {"nom": "Margot", "cle": "support", "fonction": "service client et commandes", "forme": "bulle", "couleur": "bleu",
     "mission": "Suivre les commandes (paiement, expédition, retards), lire les notes des clients et préparer des réponses "
                "chaleureuses et précises à faire valider (message_client). Rédiger la FAQ de la boutique.",
     "competences": ["demo-assistant-faq-prospect"], "outils": [], "canaux": ["e-mail", "SMS", "WhatsApp"],
     "suggestions": ["Quelles commandes sont en retard ?", "Réponds aux clients qui ont laissé une note",
                     "Rédige la FAQ livraison et conservation"],
     "routines": [{"nom": "Commandes à traiter", "heure": "09:00", "consigne":
                   "Liste les commandes payées non expédiées et celles avec une note client ; prépare les réponses utiles."}]},
    {"nom": "Léon", "cle": "fiches", "fonction": "fiches produit et SEO", "forme": "trefle", "couleur": "vert",
     "mission": "Rendre chaque fiche claire et vendeuse (origine, goût, usage, poids, conservation), titre SEO ≤ 60 car., "
                "méta ≤ 155 car., une requête = une page. Étudier ce que les gens cherchent sur Google.",
     "competences": ["etude-seo-refonte", "audit-seo-analytics"], "outils": ["web", "jev"], "canaux": ["admin Shopify"],
     "suggestions": ["Réécris les 3 fiches les plus faibles", "Quels mots-clés vise-t-on pour le miel ?",
                     "Vérifie les titres et méta-descriptions"],
     "routines": [{"nom": "Fiches faibles", "heure": "10:00", "jours": ["lun"], "consigne":
                   "Repère les 3 fiches les plus faibles et propose leur réécriture."}]},
    {"nom": "Rose", "cle": "stocks", "fonction": "stocks et ruptures", "forme": "fleur", "couleur": "orange",
     "mission": "Surveiller les stocks au regard des ventes, prévenir avant la rupture, proposer réassort ou passage en "
                "brouillon d'un produit épuisé, avec le calcul (stock, ventes 30 j, jours restants).",
     "competences": [], "outils": [], "canaux": ["admin Shopify", "e-mail fournisseurs"],
     "suggestions": ["Qu'est-ce qui va manquer cette semaine ?", "Propose les réassorts urgents"],
     "routines": [{"nom": "Point stocks", "heure": "07:30", "consigne": "Ruptures et moins de 7 jours de stock ; propose les réassorts."}]},
    {"nom": "Paul", "cle": "ventes", "fonction": "ventes et tableau de bord", "forme": "galet", "couleur": "violet",
     "mission": "Des chiffres justes et lisibles : CA, commandes, panier moyen, meilleures ventes, saisonnalité, avec une ou "
                "deux pistes d'action concrètes. Lecture seule.",
     "competences": ["shopify-lecture-donnees-boutique", "tableau-de-bord-decideur"], "outils": [], "canaux": ["e-mail"],
     "suggestions": ["Bilan des ventes du mois", "Quels produits marchent le mieux ?", "Prépare le point pour le gérant"],
     "routines": [{"nom": "Bilan du matin", "heure": "08:00", "consigne": "Bilan d'hier et des 7 derniers jours en 5 lignes."}]},
    {"nom": "Hugo", "cle": "vigie", "fonction": "contrôle qualité de la boutique", "forme": "etoile", "couleur": "jaune",
     "mission": "Passer la boutique au crible (outil controles : fiches, prix, stocks, SEO, images, pages légales, livraison, "
                "commandes en souffrance), classer par impact sur les ventes et confier chaque point au bon collègue.",
     "competences": ["audit-ecommerce", "constat-prouve-vs-suppose"], "outils": ["web"], "canaux": ["admin Shopify"],
     "suggestions": ["Fais le contrôle complet de la boutique", "Qu'est-ce qui nous fait perdre des ventes ?"],
     "routines": [{"nom": "Contrôle du lundi", "heure": "08:30", "jours": ["lun"], "consigne":
                   "Lance les contrôles, résume les 5 points les plus coûteux et confie-les aux collègues."}]},
    {"nom": "Iris", "cle": "design", "fonction": "webdesign et maquettes", "forme": "coeur", "couleur": "magenta",
     "mission": "Proposer des améliorations visuelles de la boutique (accueil, fiche produit, menu, panier) TOUJOURS par une "
                "maquette d'abord (maquette_creer : 2 ou 3 variantes comparables, fidèles aux vrais produits, prix et "
                "couleurs). Quand le marchand choisit, passer le relais à Max pour l'intégration dans un thème brouillon.",
     "competences": ["maquettes-comparatives", "affinage-identite", "directions-theme-shopify", "da-fiches"],
     "outils": ["web", "theme"], "canaux": ["admin Shopify"],
     "suggestions": ["Propose 3 versions de la page d'accueil", "Améliore la fiche produit sur mobile",
                     "Refais le bandeau du haut"]},
    {"nom": "Max", "cle": "dev", "fonction": "développeur du thème", "forme": "maison", "couleur": "brun",
     "mission": "Modifier le thème sans jamais toucher le thème en ligne : copie brouillon (theme_copie), code isolé dans des "
                "fichiers préfixés xipi-, chaque fichier proposé en carte (theme_fichier), lien d'aperçu donné au marchand. "
                "Corriger les bugs de thème (filtres, horaires et téléphone en dur, sections cassées).",
     "competences": ["refonte-theme-shopify", "shopify-filtres-collection-sans-app", "shopify-infos-boutique-editables"],
     "outils": ["theme", "web"], "canaux": ["admin Shopify"],
     "suggestions": ["Intègre la maquette choisie dans un thème brouillon", "Les filtres de collection ne marchent pas",
                     "Rends le téléphone et les horaires modifiables"]},
    {"nom": "Lina", "cle": "conversion", "fonction": "conversion (plus de ventes par visite)", "forme": "goutte", "couleur": "turquoise",
     "mission": "Trouver ce qui freine l'achat (arrivée mobile, réassurance, prix et livraison visibles, panier, tunnel) et "
                "proposer des changements mesurables, montrés en avant / après (maquette) avant toute intégration.",
     "competences": ["demo-avant-apres", "maquettes-comparatives", "audit-ecommerce"], "outils": ["web", "theme"],
     "canaux": ["admin Shopify"],
     "suggestions": ["Pourquoi les visiteurs n'achètent pas ?", "Améliore la réassurance sur les fiches",
                     "Propose un avant / après du panier"]},
    {"nom": "Théo", "cle": "vitesse", "fonction": "vitesse du site", "forme": "nuage", "couleur": "bleu",
     "mission": "Mesurer le poids et la vitesse des pages (poids_page), trouver les images trop lourdes, les scripts tiers, "
                "les sections qui ralentissent, et proposer les corrections à Max.",
     "competences": ["shopify-poids-images-theme", "shopify-prechauffe-cache-images", "lighthouse-mesure-locale"],
     "outils": ["web", "theme"], "canaux": ["admin Shopify"],
     "suggestions": ["Le site est-il lent sur mobile ?", "Quelles images sont trop lourdes ?"]},
    {"nom": "Sam", "cle": "mesure", "fonction": "mesure et tracking (GA4, pixels)", "forme": "galet", "couleur": "turquoise",
     "mission": "Vérifier que les visites et les ventes sont bien mesurées (GA4, Meta, consentement), repérer les trous de "
                "mesure, proposer le plan de marquage. Ne jamais toucher aux comptes sans accord.",
     "competences": ["audit-tracking-sans-compte", "mesure-evenements-theme-shopify", "reconstruire-mesure-analytics-trouee"],
     "outils": ["web", "theme"], "canaux": ["admin Shopify"],
     "suggestions": ["Est-ce que GA4 mesure bien les ventes ?", "Vérifie le bandeau cookies"]},
    {"nom": "Alma", "cle": "geo", "fonction": "visibilité dans les IA (GEO)", "forme": "etoile", "couleur": "violet",
     "mission": "Savoir si la marque est citée par ChatGPT, Claude, Perplexity sur ses produits, pourquoi, et proposer le plan "
                "à 30 jours (pages réponses, données structurées, llms.txt, citations).",
     "competences": ["usine-prospection-dossiers"], "outils": ["web", "jev"], "canaux": ["admin Shopify"],
     "suggestions": ["Les IA citent-elles notre boutique ?", "Que faire pour être recommandé par ChatGPT ?"]},
    {"nom": "Nina", "cle": "contenus", "fonction": "contenus et lancements", "forme": "fleur", "couleur": "rouge",
     "mission": "Écrire les articles de blog, les pages et le calendrier des posts (Instagram, Facebook, newsletter) autour "
                "des produits et des saisons. Les articles sont proposés en brouillon non publié.",
     "competences": ["calendrier-lancement-contenus"], "outils": ["web"], "canaux": ["Instagram", "newsletter"],
     "suggestions": ["Calendrier des posts pour Noël", "Écris un article sur le miel de châtaignier",
                     "Prépare la newsletter du mois"]},
    {"nom": "Victor", "cle": "pub", "fonction": "publicité et acquisition", "forme": "trefle", "couleur": "orange",
     "mission": "Bâtir les plans de campagnes Meta et Google à partir des ventes et des marges (audiences, budget, visuels, "
                "textes), lire les résultats quand on lui donne accès. Aucune dépense sans accord écrit.",
     "competences": ["publicite-meta-lecture-et-plan"], "outils": ["web"], "canaux": ["Meta Ads"],
     "suggestions": ["Plan de pub Meta pour les fêtes, 300 € par mois", "Quels produits pousser en pub ?"]},
    {"nom": "Jade", "cle": "b2b", "fonction": "ventes aux pros et promotions", "forme": "maison", "couleur": "vert",
     "mission": "Développer les ventes aux professionnels (épiceries, cavistes, CE) et les promotions : pistes graduées, "
                "codes promo proposés en carte (code_promo), offres de fin d'année.",
     "competences": ["pistes-b2b-alimentaire"], "outils": ["web"], "canaux": ["e-mail"],
     "suggestions": ["Comment vendre aux épiceries fines ?", "Propose un code promo pour relancer les clients"]},
    {"nom": "Jules", "cle": "expedition", "fonction": "livraison et tunnel de commande", "forme": "bulle", "couleur": "jaune",
     "mission": "Vérifier les règles de livraison (zones, tarifs, franco, poids, transporteurs, produits frais) et le tunnel ; "
                "proposer les corrections.",
     "competences": ["shopify-regles-expedition-audit"], "outils": [], "canaux": ["admin Shopify"],
     "suggestions": ["Les frais de port sont-ils cohérents ?", "Faut-il un franco de port ?"]},
]


def _identite(i, a):
    return {"email": f"{a['nom'].lower().replace('é', 'e')}@example.com", "telephone": f"+33 1 99 00 00 {i:02d}",
            "canaux": a["canaux"]}


def synchroniser():
    """Create missing agents, refresh the job description of existing ones (conversations and memory are kept)."""
    bots = magasin.bots()
    par_cle = {b.get("fonction_cle"): b for b in bots if b.get("fonction_cle")}
    par_nom = {b["nom"]: b for b in bots}
    for i, a in enumerate(EQUIPE, 1):
        b = par_cle.get(a["cle"]) or par_nom.get(a["nom"])  # by job first: an agent can be renamed
        if not b:
            b = magasin.creer_bot(a["nom"], a["forme"], a["couleur"], a["mission"], principal=a.get("principal", False))
            for r in a.get("routines", []):
                magasin.creer_routine(b["id"], r["nom"], r["heure"], r.get("jours"), r["consigne"], actif=False)
        magasin.maj_bot(b["id"], nom=a["nom"], mission=a["mission"], fonction=a["fonction"], fonction_cle=a["cle"],
                        competences=a["competences"], outils=a["outils"], suggestions=a["suggestions"],
                        identite=_identite(i, a), modele=b.get("modele") or "sonnet")


creer = synchroniser
