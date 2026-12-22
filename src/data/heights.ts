// Guess the height: [name, height in metres, emoji shown when there is no photo, Wikipedia title if not the name].
// Animals at the shoulder unless noted; buildings to the tip. Film figures are the commonly cited ones:
// Megatron 35 ft and Optimus Prime 28 ft from the 2007 film's tech specs, Godzilla 2014 108 m, Kong (Skull Island) 104 ft.
export type Thing = [name: string, m: number, emoji: string, wiki?: string];
export const HEIGHTS: Thing[] = [
  ['Usain Bolt', 1.95, '🏃'], ['Lionel Messi', 1.70, '⚽'], ["Shaquille O'Neal", 2.16, '🏀'], ['Robert Wadlow, the tallest man ever', 2.72, '🧍', 'Robert Wadlow'],
  ['Darth Vader', 2.02, '🦹'], ['Chewbacca', 2.28, '🐻'], ['Megatron (2007 film)', 10.7, '🤖', 'Megatron'], ['Optimus Prime (2007 film)', 8.5, '🤖', 'Optimus Prime'],
  ['Godzilla (2014)', 108, '🦖', 'Godzilla (MonsterVerse)'], ['King Kong (Kong: Skull Island)', 31.7, '🦍', 'Kong: Skull Island'],
  ['Giraffe (to the head)', 5.5, '🦒', 'Giraffe'], ['African elephant', 3.2, '🐘', 'African bush elephant'], ['Ostrich (to the head)', 2.5, '🐦', 'Common ostrich'],
  ['Emperor penguin', 1.1, '🐧'], ['Horse', 1.6, '🐎'], ['Moose', 2.0, '🫎'],
  ['London double-decker bus', 4.38, '🚌', 'AEC Routemaster'], ['Fiat 500', 1.49, '🚗', 'Fiat 500 (2007)'], ['Formula One car', 0.95, '🏎️'],
  ['Boeing 747', 19.4, '✈️'], ['Airbus A380', 24.1, '✈️'], ['Saturn V rocket', 110.6, '🚀', 'Saturn V'], ['RMS Titanic (keel to funnel top)', 53.3, '🚢', 'RMS Titanic'],
  ['Eiffel Tower', 330, '🗼'], ['Burj Khalifa', 828, '🏙️'], ['Statue of Liberty (with pedestal)', 93, '🗽', 'Statue of Liberty'], ['Big Ben', 96, '🕰️'],
  ['Leaning Tower of Pisa', 56, '🏛️'], ['Christ the Redeemer (with pedestal)', 38, '⛪', 'Christ the Redeemer (statue)'], ['Great Pyramid of Giza', 138.5, '🔺'],
  ['Empire State Building', 443, '🏢'], ['Taj Mahal', 73, '🕌'], ['Arc de Triomphe', 50, '🏛️'], ['Colosseum', 48, '🏟️'], ['Näsinneula tower, Tampere', 168, '🗼', 'Näsinneula'],
  ['Helsinki Olympic Stadium tower', 72.7, '🏟️', 'Helsinki Olympic Stadium'], ['Space Needle', 184, '🗼'], ['CN Tower', 553, '🗼'], ['Tokyo Skytree', 634, '🗼'],
  ['Petronas Towers', 452, '🏙️'], ['Statue of Unity', 182, '🗿'], ['London Eye', 135, '🎡'],
];
// Every thing needs a partner 0.2 to 3.2 times its height, or it could never be asked.
console.assert(HEIGHTS.every(([, m], o) => HEIGHTS.some(([, r], i) => i !== o && m / r > .2 && m / r < 3.2)), 'height without a partner');
