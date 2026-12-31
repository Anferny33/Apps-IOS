// Verbrauchs-Items: werden mit Münzen auf Vorrat gekauft und bei Gebrauch aufgezehrt. auto: wirkt von selbst, die anderen tippt man am Start des Laufs an; any: geht im ganzen Lauf.
export const ITEM_MAX = 9;
export const ITEMS = [
  { id: 'rettung', name: 'Rettungssprung', price: 40, auto: true, perk: 'Holt dich die Lawine ein, schleudert er dich weit nach vorn. Einmal je Lauf.' },
  { id: 'helm', name: 'Schutzhelm', price: 35, auto: true, perk: 'Der erste Sturz im Lauf zählt nicht, du fährst einfach weiter.' },
  { id: 'startrakete', name: 'Startrakete', price: 30, perk: 'Am Start antippen: Du schießt mit vollem Tempo los.' },
  { id: 'magnet', name: 'Münzmagnet', price: 25, perk: 'Am Start antippen: zieht den ganzen Lauf lang Münzen an.' },
  { id: 'pfeife', name: 'Lockpfeife', price: 30, any: true, perk: 'Jederzeit antippen: ruft sofort ein großes Reittier herbei.' },
  { id: 'doppel', name: 'Münz-Verdoppler', price: 50, perk: 'Am Start antippen: Alle Münzen in diesem Lauf zählen doppelt.' },
];
