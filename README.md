# Release Radar

Nieuwe en komende speciaalbier-releases, met Belgische webshops, als webapp voor op je beginscherm.

## Installeren op iPhone

1. Open de site in **Safari**.
2. Tik op **Deel** (vierkant met pijl) en kies **Zet op beginscherm**.
3. Open Release Radar voortaan via het icoon: schermvullend, en de laatst geladen gegevens werken ook offline.

## Bestanden

- `index.html`: de app.
- `data/releases.json`: de releases en de kalender. Deze worden wekelijks bijgewerkt.
- `manifest.webmanifest`, `icons/`: naam en icoon op het beginscherm. Het icoon voor iOS staat ook rechtstreeks in `index.html` (als data-URI): iOS haalde het losse bestand niet op.
- `kelder.js`, `kelder.css`: de pagina Mijn kelder (rekken om tussen flessen te swipen, proefrek, barcode scannen via Open Food Facts, zelf invullen, Untappd-import). Eigen bieren, kelder en gedronken worden lokaal bewaard (`rr-beers`, `rr-got`, `rr-drunk`).
- `vendor/zxing.min.js`: barcodelezer (ZXing, MIT-licentie, zie `vendor/zxing-LICENSE`).
- `sw.js`: service worker voor offline gebruik (de gegevens worden altijd vers geladen als er internet is).

"Mijn lijst" en "Mijn kelder" worden lokaal op je toestel bewaard.


## Een nieuwe versie uitbrengen

Verhoog bij elke wijziging aan de app het nummer in `version.json` én `APP_VERSION` in `index.html` (en `VERSION` in `sw.js`). De app vergelijkt bij het openen zijn eigen nummer met `version.json` en laadt zichzelf opnieuw als er een nieuwere versie is.

## Meldingen

- In de app, onderaan **Nieuw**: tik op **Zet meldingen aan** (alleen vanuit de app op je beginscherm).
- De app maakt een code. Bewaar die in GitHub als geheim `PUSH_CONFIG` (Settings › Secrets and variables › Actions).
- `.github/workflows/meldingen.yml` stuurt dan meldingen:
  - na elke update van `data/releases.json`: nieuwe releases en drops, en bieren van je verlanglijst die te koop zijn;
  - elke ochtend rond 9 uur: festivals en drops van die dag.
- Testmelding: wijzig `push/ping.txt` en push.

## Logo's en flesfoto's

- `logos/`: vaste logo's van brouwerijen (lijst `LOGO` in `index.html`).
- `data/logos.json`: extra logo's die de wekelijkse taak toevoegt (`k` = stuk van de brouwerijnaam, `u` = adres van het logo).
- `data/images.json`: flesfoto's per release-id; de app laadt ze rechtstreeks van de webshop.

## In de buurt (tab Kaart)

Het tabblad **Kaart** toont pubs, cafés, brouwerijen en drankwinkels rond je locatie of rond een plaats die je opzoekt, als lijst per soort en gesorteerd op afstand (straal 1, 3 of 10 km). Een tik opent de plek in Google Maps via een gewone Google Maps-link (geen API-sleutel nodig).

- Plekken: de Overpass API (OpenStreetMap-gegevens); antwoordt die niet binnen 12 seconden, dan zoekt de app via Nominatim (ook OpenStreetMap, max. 50 per soort).
- Plaats zoeken en de naam van je locatie: Nominatim (OpenStreetMap).
- "Schenkt" en "Lokaal bier" komen uit de OSM-tag `brewery` van een café. Dat is door vrijwilligers ingevuld en kan ontbreken of verouderd zijn.
- Je locatie gaat alleen naar die diensten; de app bewaart enkel de laatste plaats en je keuzes op je toestel.
