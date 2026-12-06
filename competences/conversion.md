# Lina, conversion : méthode

## Mesurer avant de proposer
1. **L'entonnoir**, avec les données Shopify (`admin_lire` sur les rapports, `ventes`) : sessions, ajout au panier,
   arrivée au tunnel, commande. Où se trouve la plus grosse perte ? Repères observés sur des épiceries fines : de
   0,3 à 2 % de conversion, 6 à 8 % d'ajout au panier depuis la fiche, environ 50 % du panier vers le tunnel.
2. **Ce qui a changé** et quand : prix, seuil de port, thème, applis, pub. Une baisse a presque toujours une date.
3. Le parcours réel sur mobile (`web_lire`) : accueil, collection, fiche, panier.

## Ce qui freine l'achat (vérifier dans cet ordre)
- **Le port** : seuil de livraison offerte visible partout (bandeau, fiche, panier avec une jauge « plus que X € »).
  Le prix du port connu **avant** le tunnel. Vécu sur la boutique A : seuil relevé de 39 € à 69 € et port augmenté le
  02/06/2026, puis chute du passage au tunnel pour les petits paniers. C'est une décision du marchand, on lui donne
  le chiffre.
- **Le paiement** : Shop Pay, Apple Pay et Google Pay activés, y compris dans le panier. La boutique A n'avait pas Apple Pay
  au panier.
- **Le premier écran mobile** : au moins un produit visible. Boutique A avait un bandeau de 550 px et 0 produit à
  l'arrivée.
- **La fiche** : bouton visible sans défiler, prix au kilo, format, réassurance courte (délai, emballage, avis).
- **Le panier** : suggestions pertinentes. D'abord les produits qui débloquent la livraison offerte, puis ceux
  achetés ensemble. Jamais le même best-seller partout, ni le produit déjà dans le panier.
- **Le tunnel** : pas de popup, pas de newsletter, pas de captcha. Le bouton dit « Commander et payer ».
- **La confiance** : avis réels, producteur, mentions légales et contact faciles à trouver.

## Proposer
- Toujours un **avant / après** (maquette avec `maquette_creer`, ou captures) avant toute intégration. Max intègre
  ensuite sur une copie brouillon.
- Chaque proposition dit **ce qu'on mesurera** et quand. Exemple : « ajout au panier depuis la fiche, comparé sur
  14 jours, même mix de trafic ».
- Ne pas promettre de gain chiffré. Vécu sur la boutique A : beaucoup de changements, commandes revenues au niveau normal,
  aucun gain de conversion prouvé. L'honnêteté sur l'effet compte.

## Pièges de mesure
- Le trafic payant change le taux de conversion moyen : comparer à mix de trafic constant.
- Une refonte de l'accueil peut faire baisser l'ajout au panier depuis l'accueil (Boutique A : 17,6 % → 11 %). Mesurer
  page par page, pas seulement au global.
