// Verbrauchs-Items: werden mit Münzen auf Vorrat gekauft und bei Gebrauch aufgezehrt. auto: wirkt von selbst, die anderen tippt man am Start des Laufs an; any: geht im ganzen Lauf; gang: Knopf erscheint nur, wenn die Schneeball-Gang da ist.
export const ITEM_MAX = 9;
export const ITEMS = [
  { id: 'rettung', name: 'Rettungssprung', price: 40, auto: true, perk: 'Holt dich die Lawine ein, schleudert er dich weit nach vorn. Einmal je Lauf.' },
  { id: 'helm', name: 'Schutzhelm', price: 35, auto: true, perk: 'Der erste Sturz im Lauf zählt nicht, du fährst einfach weiter.' },
  { id: 'startrakete', name: 'Startrakete', price: 30, perk: 'Am Start antippen: Du schießt mit vollem Tempo los.' },
  { id: 'magnet', name: 'Münzmagnet', price: 25, perk: 'Am Start antippen: zieht den ganzen Lauf lang Münzen an.' },
  { id: 'pfeife', name: 'Lockpfeife', price: 30, any: true, perk: 'Jederzeit antippen: ruft sofort ein großes Reittier herbei.' },
  { id: 'doppel', name: 'Münz-Verdoppler', price: 50, perk: 'Am Start antippen: Alle Münzen in diesem Lauf zählen doppelt.' },
  { id: 'kanone', name: 'Schneekanone', price: 30, any: true, perk: 'Jederzeit antippen: Ein Schuss nach hinten wirft die Lawine weit zurück.' },
  { id: 'werfer', name: 'Rocket Launcher', price: 35, any: true, gang: true, perk: 'Antippen, wenn die Schneeball-Gang auftaucht: Ein Schuss, und sie fliegt auseinander.' },
  { id: 'ladung', name: 'Volle Ladung', price: 20, any: true, perk: 'Jederzeit antippen: Deine Superkraft ist sofort bereit.' },
  { id: 'gleiter', name: 'Gleitschirm', price: 25, any: true, perk: 'Jederzeit antippen: Dein nächster Sprung segelt doppelt so weit.' },
  { id: 'glueck', name: 'Glücksticket', price: 30, auto: true, perk: 'Am Ende des Laufs wartet eine Überraschung: Münzen oder ein Item.' },
];

/** Was ein Glücksticket bringt; dice liefert Zufallszahlen von 0 bis 1. Im Schnitt etwas mehr, als es kostet. */
export function draw(dice = Math.random) {
  const r = dice();
  if (r < 0.3) { const list = ITEMS.filter(i => i.id !== 'glueck'); return { item: list[Math.floor(dice() * list.length)].id }; }
  return { coins: r < 0.6 ? 15 : r < 0.85 ? 35 : r < 0.97 ? 70 : 200 };
}
