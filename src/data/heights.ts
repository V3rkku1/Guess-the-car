// Guess the height: [name, height in metres, emoji drawn as a silhouette]. No photos: their background hides the true height.
// Animals at the shoulder unless noted; buildings to the tip. Film figures are the commonly cited ones:
// Megatron 35 ft and Optimus Prime 28 ft from the 2007 film's tech specs, Godzilla 2014 108 m, Kong (Skull Island) 104 ft.
export type Thing = [name: string, m: number, emoji: string];
export const HEIGHTS: Thing[] = [
  ['Usain Bolt', 1.95, '🧍'], ['Lionel Messi', 1.70, '🧍'], ["Shaquille O'Neal", 2.16, '🧍'], ['Robert Wadlow, the tallest man ever', 2.72, '🧍'],
  ['Darth Vader', 2.02, '🧍'], ['Chewbacca', 2.28, '🧍'], ['Megatron (2007 film)', 10.7, '🧍'], ['Optimus Prime (2007 film)', 8.5, '🧍'],
  ['Godzilla (2014)', 108, '🦖'], ['King Kong (Kong: Skull Island)', 31.7, '🦍'],
  ['Giraffe (to the head)', 5.5, '🦒'], ['African elephant', 3.2, '🐘'], ['Ostrich (to the head)', 2.5, '🐦'],
  ['Emperor penguin', 1.1, '🐧'], ['Horse', 1.6, '🐎'], ['Moose', 2.0, '🦌'],
  ['London double-decker bus', 4.38, '🚌'], ['Fiat 500', 1.49, '🚗'], ['Formula One car', 0.95, '🏎️'],
  ['Boeing 747', 19.4, '✈️'], ['Airbus A380', 24.1, '✈️'], ['Saturn V rocket', 110.6, '🚀'], ['RMS Titanic (keel to funnel top)', 53.3, '🚢'],
  ['Eiffel Tower', 330, '🗼'], ['Burj Khalifa', 828, '🗼'], ['Statue of Liberty (with pedestal)', 93, '🗽'], ['Big Ben', 96, '🗼'],
  ['Leaning Tower of Pisa', 56, '🏛️'], ['Christ the Redeemer (with pedestal)', 38, '⛪'], ['Great Pyramid of Giza', 138.5, '🔺'],
  ['Empire State Building', 443, '🏢'], ['Taj Mahal', 73, '🕌'], ['Arc de Triomphe', 50, '🏛️'], ['Colosseum', 48, '🏟️'], ['Näsinneula tower, Tampere', 168, '🗼'],
  ['Helsinki Olympic Stadium tower', 72.7, '🏟️'], ['Space Needle', 184, '🗼'], ['CN Tower', 553, '🗼'], ['Tokyo Skytree', 634, '🗼'],
  ['Petronas Towers', 452, '🗼'], ['Statue of Unity', 182, '🧍'], ['London Eye', 135, '🎡'],
  // Characters: official guide heights (Star Wars Databank, Pokédex, Pacific Rim and Gundam specs) or the commonly cited figure.
  ['Yoda', 0.66, '🧍'], ['R2-D2', 1.09, '🤖'], ['C-3PO', 1.67, '🧍'], ['AT-AT walker', 22.5, '🐘'],
  ['Pikachu', 0.4, '🐁'], ['Snorlax', 2.1, '🧸'], ['Charizard', 1.7, '🐉'], ['Onix', 8.8, '🐍'], ['Wailord', 14.5, '🐋'],
  ['The Iron Giant', 15.2, '🧍'], ['Gipsy Danger (Pacific Rim)', 79, '🧍'], ['RX-78-2 Gundam', 18, '🧍'],
  ['Ultraman', 40, '🧍'], ['Godzilla (1954)', 50, '🦖'], ['Shin Godzilla', 118.5, '🦖'], ['The Hulk (MCU)', 2.44, '🧍'],
  ['Tyrannosaurus rex (at the hips)', 3.7, '🦖'], ['Dwayne Johnson', 1.96, '🧍'], ['Peter Dinklage', 1.35, '🧍'],
  ['Hafþór Björnsson, The Mountain', 2.05, '🧍'], ['Tom Cruise', 1.70, '🧍'],
];
// Every thing needs a partner 0.2 to 3.2 times its height, or it could never be asked.
console.assert(HEIGHTS.every(([, m], o) => HEIGHTS.some(([, r], i) => i !== o && m / r > .2 && m / r < 3.2)), 'height without a partner');
