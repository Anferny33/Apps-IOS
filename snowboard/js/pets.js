// Begleiter: fahren oder fliegen hinterher und helfen ein wenig. Wirkung in game.js, Bild in render.js; fly: Flughöhe über der Spur.
export const PETS = [
  { id: 'pinguin', name: 'Pinguin Pip', price: 150, fly: 0, perk: 'Holt Münzen, die du knapp verpasst' },
  { id: 'eule', name: 'Eule Olga', price: 250, fly: 62, perk: 'Deine Superkraft lädt ein Viertel schneller' },
  { id: 'husky', name: 'Husky Balu', price: 350, fly: 0, perk: 'Nach einem Sturz bist du doppelt so schnell wieder auf' },
  { id: 'drache', name: 'Drache Funki', price: 500, fly: 56, perk: 'Verbrennt alle zwölf Sekunden einen Fels vor dir' },
  { id: 'rentier', name: 'Rentier Rudi', price: 700, fly: 44, perk: 'Rettet dich einmal pro Lauf aus dem Abgrund' },
];
export const petOf = id => PETS.find(p => p.id === id) ?? null;
/** fetch: Pause zwischen zwei Münzen, reach: Abstand nach oben und unten; fire: Pause zwischen zwei Feuerstößen in Sekunden */
export const HELP = { fetch: 0.3, reach: 150, charge: 1.25, crash: 0.5, fire: 12 };
