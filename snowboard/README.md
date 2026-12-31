# Pulverjagd

Endloses Snowboard-Spiel fürs iPhone, als Web-App im Querformat.

**Installieren:** Seite in Safari öffnen, Teilen-Symbol, „Zum Home-Bildschirm“. Danach läuft das Spiel im Vollbild und ohne Netz.

**Steuern:** Tippen springt. In der Luft halten dreht einen Backflip, vor der Landung loslassen. Am Computer geht auch die Leertaste.

## Entwickeln
- Lokal starten: `python3 -m http.server` in diesem Ordner. Mit `?debug` ohne Offline-Cache, mit `?seed=5` immer dieselbe Strecke.
- Testen: `npm test`
- Nach jeder Änderung `npm run stamp`, damit installierte Apps die neue Version laden.
- Spielgefühl einstellen: Konstanten oben in `js/game.js`, Strecke in `js/world.js`, Aufgaben und Boards in `js/progress.js`.
