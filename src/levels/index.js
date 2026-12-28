// All the worlds, in the classic order. (Which ones are open is up to the map: src/game/worldmap.js.)
import backyard from './backyard.js';
import canyon from './canyon.js';
import moon from './moon.js';
import storm from './storm.js';
import city from './city.js';
import castle from './castle.js';
import lagoon from './lagoon.js';
import volcano from './volcano.js';
import candy from './candy.js';
import attic from './attic.js';
import jungle from './jungle.js';
import cosmic from './cosmic.js';
import shoebox from './shoebox.js';
import glasshouse from './glasshouse.js';
import popsicle from './popsicle.js';
import parade from './parade.js';
import clockwork from './clockwork.js';
import crystal from './crystal.js';
import observatory from './observatory.js';
import carnival from './carnival.js';

carnival.icon = '🎡';

import { TOUR } from './tour/index.js';
import bucees from './bucees.js';
import gingerbread from './gingerbread.js';
import { withOpening } from './openings.js';

export const LEVELS = [backyard, canyon, moon, storm, city, castle, lagoon, volcano, candy, attic, jungle, cosmic, shoebox, glasshouse, popsicle, parade, clockwork, crystal, observatory, carnival, ...TOUR, bucees, gingerbread].map(withOpening);

export const MUSIC = {
  menu: 'assets/audio/menu-bed.ogg',
  meadow: 'assets/audio/menu-bed.ogg',
  canyon: 'assets/audio/menu-bed.ogg',
  city: 'assets/audio/menu-bed.ogg',
  space: 'assets/audio/menu-bed.ogg',
};
