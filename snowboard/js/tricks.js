// Tricks zum Freischalten. dir: Wischrichtung; time: Dauer in Sekunden; boost in Sekunden, coins und points nach der Landung.
// twice: Kennung des einfachen Tricks; wer gleich noch einmal in dieselbe Richtung wischt, macht daraus diesen hier.
export const TRICKS = [
  { id: 'grab', name: 'Grab', dir: 'down', price: 80, time: 0.5, boost: 0.5, coins: 3, points: 80, perk: 'Greif im Sprung ans Board', how: 'In der Luft nach unten wischen' },
  { id: 'schiene', name: 'Schienen-Dreher', dir: 'rail', price: 120, time: 0.55, boost: 0.8, coins: 5, points: 120, perk: 'Dreh dich auf der Schiene', how: 'Auf einer Schiene wischen' },
  { id: 'dreher', name: '360', dir: 'right', price: 150, time: 0.6, boost: 0.8, coins: 5, points: 150, perk: 'Einmal um dich selbst', how: 'In der Luft nach rechts wischen' },
  { id: 'superman', name: 'Superman', dir: 'up', price: 220, time: 0.6, boost: 1, coins: 7, points: 220, perk: 'Flieg lang ausgestreckt', how: 'In der Luft nach oben wischen' },
  { id: 'wirbel', name: 'Feuer-Tornado', dir: 'left', price: 300, time: 0.8, boost: 1.4, coins: 10, points: 350, perk: 'Dreimal rundum im Feuerwirbel', how: 'In der Luft nach links wischen' },
  { id: 'meteor', name: 'Meteor', twice: 'grab', dir: 'down', price: 250, time: 0.7, boost: 1.4, coins: 9, points: 300, perk: 'Zusammengerollt als glühende Kugel', how: 'In der Luft zweimal schnell nach unten wischen' },
  { id: 'handstand', name: 'Schienen-Handstand', twice: 'schiene', dir: 'rail', price: 280, time: 0.8, boost: 1.3, coins: 9, points: 320, perk: 'Kopfüber die Schiene entlang', how: 'Auf einer Schiene zweimal schnell wischen' },
  { id: 'kreisel', name: '1080', twice: 'dreher', dir: 'right', price: 340, time: 0.8, boost: 1.5, coins: 11, points: 400, perk: 'Dreimal blitzschnell um dich selbst', how: 'In der Luft zweimal schnell nach rechts wischen' },
  { id: 'jongleur', name: 'Board-Jongleur', twice: 'superman', dir: 'up', price: 420, time: 0.85, boost: 1.7, coins: 13, points: 480, perk: 'Wirf das Board hoch und fang es wieder', how: 'In der Luft zweimal schnell nach oben wischen' },
  { id: 'phoenix', name: 'Phönix', twice: 'wirbel', dir: 'left', price: 520, time: 1, boost: 2, coins: 16, points: 650, perk: 'Mit brennenden Flügeln durch die Luft', how: 'In der Luft zweimal schnell nach links wischen' },
];
/** Der zweite Wisch zählt, solange der erste Trick läuft, und noch so viele Sekunden danach. */
export const AGAIN = 0.3;
export const trickOf = id => TRICKS.find(t => t.id === id);

/** Richtung einer Wischbewegung oder null, wenn sie zu kurz ist. */
export function swipe(dx, dy, least = 26) {
  if (Math.hypot(dx, dy) < least) return null;
  return Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 'right' : 'left') : (dy > 0 ? 'down' : 'up');
}
