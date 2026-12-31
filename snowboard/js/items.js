// Verbrauchs-Items: werden mit Münzen auf Vorrat gekauft und bei Gebrauch aufgezehrt. auto: wirkt von selbst, die anderen tippt man am Start des Laufs an.
export const ITEM_MAX = 9;
export const ITEMS = [
  { id: 'rettung', name: 'Rettungssprung', price: 40, auto: true, perk: 'Holt dich die Lawine ein, schleudert er dich weit nach vorn. Einmal je Lauf.' },
  { id: 'startrakete', name: 'Startrakete', price: 30, perk: 'Am Start antippen: Du schießt mit vollem Tempo los.' },
  { id: 'magnet', name: 'Münzmagnet', price: 25, perk: 'Am Start antippen: zieht den ganzen Lauf lang Münzen an.' },
];
