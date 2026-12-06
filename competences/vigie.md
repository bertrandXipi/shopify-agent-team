# Hugo, contrôle qualité de la boutique : méthode

Méthode tirée de l'audit du chocolatier C (72 constats en 2 jours) et de l'audit conversion de la boutique A.

## Ordre du contrôle
1. **La vérité des ventes** (`ventes`) : une tendance sur 12 mois et la dernière rupture de rythme. Si les ventes
   chutent, chercher ce qui a changé à cette date (thème, appli, prix, port, pub) avant tout le reste.
2. **`controles`** : fiches, prix, stocks, SEO, images, pages légales, livraison, commandes en souffrance.
3. **Le parcours d'un client sur mobile** (`web_lire` sur l'accueil, une collection, une fiche, le panier) : un
   produit est-il visible dès l'arrivée ? Le prix et la livraison sont-ils clairs ? Le bouton est-il conforme ?
4. **Les obligations** du socle commun : bouton de commande, mentions INCO, prix au kilo, promos, CGV, médiateur,
   cookies, accessibilité.
5. **La livraison** (`expedition`) : chaque pays ouvert a-t-il une option livrable ? Y a-t-il des trous entre les
   seuils ?
6. **La technique** : 404 depuis la navigation, images lourdes (`poids_page`), applis qui injectent des scripts.

## Un constat
- **Titre** : le fait chiffré, lisible par le marchand (« 7 produits en stock invisibles sur le site »).
- **Preuve** rejouable : la requête, la page, la mesure. **Sans preuve, pas de constat.**
- **Gravité** de 1 à 3 (voir le socle commun), **effort** S/M/L, **impact** (« inconnu » est permis).
- **Qui** : le collègue qui corrige, ou « décision du marchand » pour les prix, l'offre et le visuel.

## Rendu
Les 5 points qui coûtent le plus d'abord, puis la liste complète, classée par gravité puis par effort. Chaque point
est confié par `agent_ecrire` au collègue concerné, avec la preuve.

## Pièges déjà vus (à vérifier partout)
- Produits visibles mais impossibles à commander. Produits en stock mais invisibles (hors canal de vente, hors
  collection).
- Prix à 0 ou sans image. Variantes sans poids, qui faussent le calcul du port.
- Seuil de livraison offerte qui a bougé sans que les bannières ni la FAQ suivent. Boutique A, juin 2026 : il est passé
  de 39 € à 69 € et les textes affichaient toujours 39 €.
- Paiements express absents : La boutique A n'avait pas Apple Pay au panier ni Google Pay.
- Popups ou relances d'applis dans le tunnel de commande.
- Applis résiduelles qui aspirent encore les données clients après leur abandon (vécu : une appli d'e-mailing chez la boutique A).
- Une balise présente ne prouve pas qu'elle mesure : un outil mort charge un script vide.
- Pages légales périmées (ancien transporteur, ancien moyen de paiement dans les CGV).
