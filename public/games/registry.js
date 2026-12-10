import g01 from './game01.js';
import g02 from './game02.js';
import g03 from './game03.js';
import g04 from './game04.js';
import g05 from './game05.js';
import g06 from './game06.js';
import g07 from './game07.js';
import g08 from './game08.js';
import g09 from './game09.js';
import g10 from './game10.js';
import g11 from './game11.js';
import g12 from './game12.js';
import g13 from './game13.js';
import g14 from './game14.js';
import g15 from './game15.js';
import g16 from './game16.js';
import g17 from './game17.js';
import g18 from './game18.js';
import g19 from './game19.js';
import g20 from './game20.js';
import g21 from './game21.js';
import g22 from './game22.js';
import g23 from './game23.js';
import g24 from './game24.js';
import g25 from './game25.js';
import g26 from './game26.js';
import g27 from './game27.js';
import g28 from './game28.js';
import g29 from './game29.js';
import g30 from './game30.js';
import g31 from './game31.js';
import g32 from './game32.js';
import g33 from './game33.js';
import g34 from './game34.js';
import g35 from './game35.js';
import g36 from './game36.js';
import g37 from './game37.js';
import g38 from './game38.js';
import g39 from './game39.js';
import g40 from './game40.js';
import g41 from './game41.js';
import g42 from './game42.js';
import g43 from './game43.js';
import g44 from './game44.js';
import g45 from './game45.js';
import g46 from './game46.js';
import g47 from './game47.js';
import g48 from './game48.js';
import g49 from './game49.js';
import g50 from './game50.js';

export const games = [
  g01, g02, g03, g04, g05, g06, g07, g08, g09, g10,
  g11, g12, g13, g14, g15, g16, g17, g18, g19, g20,
  g21, g22, g23, g24, g25, g26, g27, g28, g29, g30,
  g31, g32, g33, g34, g35, g36, g37, g38, g39, g40,
  g41, g42, g43, g44, g45, g46, g47, g48, g49, g50
];

if (games.length !== 50 || new Set(games.map((game) => game.id)).size !== 50) {
  throw new Error('The game registry must contain exactly 50 unique games.');
}
