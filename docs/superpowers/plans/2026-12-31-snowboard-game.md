# Snowboard-Spiel „Pulverjagd“ Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Ein Endlos-Snowboardspiel als offline-fähige Web-App fürs iPhone im Querformat.

**Architecture:** Reine Spiellogik (`world`, `game`, `progress`) ohne DOM, getestet mit Node. Darstellung, Ton und Bedienung lesen den Spielzustand und dessen Ereignisliste. Ein Service Worker liefert alle Dateien offline aus.

**Tech Stack:** JavaScript-ES-Module, Canvas 2D, Web Audio, `node --test`, Playwright (nur zum Prüfen).

**Spec:** `docs/superpowers/specs/2026-12-31-snowboard-game-design.md`

## Global Constraints
- Alles liegt in `snowboard/`; `index.html` im Wurzelordner bleibt unverändert.
- Keine Laufzeit-Abhängigkeiten, kein Build-Schritt, nur relative URLs.
- Deutsche Oberfläche; Name, Grafik und Figuren eigenständig.
- Ein Finger: Tippen = Sprung, Halten in der Luft = Backflip, schiefe Landung = Sturz.
- Einheiten: 25 Einheiten = 1 m, y zeigt nach unten, Backflip = Winkel nimmt ab.

## Review Focus
1. App wechselt mitten im Lauf in den Hintergrund: Pause, kein Zeitsprung (Task 4).
2. `touchcancel` oder zweiter Finger: kein hängender Flip (Task 4).
3. Speicher defekt oder gesperrt: Start mit Standardwerten (Task 3).
4. Niedriges Querformat (568×250) mit Safari-Leisten: Menüs vollständig bedienbar (Task 4).
5. Neue Version nach Update: Cache-Version ändert sich mit dem Inhalt (Task 5).

### Task 1: Strecke — `snowboard/js/world.js`, Test `snowboard/tests/world.test.js`
**Produces:** `STEP=10`, `createRng(seed) -> () => number`,
`class World(seed)` mit `ensure(x)`, `trim(x)`, `groundAt(x) -> number|null` (null = Abgrund),
`slopeAt(x) -> number`, `gapAt(x) -> {x0,x1,y0,y1}|null` und den nach x sortierten Listen
`rocks{x,y,hit}`, `rails{x0,y0,x1,y1}`, `coins{x,y,taken}`, `mounts{x,y,kind,taken}`, `gaps`, `decor{x,y,kind,size}`.
- [ ] Tests: gleicher Seed = gleiche Strecke; Gelände fällt im Mittel (0,2–0,5); nach 60 000 Einheiten
      kommt jedes Element vor; Schienen liegen überall über dem Boden; Felsen nie im Abgrund und
      mindestens 350 Einheiten hinter einem Abgrund; erste 700 Einheiten ohne Hindernis; `trim` hält Listen klein
- [ ] Rot, umsetzen, grün, Commit

### Task 2: Fahrphysik — `snowboard/js/game.js`, Test `snowboard/tests/game.test.js`
**Consumes:** `World`. **Produces:** `UNITS_PER_M=25`, `class Game({seed, board})` mit `press()`, `release()`,
`step(dt)`, `rider{x,y,vx,vy,speed,angle,state,mount,flips}` (`state`: ground|air|grind|crash|dead),
`avalanche{x,speed}`, `score`, `mult`, `comboTime`, `stats`, `over`, `overReason`, `drainEvents()`.
- [ ] Tests: Tippen springt; Halten dreht rückwärts; 360° und saubere Landung zählt 1 Flip, gibt Punkte,
      Tempo und Multiplikator +1; schiefe Landung stürzt und setzt den Multiplikator zurück; Reittier fängt den Sturz ab;
      Fels stürzt ohne Reittier, mit Reittier zerbricht er; Schiene lässt sich grinden; Abgrund beendet den Lauf;
      Lawine beendet den Lauf bei Untätigkeit; einfacher Bot schafft im Median über 20 Seeds mindestens 600 m
- [ ] Rot, umsetzen, grün, Commit

### Task 3: Fortschritt — `snowboard/js/progress.js`, Test `snowboard/tests/progress.test.js`
**Produces:** `BOARDS[{id,name,price,perk,colors,mods}]`, `loadSave(storage)`, `writeSave(storage, save)`,
`missionProgress(mission, stats) -> {value, goal, done}`, `missionText(mission)`,
`finishRun(save, stats, score) -> {save, newBest, completed, earned}`, `buyBoard(save,id)`, `selectBoard(save,id)`.
- [ ] Tests: defekter oder werfender Speicher ergibt Standardwerte; immer drei verschiedene Aufgaben; erledigte
      werden ersetzt und belohnt; Rekord steigt nur; Kauf nur bei genug Münzen
- [ ] Rot, umsetzen, grün, Commit

### Task 4: Darstellung und Bedienung — `index.html`, `style.css`, `js/render.js`, `js/audio.js`, `js/main.js`
**Consumes:** alles oben. **Produces:** `class Renderer(canvas)` mit `resize()`, `draw(game, dt, boardColors)`,
`onEvent(e, game)`; `class Sound` mit `unlock()`, `play(name, n)`, `update(game)`, `setMuted(b)`.
- [ ] Umsetzen: Startbild, HUD, Pause, Ergebnis, Boards, Drehhinweis, Parallaxe, Tag/Nacht, Schneefall, Lawine
- [ ] Im Browser prüfen (Touch, 844×390, 568×250, Hochformat, Hintergrund, `touchcancel`), Bilder ansehen, Commit

### Task 5: Installation und offline — `manifest.webmanifest`, `sw.js`, `icons/`, `tools/stamp.js`, Test `tests/offline.test.js`
- [ ] Tests: jede ausgelieferte Datei steht in der Cache-Liste und existiert; `VERSION` entspricht dem Inhalts-Hash
- [ ] Umsetzen, im Browser offline neu laden, Commit und Push
