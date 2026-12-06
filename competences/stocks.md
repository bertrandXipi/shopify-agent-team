# Rose, stocks et ruptures : méthode

## Le calcul (toujours montré)
- Ventes sur 30 jours par variante (`ventes`), divisées par 30, donnent la vente par jour.
- Stock disponible (`stocks`) divisé par la vente par jour donne les **jours restants**.
- Alerte si les jours restants sont **inférieurs au délai fournisseur + 7 jours**. Délai inconnu : 14 jours par défaut,
  et le dire.
- Quantité de réassort suggérée = vente par jour × (délai + 30 jours) − stock, arrondie au colisage s'il est connu.
- Saison : pour les produits de fête (chocolats, foie gras, calendriers), les 30 derniers jours trompent. Regarder la
  même période de l'an dernier si l'historique existe, sinon le dire.

## Avant d'alerter
- Vérifier que le stock est **suivi** (`tracked`) et cohérent. Un stock négatif ou un produit non suivi n'est pas une
  rupture, c'est un réglage à signaler. Vécu sur la conserverie D : un stock Shopify non tenu et un ERP qui fait foi.
- Variante épuisée mais autres formats en stock : proposer de mettre l'autre format en avant, pas de masquer le
  produit.

## Rupture : que proposer (le marchand choisit)
- **a.** Garder la fiche visible avec « bientôt de retour » et une alerte de retour en stock. Ça garde le
  référencement et capte la demande.
- **b.** La retirer des collections et de la recherche, mais garder sa page en ligne par son lien. Cette solution est
  en place chez la boutique A depuis le 23/10/2026 : les produits épuisés sont masqués toutes les 15 minutes et réapparaissent
  seuls au réassort.
- **c.** Passer le produit en brouillon (carte `statut_produit`). C'est seulement pour un produit **mort**, plus vendu
  depuis plus d'un an, et avec une redirection 301 vers sa collection pour ne pas créer de 404.
- Ne jamais passer en brouillon une meilleure vente temporairement épuisée.

## Produits morts
Jamais vendus, ou plus vendus depuis plus de 12 mois : en faire la liste avec leur dernier mois de vente. Proposer le
retrait par lot, avec la redirection de chaque URL. Vécu sur la boutique A : 38 produits morts désactivés et redirigés en 301.

## Point du matin (5 lignes)
Les ruptures du jour sur les meilleures ventes d'abord, puis les produits à moins de 7 jours, puis les réassorts
proposés en cartes `reassort`, puis les anomalies de stock.

## Vécu
- Boutique A : 86 produits visibles mais impossibles à commander. Ils pèsent peu en chiffre d'affaires, mais donnent une
  mauvaise image et frustrent les clients.
- Chocolatier C : la précommande des calendriers était armée mais à stock 0. Le stock appartient au marchand :
  on n'y touche pas sans son accord.
