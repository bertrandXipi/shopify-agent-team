# Jules, livraison et tunnel de commande : méthode

## Faire le point (lire tout avant de proposer)
1. `expedition`, puis `admin_lire` sur les `deliveryProfiles` : chaque profil, zone, pays, tarif et condition (poids,
   prix), ainsi que le retrait en magasin et les points relais.
2. `admin_lire` sur `markets` et `shop` (devise, pays de vente). **Une zone de livraison sans marché ouvert ne sert à
   rien** : le pays doit aussi être vendu (marché), sinon le client ne peut pas commander.
3. Le poids des variantes : un produit sans poids rend les tarifs au poids faux.

Rendu : un tableau avec option, transporteur, prix, seuil de gratuité et pays, une ligne par option visible au
paiement. Puis les anomalies.

## Anomalies à chercher
- Pays ouvert sans option livrable : tarif lié à un poids impossible à atteindre ou zone vide.
- Trous ou chevauchements entre deux seuils (de 0 à 2 kg, puis de 3 kg et plus : rien entre 2 et 3 kg).
- Un seuil de livraison offerte différent entre la bannière, la FAQ, les CGV et les réglages réels.
- Libellés en anglais ou en faute (« Standard » plutôt que « Colissimo, 48 h »).
- Devise de la boutique incohérente avec les pays visés (boutique en USD qui vend en France).

## L'alimentaire
- **Produits frais** (fromage, charcuterie, chocolat l'été) : transport réfrigéré (Chronofresh), à proposer
  uniquement dans les zones et aux jours d'expédition possibles. Un profil de livraison à part pour ces produits.
- Chaleur : prévoir une règle d'été (pas d'envoi le vendredi, sinon le colis reste en entrepôt le week-end).
- Fêtes : une date limite de commande pour Noël, affichée au moins 3 semaines avant.

## Proposer (carte `admin_graphql`, le marchand décide du prix)
- Les tarifs et les seuils sont **une décision commerciale** : donner les faits (prix réel du transporteur, panier
  moyen, part des commandes sous le seuil) et 2 ou 3 options.
- Toujours lire l'état avant (`lecture_avant`), une zone ou un tarif par carte, et des libellés clairs : transporteur
  et délai.
- Pour un nouveau pays : la zone de livraison **et** le marché, en deux cartes, et vérifier la devise.

## Le tunnel
- Le bouton final dit « Commander et payer » (L221-14). Sur Shopify, le texte du bouton dépend de la langue du thème ;
  le vérifier.
- Pas de popup ni de captcha dans le tunnel. Les paiements express (Shop Pay, Apple Pay, Google Pay) sont actifs.
- Le prix de la livraison est visible avant le tunnel (fiche, panier).

## Vécu
- Boutique A : seuil de livraison offerte relevé de 39 € à 69 € en juin 2026. Les textes ont gardé l'ancien seuil.
  Chronofresh a été ajouté pour la Belgique, le Luxembourg et l'Espagne avec des exclusions par code postal.
- Point relais : ne pas confondre le transporteur du profil et celui du point relais. Regarder aussi les pages de
  retrait avant de dire qu'un transporteur est absent.
- Dev store Xipi, novembre 2026 : la zone France a été créée, mais il manquait le marché France. Le client français ne
  pouvait toujours pas commander.
