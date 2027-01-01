# Pulverjagd

Endloses Snowboard-Spiel fürs iPhone, als Web-App im Querformat.

**Installieren:** Seite in Safari öffnen, Teilen-Symbol, „Zum Home-Bildschirm“. Danach läuft das Spiel im Vollbild und ohne Netz.

**Steuern:** Tippen springt, in der Luft wischen macht gekaufte Tricks (Computer: Pfeiltasten). In der Luft halten dreht einen Backflip, vor der Landung loslassen. Am Computer geht auch die Leertaste. Tricks, Münzen und Fahrzeit laden die Superkraft auf; ist der Ring um das Symbol unten links voll, löst ein Tipp darauf sie aus (Computer: E oder Umschalttaste). „Jetzt!“ über dem Symbol zeigt einen günstigen Moment. Der Vollbild-Knopf im Menü schaltet auf Android und Tablets direkt um und zeigt auf dem iPhone diese Anleitung (`js/fullscreen.js`).

## Entwickeln
- Lokal starten: `python3 -m http.server` in diesem Ordner. Mit `?debug` ohne Offline-Cache, mit `?seed=5` immer dieselbe Strecke.
- Testen: `npm test`
- Nach jeder Änderung `npm run stamp`, damit installierte Apps die neue Version laden.
- Grafik: `assets/*.webp` und `js/atlas.js` entstehen mit `python3 tools/build-art.py <Ordner>` aus den großen Bildbögen (mit Higgsfield erzeugt, liegen nicht im Repo). Licht, Schnee und Tageszeiten zeichnet `js/render.js` live dazu. Die Figur besteht aus Einzelteilen, ihre Haltungen und Federung stehen in `js/pose.js`. Abend und Nacht haben eigene Berg- und Waldbilder, die beim Bauen durch die Tönung aus `render.js` geteilt werden (Werte dort und in `build-art.py` gleich halten).
- Spielgefühl einstellen: Konstanten oben in `js/game.js`, Strecke in `js/world.js`, Aufgaben, Boards und Figuren in `js/progress.js`.
- Entwickler-Modus (im Startbild fünfmal auf „Pulverjagd“ tippen, oder `?test` an der Adresse; aus über das gelbe Schild): schaltet über `unlockAll` in `js/progress.js` alles frei, macht jeden Kauf gratis (`costOf`), startet jeden Lauf mit voller Superkraft und nutzt einen eigenen Spielstand. Neue Arten von Inhalten dort ergänzen.
- Ton: `js/samples.js` legt fest, welcher Klang wann und wie laut erklingt, `js/audio.js` spielt ab. Die Dateien in `sounds/` entstehen mit `python3 tools/build-audio.py <Ordner>` aus den Rohfassungen (mit ElevenLabs erzeugt, liegen nicht im Repo; braucht ffmpeg). Münzen, Tricks und Knöpfe sind künstliche Töne; fehlt eine Datei, springt auch sonst einer ein. Eine neue Map braucht `sounds/musik-<id>.mp3` und ihre Schleifenlänge in `MUSIC`.
- Webseite: Die Fassung für die Tester liegt im Projekt `Anferny33/pulverjagd` (Spieldateien ohne `tests/` und `tools/`). Dort landet nur, was am Testlink geprüft ist.
- Glider: schwebt ab und zu über der Piste; Flugzeit und Flughöhen stehen in `FLY` (`js/game.js`), Halten steigt, Loslassen sinkt.
- Neue Figur: Eintrag in `HEROES` (`js/progress.js`) mit Kürzel `look`, gleichnamige Einzelteile in `tools/build-art.py`, Superkraft in `POWERS` (`js/game.js`).
- Stufen und Kleidung: Preise der Stufen in `LEVELS` (`js/progress.js`), ihre Wirkung in `powerAt` (`js/game.js`). Kleidungsstücke, ihr Sitz auf jedem Kopf (`FIT`) stehen in `js/wear.js`, die Bilder entstehen mit `python3 tools/build-wear.py <Ordner>`. Eine neue Figur braucht dort Köpfe ohne Mütze und Brille und einen eigenen Schal (Wickel `-wrap`, loses Ende `-tail`, das `tail` in `js/art.js` der Bewegung nach biegt). Entwurf: `docs/charakter-shop.md`.
- Antippen: eigene, großzügige Erkennung in `js/tap.js`; Knöpfe weiter normal mit `onclick`
- Zweite Ebene: `deckSegment` und `Below` (`js/world.js`), Einbrechen und Auftauchen in `stepDeck` und `stepBelow` (`js/game.js`), Hindernisse je Map unter `course.deck` und Farben unter `look.deck` (`js/maps.js`), Zeichnung in `decks` (`js/render.js`), Bilder mit `python3 tools/build-decks.py <Ordner>`. Hochweg: `towerSegment`, Plattformen in `floors`, Belohnung in `reach` (`js/game.js`), Zeichnung in `high`. Raketenhütte: `hutSegment` und `stepRace`, tiefer Fall: `plungeSegment`, `PLUNGE` und `stepPlunge`. Welcher besondere Abschnitt als Nächstes kommt, entscheidet `pick`. Große Schluchten: `canyonSegment` und `LEAP`. Segler: `FLY` in `js/game.js`. Entwurf: `docs/zweite-ebene.md`.
- Begleiter: Preis, Hilfe und Flughöhe in `js/pets.js`, Wirkung in `stepPet`, `gain`, `bail` und `fall` (`js/game.js`), Zeichnung in `buddy` (`js/render.js`), Bilder mit `python3 tools/build-pets.py <Ordner>`.
- Freeride: Strecke in `freeCourse` und `parkSegment` (`js/world.js`), Regeln über `free` in `js/game.js` (`REPEAT`: Wert wiederholter Tricks), Abrechnung in `finishFree` (`js/progress.js`). Entwurf: `docs/freeride.md`.
- Tricks: Preis, Richtung, Dauer und Belohnung in `js/tricks.js`, Ablauf in `stunt` und `settle` (`js/game.js`), Haltungen in `STUNT_POSE` (`js/pose.js`). Entwurf: `docs/tricks.md`.
- Paradestrecken: `showSegment` und je Superkraft ein `…Show` in `js/world.js`, Symbol und Belohnung in `stepShows` (`js/game.js`). Eine neue Superkraft braucht dort einen eigenen Abschnitt. Entwurf: `docs/paradestrecken.md`.
- Reittiere je Map: Bilder `assets/mounts-<map>.webp` und `js/mounts-atlas.js` (aus `tools/build-mounts.py`, gleiche Namen wie am Schneeberg), Namen in `MOUNT_NAMES` (`js/game.js`), Geräusche in `BY_MAP` (`js/samples.js`). Wie oft besondere Abschnitte kommen und wie sich eine Map fährt, steht als `often` und `feel` in `js/maps.js`.
- Steilhänge: `hangSegment` (`js/world.js`), Segeln mit weniger Schwerkraft `stepSoar`/`SOAR` (`js/game.js`), langsames Aufziehen der Kamera `r.soar` in `updateCamera` (`js/render.js`).
- Fliegen: sanfter Fall `falling`/`FALL`, Luftkissen mit den Enten `cushion`/`PUFF`, hoher Flug nach dem Glider `skyPath`/`SKY` (alles `js/game.js`).
- Edelsteine: `js/gems.js` (Werte, Häufigkeit), versteckt von `hideGem` (`js/world.js`). Geheime Orte enden an einem Tor (`gate`), draußen steht das Gegenstück (`mouths`); Bilder `tools/build-schatz.py`.
- Schneeball-Gang: Regeln `js/gang.js`, ruhiges Revier `gangSegment` (`js/world.js`), Bild `gang`, `gangBalls`, `smears` (`js/render.js`), Bögen `tools/build-gang.py`, Wurfknopf `#throw`.
- Wilde Pistenraupe: Regeln `js/raupe.js` (Maße `RAUPE`), Zustand `roof` des Fahrers, Bild `groomer` (`js/render.js`), Bögen `tools/build-raupe.py`. Wirbelsturm `js/sturm.js`, Gondel-Schaukel `js/gondel.js` und Ufo `js/ufo.js` tragen den Fahrer auf dieselbe Art (`host`, `board2`, `leave2` in `js/game.js`), Bögen `tools/build-wunder.py`. Welche Überraschung kommt, mischt `nextFoe` in `js/world.js`.
- Gleichmäßiger Takt gegen Ruckeln: `js/pace.js`.
- Verbrauchs-Items: Liste `js/items.js`, Kauf und Vorrat `buyItem`/`useItem` (`js/progress.js`), Wirkung `startItem` und `leapFree` (`js/game.js`), Knöpfe am Start `renderKit` (`js/main.js`).
- Wolken-Surfen: `cloudSegment` (`js/world.js`), `surf` (`js/game.js`), `bank` (`js/render.js`). Siegerlächeln: Ereignis `cool`, `grin` (`js/art.js`).
- Freizeitpark (Map `rummel`): Bilder `tools/build-rummel.py`, Loopings `loopSegment` (`js/world.js`), `touchRings`/`stepLoop` (`js/game.js`) und `rings` (`js/render.js`).
- Geheime Orte (Spoiler): Namen und Fundstücke in `js/secrets.js`, Eingänge in `secretSegment`, die Strecke darin in `Cave` (`js/world.js`), Wechsel in `enterSecret` und `leaveSecret` (`js/game.js`), Hintergründe `assets/secret-<id>.webp`. Entwurf: `docs/geheimnisse.md`.
- Maps: Schneeberg, Vulkan, Wüste, Neonstadt. Eigenheiten der Strecke (`course`) und Aussehen (`look`) stehen in `js/maps.js`. Eine neue Map braucht dort einen Eintrag, ihre Bögen in `tools/build-art.py` (`PROPS`, `TOPS`, `PUFFS`; die Gegenstände heißen wie am Schneeberg) und ihre Bilder in der Liste in `sw.js`. Geladen werden nur die Bilder der gewählten Map.

