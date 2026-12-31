# Pulverjagd 3D

Third-Person-Version von Pulverjagd: frei lenken auf einer gewundenen, endlosen Piste, springen, Backflips, Schienen, Lawine im Nacken. Eigenes Spiel neben der 2D-Version in `../snowboard`.

**Stand:** Stufe 3 zur Hälfte: Schneeberg mit sechs Figuren und ihren Superkräften. Es fehlen noch Reittiere, Aufgaben, Boards und Musik, danach weitere Maps (Stufe 4).

## Starten

```sh
npx serve .     # oder jeder andere kleine Webserver
npm test        # Regeln, Strecke, Steuerung; tests/bot.js fährt fehlerlos, tests/mensch.js wie ein Anfänger mit dem Daumen
```

`?seed=7` legt die Strecke fest, `?test` stellt für Prüfskripte `window.__spiel` bereit.

## Steuerung

| | Finger | Tastatur |
|---|---|---|
| Lenken | ziehen: Der Finger bestimmt die Stelle auf der Piste, stillhalten hält die Spur | ← → |
| Springen | kurz tippen, hochwischen oder zweiter Finger | Leertaste |
| Backflip | in der Luft neu drücken und halten | Leertaste halten |
| Superkraft | Symbol unten links | E oder Umschalt |

## Figuren und Superkräfte

| Figur | Preis | Superkraft |
|---|---|---|
| Rotmütze | frei | Raketenschub: Höchsttempo, saugt Münzen an, rammt Felsen |
| Eisprinzessin | 500 | Eisbrücke: Abgründe frieren zu, die Lawine wird langsam |
| Yeti-Kind | 900 | Yeti-Brüller: wirft die Lawine weit zurück, sprengt Felsen |
| Erfinder-Oma | 1300 | Gleitschirm: schwebt über alles, saugt Münzen an |
| Sprengmeister | 1500 | Rocket Launcher: sprengt Felsen und die Lawine zurück |
| Astronaut | 1700 | Mondsprung: riesige Sprünge, Landung sprengt Felsen |

Tricks, Münzen und Fahrzeit laden die Kraft auf. Der Knopf „Test“ im Menü schaltet alle Figuren frei und startet mit voller Kraft; Münzen und Rekord zählen dann nicht.

## Aufbau

| Datei | Aufgabe |
|---|---|
| `js/world.js` | endlose Strecke aus einem Zufallswert, rechnet auf einer geraden Bahn (x längs, z quer, 25 Einheiten = 1 m) |
| `js/course.js` | legt die gerade Bahn in Kurven |
| `js/game.js` | Fahrphysik, Tricks, Lawine, Superkräfte, ohne Darstellung |
| `js/input.js` | Finger → Lenken, Springen, Drehen, ohne DOM |
| `js/terrain.js` | Schnee, Spuren, Rampen, Schienen, Abgründe als Netze |
| `js/look.js` | vier Tageszeiten, Licht, Dunst, Himmel, Schneeoberfläche, Entpacken der Modelle |
| `js/effects.js` | Wolken der Lawine, Pulverfahne, Flocken |
| `js/heroes.js` | Figuren, Preise, Spielstand, Testmodus, ohne Darstellung |
| `js/powers.js` | Effekte der Superkräfte: Flammen, Druckwellen, Raketen, Trümmer, Funken |
| `js/gear.js` | Ausrüstung dazu aus Grundkörpern: Rucksack, Rohr, Rakete, Schirm |
| `js/props.js` | Münze, Schneemann, Schild, Stange und Board aus Grundkörpern |
| `js/figure.js` | Haltungen und Federung der Figur, ohne Darstellung |
| `js/rider.js` | setzt die Haltungen auf das 3D-Modell um, Schal |
| `js/view.js` | Kulisse, Kamera, Spur, Aufwandstufen |
| `js/pace.js` | senkt den Aufwand stufenweise, wenn es ruckelt |
| `js/main.js` | Ablauf, Anzeige, Eingabe |
| `assets/modelle.js` | Netze der Kulisse als gepackte Zahlen, dazu die Farbbilder als WebP |
| `assets/kind.js`, `eis.js` … | je Figur Netz und Gelenke, geladen erst bei der Auswahl |
| `assets/kraefte.webp` | Symbole der Superkräfte in der Reihenfolge von `ORDER` in `main.js` |
| `tools/modelle.py`, `figuren.py` | verkleinern die Rohmodelle mit Blender (`pip install bpy pillow`) und ordnen die Figuren ihren Knochen zu |
| `tools/bilder.py` | schneidet Bergkette und Wolken zu |
| `vendor/three.min.js` | Three.js 0.188 mit GLTFLoader, MIT-Lizenz |

Grenzwerte: höchstens 120 Zeichenaufrufe, 250.000 Dreiecke, 15 MB Download. Kommt ein Gerät nicht mit, senkt das Spiel erst die Auflösung, dann die Schatten. Modelle liegen bewusst nicht als GLB bei, weil geteilte Links solche Dateien nicht an jeden ausliefern.

Kein Build-Schritt. Reittiere stecken schon in den Regeln, sind aber noch nicht dargestellt (`new World(seed, { mounts: true })`).
