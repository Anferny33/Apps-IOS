// Tricks zum Freischalten. dir: Wischrichtung; time: Dauer in Sekunden; boost in Sekunden, coins und points nach der Landung.
export const TRICKS = [
  { id: 'grab', name: 'Grab', dir: 'down', price: 80, time: 0.5, boost: 0.5, coins: 3, points: 80, perk: 'Greif im Sprung ans Board', how: 'In der Luft nach unten wischen' },
  { id: 'schiene', name: 'Schienen-Dreher', dir: 'rail', price: 120, time: 0.55, boost: 0.8, coins: 5, points: 120, perk: 'Dreh dich auf der Schiene', how: 'Auf einer Schiene wischen' },
  { id: 'dreher', name: '360', dir: 'right', price: 150, time: 0.6, boost: 0.8, coins: 5, points: 150, perk: 'Einmal um dich selbst', how: 'In der Luft nach rechts wischen' },
  { id: 'superman', name: 'Superman', dir: 'up', price: 220, time: 0.6, boost: 1, coins: 7, points: 220, perk: 'Flieg lang ausgestreckt', how: 'In der Luft nach oben wischen' },
  { id: 'wirbel', name: 'Feuer-Tornado', dir: 'left', price: 300, time: 0.8, boost: 1.4, coins: 10, points: 350, perk: 'Dreimal rundum im Feuerwirbel', how: 'In der Luft nach links wischen' },
];
export const trickOf = id => TRICKS.find(t => t.id === id);

/** Richtung einer Wischbewegung oder null, wenn sie zu kurz ist. */
export function swipe(dx, dy, least = 26) {
  if (Math.hypot(dx, dy) < least) return null;
  return Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 'right' : 'left') : (dy > 0 ? 'down' : 'up');
}
