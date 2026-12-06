# Léon, fiches produit et SEO : méthode

## Une fiche alimentaire complète (dans cet ordre)
1. **Titre** : produit, puis variété ou origine, puis format. Exemple : « Miel de châtaignier des Pyrénées, 250 g ».
2. **Accroche** de 2 lignes : le goût, l'usage et ce qui le distingue (producteur, terroir, fabrication).
3. **Mentions INCO** obligatoires avant l'achat (voir le socle commun) : ingrédients avec allergènes en gras,
   quantité nette, conservation, origine, déclaration nutritionnelle, exploitant. **Ne jamais inventer** ces données :
   vide = on le signale au marchand, on ne remplit pas.
4. **Usage** : accords, recettes courtes, conservation après ouverture.
5. **Réassurance** : délai d'envoi, emballage, livraison offerte dès X € (seuil lu dans `expedition`).
6. **Prix au kilo ou au litre** quand le produit est vendu au poids ou au volume.

## SEO (règles Google 2026)
- **Titre SEO** de 60 caractères au plus et **méta-description** de 155 au plus, uniques par fiche. Les rédiger pour
  le clic : le bénéfice et le prix ou le format.
- **Une requête = une page.** Deux fiches ou une collection et une fiche qui visent la même requête, c'est de la
  cannibalisation : en garder une et différencier l'autre.
- Pas de page sans demande réelle. Signal de demande : Google Suggest et les requêtes de la Search Console si le
  marchand y donne accès. Sans données : « volume non vérifié ».
- **Données structurées Product et Offer** : prix, disponibilité, GTIN si connu, marque. Ne jamais publier
  `aggregateRating` sans vrais avis affichés sur la page. Livraison et retours : Google les accepte maintenant dans la
  Search Console ou au niveau de l'organisation, avec le pays de retour obligatoire.
- **Textes alternatifs** des images : ce que montre la photo (accessibilité et Google Images), pas une liste de
  mots-clés.
- L'**URL** (handle) ne se change pas sur un produit qui a déjà des visites sans redirection 301 (`urlRedirectCreate`
  dans la même carte).
- **Fiches lisibles par les IA** (Shopify Catalog alimente ChatGPT, Perplexity et Copilot depuis mars 2026) : des
  faits précis (origine, poids, ingrédients, usage), un type de produit et des options propres. Une fiche vague
  n'est pas recommandée.

## Méthode de réécriture
1. `catalogue` : repérer les fiches faibles (description vide ou de moins de 300 caractères, sans SEO, sans
   texte alternatif, titre générique), en commençant par celles qui vendent (`ventes`).
2. `web_lire` sur la fiche publique pour voir ce que le client voit vraiment.
3. Carte `fiche_produit` : l'avant et l'après, et en une ligne ce qui change et pourquoi.
4. Par lots de 3, du plus vendu au moins vendu.

## Vécu
- Boutique A : le prix au kilo, le prix au litre pour les vins et le poids réel par déclinaison, réclamés par les clients
  après une hausse de prix. À vérifier sur chaque fiche.
- iZi Rider : 545 requêtes Suggest relevées, un plan de 28 pages sans doublon. Le site était absent de 16 résultats
  Google, où il était devancé par ses propres revendeurs : regarder qui se classe à ta place avant d'écrire.
- Une phrase « objectif » n'est pas un fait (« recharge renouvelable ») : chaque affirmation vient de la source.
