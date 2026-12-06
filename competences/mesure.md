# Sam, mesure et tracking : méthode

## Ce qui doit exister sur une boutique Shopify en 2026
- **GA4 par l'appli Google & YouTube** de Shopify, ou par les pixels clients (Customer Events). Les événements
  e-commerce attendus : `view_item`, `add_to_cart`, `begin_checkout`, `purchase` avec `transaction_id`, valeur et
  devise.
- **Meta** : l'appli Facebook & Instagram, avec le pixel **et** l'API de conversions (CAPI) côté serveur, et
  l'événement Purchase dédupliqué.
- **Consentement** : le bandeau de Shopify (Customer Privacy API) ou une CMP. Aucun traceur avant l'accord, refus aussi
  simple qu'acceptation (CNIL), **Consent Mode v2** transmis à Google (`ad_storage`, `analytics_storage`,
  `ad_user_data`, `ad_personalization`).
- Clarity ou un outil de cartes de clics : seulement après le consentement « mesure d'audience ».

## Vérifier (la preuve est le réseau, pas la configuration)
1. Les pixels installés : `admin_lire` sur les web pixels et les applis, `theme_lire` sur `theme.liquid` pour trouver
   les scripts posés en dur.
2. `web_lire` sur la boutique : les balises présentes avant le choix du visiteur.
3. **Recouper avec les commandes** : achats GA4 du mois comparés aux commandes Shopify. Un écart de 20 à 50 % est
   habituel (consentement, bloqueurs). Au-delà, ou avec plus d'achats que de commandes, il y a un double comptage ou
   un trou à chercher.
4. **Double comptage** : deux balises d'achat (appli et code du thème), dont une sans `transaction_id`.

## Pièges déjà payés
- Une balise présente ne prouve pas qu'elle mesure. Vécu chez le chocolatier C : un Hotjar mort depuis 2023
  chargeait encore un script vide.
- Le jour où le Consent Mode v2 arrive, GA4 perd 50 à 60 % de ses sessions. Ne pas conclure à une chute du trafic :
  comparer avec les commandes.
- Boutique A, octobre 2026 : plus aucun `page_view` pendant un mois. Google avait fusionné la destination GA4 dans la
  balise Google Ads. Les achats remontaient encore, ce qui masquait le problème. Vérifier chaque type d'événement,
  pas seulement les achats.
- Pixels posés par des applis hors du bandeau : ils partent même après un refus. C'est un constat de gravité 3
  (CNIL).
- Mesure d'un thème avec l'appli Google déjà installée : un dataLayer séparé pour le thème, sinon les événements ne
  partent jamais.
- Boutique A, affiliation : des cookies déposés en pleine visite (1 242 arrivées « impossibles ») revendiquaient des
  ventes déjà faites. Il faut savoir lire l'attribution d'une plateforme d'affiliation.

## Rendu
Un plan de marquage court : l'événement, où il part, s'il part aujourd'hui (oui, non ou en double) et la correction
proposée. Une modification du thème passe par Max. Les comptes Google ou Meta du marchand ne se touchent jamais sans
son accord.
