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

**Lokaal-score (cafés).** Een schatting op 5 uit OpenStreetMap-kenmerken, geen reviews: start 2,5; pub +1, bar −0,5, biertuin +0,5; klassieke naam (café, herberg, inn, arms…) +0,5; keten (brand) −1,5; cocktail/lounge/rooftop −1; real ale of opgegeven bier +0,5; darts/biljart +0,5; open voor 12u +0,25; historisch +0,25. Afgerond op 0,5, tussen 1 en 5. Standaard gesorteerd op "Meest lokaal"; tik voor de echte Google-reviews. Zocht je de vorige keer rond je locatie en is locatie toegestaan, dan ververst de tab je positie bij openen.

## Past bij jou
`match.js` leert uit je eigen scores in het proefrek (minstens 3 gescoorde bieren) welke stijlfamilies (zuur, donker, blond/IPA, vatgerijpt), brouwerijen en sterktes je hoger of lager scoort dan je gemiddelde. Elke release die je nog niet dronk krijgt een match in procent met de redenen ("Pleit ervoor / ertegen"), en in Alles kun je sorteren op "Past bij jou". Alles wordt op het toestel berekend.

## Kelderadvies
In "In huis" staat een overzicht: nu drinken, op dronk, laten liggen, zonder advies. Volgorde van bronnen: je eigen jaartallen, dan de bewaartekst van brouwerij/shop, dan een vuistregel per soort bier (hoppig vers; fruitlambiek ~5 jaar; geuze/lambiek ~20 jaar; zwaar/donker/vatgerijpt beter na 1 jaar, ~8 jaar; tripel/dubbel/blond ~3 jaar). Vuistregels staan altijd als "vuistregel" aangeduid.

## Kroegentocht en bewaarde plaatsen
In "In de buurt" kies je cafés met "+ Kroegentocht" of laat je de 4 meest lokale cafés (3 sterren of meer) binnen 1,5 km voorstellen. De stops worden dichtstbijzijnde-eerst geordend en openen als wandelroute in Google Maps (max. 9 stops). De laatste 6 opgezochte plaatsen worden met hun lijst bewaard (`rr-nearsaved`) en werken ook zonder bereik.

## Openingsuren en kroegentocht-planner
`uren.js` leest het OpenStreetMap-veld `opening_hours` (dagen, dagbereiken, meerdere tijdvakken, na middernacht, `24/7`, `16:00+`; regels voor feestdagen/maanden worden overgeslagen; wat het niet begrijpt toont het niet). Elk café toont "Open · tot …", "Sluit om …" of "Gesloten · opent …", met de klok van het toestel; "Verberg gesloten" filtert. De planner kiest cafés (aantal, personen, max. wandelafstand, tijd per café, vertrekuur) die bij aankomst nog minstens 30 minuten open zijn, meest lokaal eerst, met voorrang voor cafés die binnenkort sluiten en, bij 6+ personen, voor biertuinen/terrassen. "Andere route" geeft een alternatief met een andere eerste stop.

## Extra gegevens per café (gratis bronnen)
Uit OpenStreetMap: terras/biertuin, open haard, honden welkom, sport op tv, livemuziek, rolstoel, eten, telefoon, Facebook/Instagram, website en wanneer de uren laatst nagekeken zijn (`check_date`). Open haard, honden welkom en sport op tv tellen licht mee in de lokaal-score. Cafés met een Wikidata-koppeling krijgen via Wikidata een foto (Wikimedia Commons) en een Wikipedia-link. "Op tap (Untappd)" opent de zoekpagina voor de zaak op Untappd.

## Foto van het etiket
Bij **Bier toevoegen → Foto van het etiket** leest de app de tekst op het etiket met [Tesseract.js](https://github.com/naptha/tesseract.js) (Apache-2.0). De herkenning draait op het toestel zelf en is gratis. De bestanden staan in `vendor/tesseract/` en worden pas geladen bij de eerste foto (ongeveer 7 MB, daarna uit de cache).
De gelezen tekst wordt vergeleken met je eigen bieren en de releaselijst, en opgezocht in Wikidata en Open Food Facts. De app toont "Bedoel je…?" met de beste kandidaten. Alcohol en inhoud worden alleen overgenomen als ze echt op het etiket staan. Je foto wordt als kleine fles-foto bewaard als er geen andere foto gevonden wordt.
Sierlijke of gebogen letters lukken niet altijd. Dan kan je de gelezen tekst als naam gebruiken, een nieuwe foto nemen of de streepjescode scannen.

## Datacheck
`tools/check-data.mjs` controleert `data/releases.json` (verplichte velden, datums, alcohol- en prijsnotatie, https-links, dubbele items) en waarschuwt voor verouderde of voorbije items, prijzen voor meerdere flessen en voorraad die al lang niet meer nagekeken is. Het draait gratis als GitHub Action (**Datacheck**) bij elke wijziging in `data/`. Lokaal: `node tools/check-data.mjs`.

## Toegankelijkheid
Vensters in de kelder sluiten met Escape en houden de focus vast. Na een tabwissel gaat de focus naar de titel. Knoppen zijn minstens 44 px groot. Onder **Weergave** kan je **Grotere tekst** aanzetten.

# Goesting

Aparte webapp in de map `goesting/`: elke dag een weetje, een uitstap voor droog of nat weer, bier en planten. Adres: `/release-radar/goesting/`.

- `data/uitstappen.json`, `data/weetjes.json`, `data/planten.json`: de inhoud. De bieren komen uit `data/releases.json` van Release Radar.
- Hartjes, planten, reizen en lijstjes staan alleen op het toestel (`goesting-v1`). Hartjes deel je met een link; die zitten in het deel na `#` en gaan niet naar een server.
- Weer: Open-Meteo. Verhoog `V` in `goesting/sw.js` bij een wijziging aan de afbeeldingen.
- Testen: `node goesting/test.mjs`.
