# Release Radar

Nieuwe en komende speciaalbier-releases, met Belgische webshops, als webapp voor op je beginscherm.

## Installeren op iPhone

1. Open de site in **Safari**.
2. Tik op **Deel** (vierkant met pijl) en kies **Zet op beginscherm**.
3. Open Release Radar voortaan via het icoon: schermvullend, en de laatst geladen gegevens werken ook offline.

## Bestanden

- `index.html`: de app.
- `data/releases.json`: de releases en de kalender. Deze worden wekelijks bijgewerkt.
- `manifest.webmanifest`, `icons/`: naam en icoon op het beginscherm.
- `sw.js`: service worker voor offline gebruik (de gegevens worden altijd vers geladen als er internet is).

"Mijn lijst" en "Mijn kelder" worden lokaal op je toestel bewaard.

## Probleem met het icoon?

Open `icontest.html` in Safari en kies Deel → Zet op beginscherm. Een eenvoudige testpagina met alleen het icoon, zonder manifest of service worker.
