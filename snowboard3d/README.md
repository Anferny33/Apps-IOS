# Pulverjagd 3D

Third-Person-Version von Pulverjagd: frei lenken auf einer gewundenen, endlosen Piste, springen, Backflips, Schienen, Lawine im Nacken. Eigenes Spiel neben der 2D-Version in `../snowboard`.

**Stand:** Stufe 2, ein schönes Teilstück am Schneeberg mit Rotmütze. Weitere Figuren, Superkräfte und Reittiere folgen in Stufe 3, weitere Maps in Stufe 4.

## Starten

```sh
npx serve .     # oder jeder andere kleine Webserver
npm test        # Regeln, Strecke, Steuerung
```

`?seed=7` legt die Strecke fest, `?test` stellt für Prüfskripte `window.__spiel` bereit.

## Steuerung

| | Finger | Tastatur |
|---|---|---|
| Lenken | ziehen | ← → |
| Springen | kurz tippen, oder zweiter Finger | Leertaste |
| Backflip | in der Luft neu drücken und halten | Leertaste halten |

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
| `js/props.js` | Münze, Schneemann, Schild, Stange und Board aus Grundkörpern |
| `js/figure.js` | Haltungen und Federung der Figur, ohne Darstellung |
| `js/rider.js` | setzt die Haltungen auf das 3D-Modell um, Schal |
| `js/view.js` | Kulisse, Kamera, Spur, Aufwandstufen |
| `js/pace.js` | senkt den Aufwand stufenweise, wenn es ruckelt |
| `js/main.js` | Ablauf, Anzeige, Eingabe |
| `assets/modelle.js` | alle Netze als gepackte Zahlen, dazu die Farbbilder als WebP |
| `tools/modelle.py`, `held.py` | verkleinern die Rohmodelle mit Blender (`pip install bpy pillow`) und ordnen die Figur ihren Knochen zu |
| `tools/bilder.py` | schneidet Bergkette und Wolken zu |
| `vendor/three.min.js` | Three.js 0.188 mit GLTFLoader, MIT-Lizenz |

Grenzwerte: höchstens 120 Zeichenaufrufe, 250.000 Dreiecke, 15 MB Download. Kommt ein Gerät nicht mit, senkt das Spiel erst die Auflösung, dann die Schatten. Modelle liegen bewusst nicht als GLB bei, weil geteilte Links solche Dateien nicht an jeden ausliefern.

Kein Build-Schritt. Reittiere und Superkräfte stecken schon in den Regeln, sind aber noch nicht dargestellt (`new World(seed, { mounts: true })`, `new Game({ power })`).