## Sammelalbum

`js/album.js` kennt sechs Seiten mit 74 Stickern und ordnet Spielereignisse zu. Tricks und geheime Orte kommen aus `landed` und `secrets` im Spielstand, alles andere aus `album`. Volle Seiten zahlen einmalig Münzen und eine Mütze (`album: '<Seite>'` in `js/wear.js`). Die Bilder baut `tools/build-album.py` aus den fertigen Spielbildern.

## Geheime Figuren, Ballons, Tier-Taxi, Punkterausch

- Geheime Figuren stehen mit `secret: { map, stat, goal }` in `HEROES` (`js/progress.js`). Ihre Bilder und Kräfte-Symbole baut `tools/build-figuren.py`, die Kräfte selbst stehen in `js/game.js` (`kugel`, `glut`, `griff`, `duese`, `feder`, `bahn`, `glocke`).
- `js/ballon.js`: Überraschung wie Gang oder Gondel, im Wechsel mit ihnen. `js/taxi.js`: Mitfahrer auf dem Schneemobil, höchstens drei je Ritt, sonst werden die Läufe zu lang.
- Ikarusflug: `js/flug.js` mit Flughöhen, Sonnenhitze und Flugmanövern (`MANEUVERS`).
- Lawinen-Surfen: `js/surf.js`, `open` sagt, wann ein Sprung auf den Kamm führt; danach 45 Sekunden Pause.
- Portale: `js/portal.js` und `Beyond` in `js/world.js`. `js/main.js` lädt die Bilder der anderen Map vorher (`packTrek`) und stellt am Ende die eigenen wieder her (`goHome`). Ohne Netz erscheint kein Portal.
- Riesenwal (`js/wal.js`, nur Gletscherwelt) und Pizzabote (`js/pizza.js`). Bilder für alle vier: `tools/build-reise.py`. Im Entwickler-Modus kommen Portal, Pizza und Wal zuerst dran (`gang: 'neu'`).
- Punkterausch: `judge()` in `js/game.js`, drei gerade Landungen mit Salto oder Trick in Folge verdoppeln die Punkte.

## Gletscherwelt und Skigebiet

Die Kulissen baut `tools/build-schnee.py`, alles Übrige die Skripte, die auch die anderen Maps bauen. `course.way` in `js/maps.js` legt fest, wie der Eingang des geheimen Orts versteckt ist, `look.huge` macht die Berge im Hintergrund größer.
