# Schneekugel: winzig in der Spielzeugwelt

Gebaut am 01.01.2027 im Auftrag „neue Map mit ganz vielen neuen Ideen, trotzdem winterlich“.

**Idee:** Man fährt in einer riesigen Schneekugel. Das Dorf ist aus Lebkuchen, dahinter stehen Teddy, Weihnachtsbaum und Kakaotasse wie Berge, und draußen sitzt eine Katze.

**Nur hier:** Schachtelteufel (wirft durch ein Glockenspiel, das „Jingle Bells“ spielt), Trommeln (im Takt tippen), Zuckerringe (mit Trick doppelt), Spielzeugzug statt Schienen, Riesenkatze (rüttelt, dann schwebt alles und Tippen stößt nach oben).

**Dateien:** `js/globus.js` (Regeln), `js/globus-bild.js` (Darstellung), `tools/build-globus.py` (Bilder), Strecke in `js/world.js` (`boxSegment`, `drumSegment`, `ringSegment`, `katzeSegment`), Eigenheiten in `js/maps.js`.

## Geheime Figur: Nussknacker Knox

Kommt, wenn man in einem Lauf zweimal schwerelos durch die Kugel schwebt (Statistik `shakes`). Seine Kraft „Aufziehwerk“ steht in `js/werk.js`: den Kraftknopf halten zieht auf, loslassen schießt los, Tippen auf die Piste springt wie immer; im grünen Bereich (72 bis 100 Prozent) ist es eine volle Feder mit Münzen und mehr Kombo, darüber überdreht sie. Seinen Hut trägt er, bis man ihm einen anderen aufsetzt.
