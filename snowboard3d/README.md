# Pulverjagd 3D

Third-Person-Version von Pulverjagd: vom Gipfelgrat über den Wolken hinunter durch Steilwand, Eisbruch, Schlucht, Gletscher und Wald, mit Sprüngen, Backflips, Loopings im Eistunnel und der Lawine im Nacken. Eigenes Spiel neben der 2D-Version in `../snowboard`.

**Stand:** ein ganzer Berg aus sechs Abschnitten, sechs Figuren mit ihren Superkräften und vier Reittiere. In Stufe 3 fehlen noch Aufgaben, Boards und Musik, danach weitere Maps (Stufe 4).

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
| Glider | halten steigt, loslassen sinkt, ziehen lenkt | Leertaste halten, ← → |

## Der Berg

| Abschnitt | Besonderheit |
|---|---|
| Gipfelgrat | schmal, auf beiden Seiten Abgrund; über die Kante endet der Lauf |
| Steilwand | eine Seite Wand, eine Seite Abgrund |
| Eisbruch | Spalten, Eisblöcke, Eistunnel |
| Felsschlucht | eng zwischen Felswänden |
| Gletscher | breit, Blankeis, Eistunnel |
| Bergwald | Schanzen und Schienen zwischen Tannen |

Die ersten sechs Abschnitte kommen in dieser Reihenfolge, danach gemischt. Im Eistunnel fährt man rundherum, jede Runde zählt als Looping. Punkte gibt es auch für Tore aus Wimpeln und für knapp verfehlte Felsen. Die Lawine bricht erst auf dem letzten Stück des Gipfelgrats los; die Kamera schaut dabei kurz zurück, und so lange lenkt das Spiel selbst.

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

## Reittiere

Sie warten in einem goldenen Ring; wer hindurchfährt, reitet mit. Felsen, in die man mit Yeti oder Schneemobil fährt, zerspringen.

| Reittier | Tempo | Besonderheit |
|---|---|---|
| Ente | etwas schneller | man rutscht auf ihr, weitere Enten laufen mit; sie fängt einen Sturz ab |
| Yeti | schneller | trägt die Figur huckepack, fängt einen Sturz ab |
| Schneemobil | am schnellsten | fängt einen Sturz ab |
| Glider | fest | fliegt einige Sekunden mit Bögen aus Münzen in der Luft; die Anzeige unten zeigt die Flugzeit |

Die erste Ente steht gleich im ersten Abschnitt. Im Testmodus kommen alle vier früh (`new World(seed, { mounts: 'soon' })`), ohne `mounts` gibt es keine.

## Aufbau

| Datei | Aufgabe |
|---|---|
| `js/world.js` | endlose Strecke aus einem Zufallswert, rechnet auf einer geraden Bahn (x längs, z quer, 25 Einheiten = 1 m) |
| `js/course.js` | legt die gerade Bahn in Kurven |
| `js/place.js` | rechnet Bahn in Raum um, rollt den Hang zum Eistunnel ein |
| `js/game.js` | Fahrphysik, Tricks, Lawine, Superkräfte, ohne Darstellung |
| `js/input.js` | Finger → Lenken, Springen, Drehen, ohne DOM |
| `js/terrain.js` | der Berg samt Spuren, Rampen, Schienen und Spalten als Netze, stückweise vorausgebaut |
| `js/look.js` | Stimmungen, Licht, Dunst, Himmel, Wolkenmeer, ferne Gipfel, Schnee- und Felsoberfläche, Entpacken der Modelle |
| `js/effects.js` | Wolken der Lawine, Pulverfahne, Schneetreiben, Tempo-Unschärfe |
| `js/heroes.js` | Figuren, Preise, Spielstand, Testmodus, ohne Darstellung |
| `js/powers.js` | Effekte der Superkräfte: Flammen, Druckwellen, Raketen, Trümmer, Funken |
| `js/gear.js` | Ausrüstung dazu aus Grundkörpern: Rucksack, Rohr, Rakete, Schirm |
| `js/props.js` | Münze, Tor, Gipfelkreuz, Eisturm, Schneemann, Schild, Stange und Board aus Grundkörpern |
| `js/figure.js` | Haltungen und Federung der Figur, ohne Darstellung |
| `js/rider.js` | setzt die Haltungen auf das 3D-Modell um, Schal |
| `js/mounts.js` | Reittiere: Bewegung, Ring, Entenschar, weglaufende Tiere, Effekte, Ankerpunkte für die Haltung |
| `js/view.js` | Kulisse, Kamera, Spur, Aufwandstufen |
| `js/pace.js` | senkt den Aufwand stufenweise, wenn es ruckelt |
| `js/main.js` | Ablauf, Anzeige, Eingabe |
| `assets/modelle.js` | Netze der Kulisse als gepackte Zahlen, dazu die Farbbilder als WebP |
| `assets/kind.js`, `eis.js` … | je Figur Netz und Gelenke, geladen erst bei der Auswahl |
| `assets/reittiere.js`, `ritt-*.webp` | Netze, Gelenke und Farbbilder der vier Reittiere |
| `assets/kraefte.webp` | Symbole der Superkräfte in der Reihenfolge von `ORDER` in `main.js` |
| `tools/modelle.py`, `figuren.py`, `reittiere.py` | verkleinern die Rohmodelle mit Blender (`pip install bpy pillow`) und ordnen Figuren und Reittiere ihren Knochen zu |
| `tools/bilder.py` | schneidet die Wolken zu |
| `vendor/three.min.js` | Three.js 0.188 mit GLTFLoader, MIT-Lizenz |

Grenzwerte: höchstens 120 Zeichenaufrufe, 250.000 Dreiecke, 15 MB Download. Kommt ein Gerät nicht mit, senkt das Spiel erst die Auflösung, dann die Schatten. Modelle liegen bewusst nicht als GLB bei, weil geteilte Links solche Dateien nicht an jeden ausliefern.

Kein Build-Schritt.
