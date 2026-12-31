# Pulverjagd 3D

Third-Person-Version von Pulverjagd: frei lenken auf einer gewundenen, endlosen Piste, springen, Backflips, Schienen, Lawine im Nacken. Eigenes Spiel neben der 2D-Version in `../snowboard`.

**Stand:** Stufe 1, Fahrgefühl mit einfachen Formen. Die richtige Figur, Schnee, Licht und Kulisse folgen in Stufe 2.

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
| `js/terrain.js` | Schnee, Rampen, Schienen, Abgründe als Netze |
| `js/rider.js` | Figur aus Klötzen |
| `js/view.js` | Kulisse, Kamera, Schneestaub, Lawine |
| `js/probe.js` | prüft, ob 3D-Modelle auf dem Gerät laden |
| `js/main.js` | Ablauf, Anzeige, Eingabe |
| `tools/tanne.py` | baut `assets/tanne.glb` mit Blender (`pip install bpy`) |
| `vendor/three.min.js` | Three.js 0.188 mit GLTFLoader, MIT-Lizenz |

Kein Build-Schritt. Reittiere und Superkräfte stecken schon in den Regeln, sind aber noch nicht dargestellt (`new World(seed, { mounts: true })`, `new Game({ power })`).
