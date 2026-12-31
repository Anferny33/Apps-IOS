# Snowboard-Spiel – Design

Status: freigegeben am 2026-12-31 (im Chat, Ansatz und Design)

## Absicht
Ein Endlos-Snowboardspiel fürs iPhone, orientiert am Spielgefühl von Ski Safari 2.
Angenommener Zweck: selbst spielen und per Link teilen.

## Ansätze
- **Web-App (gewählt):** Link in Safari öffnen, auf den Home-Bildschirm legen, Vollbild, offline.
  Kostenlos und hier vollständig testbar. Nachteil: kaum Vibration, kein Store-Eintrag.
- **Native App:** Vibration, Game Center, App Store. Braucht Mac mit Xcode und bezahlten
  Entwickleraccount, hier nicht testbar.

## Spiel (vom Nutzer freigegeben)
- Querformat, Steuerung mit einem Finger: Tippen = springen, in der Luft halten = Backflip,
  schiefe Landung = Sturz.
- Endlose, zufällig erzeugte Hügel mit Schanzen, Abgründen, Felsen und Rails zum Grinden.
- Lawine holt bei langsamer Fahrt oder Sturz auf; erwischt sie den Fahrer, endet der Lauf.
- Flips und Grinds geben Punkte und Tempo; Ketten erhöhen den Multiplikator.
- Mitfahrer: Yeti und Schneemobil. Schneller, und sie fangen einen Sturz ab.
- Münzen, drei Aufgaben pro Lauf, Rekord, einige freischaltbare Boards.
- Flache, bunte Berglandschaft mit Parallaxe, Schneefall, Tag/Nacht, Soundeffekte.
- Figuren, Grafik und Name eigenständig, nichts aus Ski Safari übernommen.

## Nicht-Ziele
Echtgeld-Shop, Werbung, Mehrspieler, native App.

## Randbedingungen
- Die bestehende Atemübung (`index.html`) bleibt unverändert.
- Läuft in iPhone-Safari und als Home-Bildschirm-App, auch offline.

## Entscheidungen beim Bauen (meine)
- Eigener Ordner `snowboard/`, Name „Pulverjagd“, deutsche Oberfläche.
- Reines JavaScript mit Canvas, ohne Abhängigkeiten und ohne Build-Schritt.
- Spiellogik getrennt von der Darstellung, damit sie mit Node testbar ist.
- Alle Grafiken im Code gezeichnet, alle Geräusche per Web Audio erzeugt.
- Im Hochformat erscheint ein Hinweis zum Drehen (iOS erlaubt keine Sperre).
