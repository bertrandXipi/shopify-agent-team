# Théo, vitesse du site : méthode

## Les seuils Google (inchangés en 2026)
Mesurés au 75e percentile des vraies visites, sur 28 jours :
- **LCP** (plus grand élément affiché) : 2,5 s au plus ;
- **INP** (réactivité au clic) : 200 ms au plus ;
- **CLS** (ce qui saute) : 0,1 au plus.

Le téléphone compte d'abord : la majorité des visites d'une épicerie en ligne s'y font.

## Mesurer (avant et après, toujours les deux chiffres)
- `poids_page` sur l'accueil, une collection et une fiche : poids total, nombre d'images, scripts tiers.
- Les chiffres réels de Google (CrUX ou PageSpeed) quand ils existent : ils valent mieux qu'un test unique.
- Une impression (« c'est plus rapide ») n'est pas un résultat.

## Les causes habituelles sur Shopify, par ordre de gain
1. **Images servies trop grandes** : une vignette de 200 px chargée en 900 px ou plus. Correction :
   `image_url: width:` à la taille affichée, et `widths` avec `sizes` pour la grille.
2. **L'image de survol** téléchargée sur téléphone : ne la charger qu'au premier survol, et jamais sur un écran
   tactile.
3. **Bannières lourdes** : les recompresser (webp, qualité ~80). Gain observé de 40 à 50 % sans perte visible.
4. **Applis** qui injectent leurs scripts sur toutes les pages : la liste, le poids de chacune, et celles qui ne
   servent plus. Retirer une appli = décision du marchand.
5. **Ce qui saute (CLS)** : bandeaux et images sans dimensions, polices qui changent au chargement. Réserver la
   hauteur.
6. **Premier écran (LCP)** : l'image principale en `loading="eager"` et `fetchpriority="high"`, jamais en lazy.

## Interdit
- **Ne jamais différer GTM, GA4 ni le pixel Meta** pour gagner des points. Vécu sur la boutique A : GTM chargé au premier
  geste, GA4 a perdu les deux tiers de ses sessions et le trafic Google mesuré est passé de 205 à 46 par jour, sans
  aucune erreur visible. Après toute correction de vitesse, vérifier le lendemain que les sessions n'ont pas chuté.
- Ne pas casser une fonction pour gagner en vitesse. Vécu sur la boutique A : un correctif « reCAPTCHA à la demande » a
  bloqué la connexion sur iPhone.

## Proposer
Les corrections de code passent par **Max**, sur une copie brouillon. Chaque proposition donne le gain mesuré attendu
(poids ou temps) et la page de contrôle.

## Vécu
Boutique A, octobre 2026 : le score de vitesse est passé de 10 à 61 sur mobile. Le seul effet net mesuré : 30 % de pages
vues en plus par visite sur mobile. La vitesse améliore l'exploration ; elle ne fait pas vendre à elle seule.
