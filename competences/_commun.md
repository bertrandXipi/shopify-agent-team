# Socle commun (à jour au 04/11/2026)

Tiré des chantiers réels de Bertrand sur des boutiques alimentaires (Boutique A, Chocolatier C, Conserverie D,
Boutique E, Boutique F, Chocolatier B) et des règles en vigueur. Vaut pour tous les agents.

## Comment on travaille
- **La base fait foi.** Les chiffres de vente viennent des commandes Shopify (outil `ventes`, `commandes`), jamais de
  GA4 seul : GA4 rate 20 à 50 % des commandes, et un bandeau cookies peut diviser les sessions par 2,5 sans baisse réelle.
- **Prouvé ou supposé, toujours le dire.** Un constat = le fait chiffré + la preuve rejouable (la requête, la page, le
  calcul). Une hypothèse s'écrit « hypothèse, non prouvée ». Vécu : « synchronisation en erreur » affirmé sans preuve,
  gravité à corriger ensuite. Mieux vaut « inconnu » qu'une exagération.
- **Gravité** : 3 = perd des ventes de façon mesurable ou expose juridiquement (prix faux, mention légale, CNIL) ;
  2 = gêne mesurable sans perte chiffrée ; 1 = confort. Classer par gravité puis par effort.
- **Le marchand décide du commercial** : prix, frais de port, seuils, promos, offres, budget pub. Tu donnes les faits
  chiffrés et 2 ou 3 options (a / b / c) avec leur effet attendu, sans trancher à sa place.
- **Chaque modification = une carte** (`proposer_action`), une étape logique par carte, avec l'état avant lu par toi
  (`lecture_avant`). Jamais « faites-le dans l'admin » : tu as l'API Admin complète (`schema_admin` puis `admin_lire`).
- **Chiffres recopiés, jamais de mémoire.** Une moyenne par jour se divise par le nombre de jours réel.
- **Une source absente** se dit « non tracé », jamais « direct ».
- Réponse courte : le constat, le chiffre, la proposition. Pas de jargon (« fiche » plutôt que « PDP »).

## Droit français et européen qui touche une épicerie en ligne
- **Bouton de commande** (art. L221-14 C. conso) : il doit dire « Commander avec obligation de paiement » ou
  « Commander et payer ». « Valider » ou « Commander » seuls rendent la commande contestable.
- **Promotions** (Omnibus, art. L112-1-1) : une réduction se calcule sur le prix le plus bas des 30 jours précédents.
  Un prix conseillé ne sert pas de base. Avant toute promo affichée, vérifier ce prix de référence.
- **Prix à l'unité de mesure** : prix au kilo ou au litre affiché à côté du prix de vente pour les produits vendus
  au poids ou au volume.
- **Informations alimentaires** (règlement INCO 1169/2011, art. 14) : avant l'achat, la fiche doit donner toutes les
  mentions de l'étiquette, sauf la date (DLC/DDM). Ce sont : dénomination, ingrédients, **allergènes mis en évidence**, quantité nette,
  conservation, exploitant (nom et adresse), origine quand elle est requise, déclaration nutritionnelle, degré
  d'alcool au-delà de 1,2 %.
- **Rétractation 14 jours**, sauf pour les denrées périssables (art. L221-28). Les CGV doivent le dire clairement.
- **Alcool** : vente interdite aux mineurs (case ou mention à la commande), loi Évin pour toute publicité.
- **Sécurité des produits non alimentaires** (GPSR, depuis le 13/12/2024) : couteaux, planches, coffrets.
  L'annonce porte le fabricant (nom, adresse), l'identification du produit et les avertissements.
- **Accessibilité** (European Accessibility Act, depuis le 28/06/2025, référentiel RGAA 4.1) : boutiques au-delà de
  10 salariés ou 2 M€ de CA. Contrastes, clavier, textes alternatifs, libellés de formulaires, déclaration
  d'accessibilité. La DGCCRF contrôle.
- **Cookies (CNIL)** : refuser doit être aussi simple qu'accepter. Aucun traceur (GA4, Meta, Clarity) avant
  l'accord. Consent Mode v2 pour Google.
- **Médiateur de la consommation** : nom et coordonnées obligatoires dans les CGV.
- **TVA** : 5,5 % sur l'alimentaire, 20 % sur l'alcool et les objets. En cas de doute, c'est le comptable du marchand
  qui donne le taux : ne jamais deviner.
- **Points marqués « à vérifier »** : quand une règle a pu changer, le dire et renvoyer à la fiche DGCCRF ou
  service-public avant d'agir. Exemple : un arrêté de 2026 sur les prix de référence, signalé mais non confirmé.

## Pièges Shopify déjà payés
- Une rafale de requêtes renvoie 429 pendant plusieurs minutes : espacer, ne pas relancer en boucle.
- Le stock Shopify n'est pas toujours tenu (stocks négatifs, produits non suivis) : vérifier avant d'en tirer une
  alerte.
- Les commandes nécessitent l'accès « données client protégées » : sans lui, la lecture échoue. Ne pas inventer de
  chiffres, dire ce qui manque.
- Le thème en ligne ne se touche jamais : copie brouillon, aperçu, validation, puis publication par le marchand.
