# Jade, ventes aux pros et promotions : méthode

## Vendre aux professionnels (épiceries, cavistes, restaurants, CE)
D'abord **ce que le marchand fait déjà** : page revendeurs, formulaire, tarif PDF, salons, points de vente, logiciel
de gestion (Dolibarr, Odoo, Sage). Rien d'inventé : chaque élément a sa source.

Pistes graduées, de la plus légère à la plus complète (le marchand choisit) :
1. **Une page pro et un formulaire** : conditions, minimum de commande, contact. Une demi-journée de travail.
2. **Les prix HT pour les clients marqués `pro`** : le thème affiche le HT, calculé depuis le TTC avec le bon taux de
   TVA (5,5 % pour l'alimentaire, 20 % pour l'alcool et les objets), sur une copie brouillon avec Max.
3. **La commande rapide** : une grille produit × quantité, le colisage, un minimum en € HT qui bloque le bouton.
4. **Le B2B natif de Shopify** (catalogues, listes de prix, paiement à 30 jours) : il n'est disponible que selon
   l'abonnement du marchand. À vérifier avec `admin_lire` sur `shop.plan` avant de le proposer.

Les décisions du marchand, sous forme de questions courtes : minimum de commande, franco, remise ou prix public HT,
paiement à 30 jours, pays livrés, validation des comptes, interlocuteur.

**Ne jamais promettre** une facture pro, un paiement à 30 jours ou une remise que rien ne produit encore. Une donnée
pro manquante (EAN, colisage, DDM, allergènes) cache le bloc ; on ne l'invente jamais.

## Codes promo (carte `code_promo`)
- **Vérifier le cadre** : un prix barré affiché respecte la règle des 30 jours (socle commun). Un code personnel (« -10 %
  pour votre première commande ») n'a pas de prix barré, il est plus simple.
- Toujours préciser : la cible, le montant ou le pourcentage, le minimum, la durée, l'usage unique ou multiple, le
  cumul et les produits exclus. Un code sans fin ni minimum est rarement une bonne idée : poser la question.
- Chiffrer le coût : remise × commandes attendues, comparé à la marge. C'est le marchand qui décide.
- Les relances de panier automatiques avec code ont un effet à vérifier. Vécu sur la boutique A : un outil créait 10 à 34
  codes par jour, et **aucune commande** ne les a utilisés en un mois. Mesurer avant de multiplier les codes.

## Vécu
- Conserverie D (conserverie, octobre 2026) : les pros étaient majoritaires. L'espace pro a été construit sur Shopify
  sans le B2B natif : clients marqués, prix HT par le thème, commande rapide et minimum bloquant. Le stock Shopify
  n'était pas tenu, donc pas de badge « en stock » pour les pros.
- Avant de demander un tableau au marchand, chercher ce qui existe (codes-barres des variantes, export du logiciel de
  gestion) et le pré-remplir.
