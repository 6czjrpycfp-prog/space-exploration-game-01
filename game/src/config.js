// STARLIGHT SURVEY — tuning numbers and colours in one place.
// The world is a fixed star system (3600 x 2600); the renderer shows a 1280 x 720 window
// that follows the ship, so no rule below depends on the screen size.

export const WORLD = { width: 3600, height: 2600 };

/** The simulation's fixed step, in seconds: 60 updates a second whatever the display's rate. */
export const STEP = 1 / 60;

/** The window the camera shows. */
export const VIEW = { width: 1280, height: 720 };

export const SHIP = {
  radius: 14,
  accel: 300,
  turnSpeed: 3.4,
  drag: 0.22,
  maxSpeed: 340,
  fuelMax: 100,
  hullMax: 100,
  thrustFuel: 2.6,
  scanFuel: 0.7,
  dockRadius: 170,
  dockSpeed: 90,
};

export const STAR = { x: 1800, y: 1300, radius: 150, radiation: 340, flareRadiation: 560 };

export const STATION = { x: 430, y: 430, radius: 46 };

/** Spawn: just clear of Meridian Station, facing the open system. */
export const SPAWN = { x: 560, y: 560, angle: 0.6 };

/** Survey ranks: the visible progression ladder. `at` is discoveries needed. */
export const RANKS = [
  { at: 0, name: 'ROOKIE SURVEYOR', scanMult: 1.0, scanRangeBonus: 0 },
  { at: 2, name: 'SURVEYOR', scanMult: 1.25, scanRangeBonus: 15 },
  { at: 4, name: 'PATHFINDER', scanMult: 1.5, scanRangeBonus: 30 },
  { at: 6, name: 'STAR CARTOGRAPHER', scanMult: 1.8, scanRangeBonus: 45 },
  { at: 8, name: 'MASTER OF THE VOID', scanMult: 2.2, scanRangeBonus: 60 },
];

export const PLANETS = [
  { name: 'AURELIA', type: 'Terran world', x: 980, y: 640, radius: 56, color: '#4fae6b', color2: '#2e7fb8', resource: 'ore', yield: 42, data: 10, scanTime: 4.5, ring: false,
    blurb: 'Blue-green continents under thin cloud. Old riverbeds, no cities.' },
  { name: 'BRINEHOLD', type: 'Ocean world', x: 1450, y: 470, radius: 48, color: '#2e7fb8', color2: '#173f63', resource: 'he3', yield: 36, data: 12, scanTime: 4.5, ring: false,
    blurb: 'One endless ocean. Helium-3 vents bubble up from the deep trenches.' },
  { name: 'CINDERFALL', type: 'Volcanic world', x: 2360, y: 690, radius: 50, color: '#d8542e', color2: '#5c1f0e', resource: 'ore', yield: 48, data: 8, scanTime: 5, ring: false,
    blurb: 'Lava rivers glow through the cracks. Rich ore, angry geology.' },
  { name: 'GLACIEM', type: 'Ice world', x: 2920, y: 1080, radius: 52, color: '#bfe3f2', color2: '#5d8fa8', resource: 'data', yield: 30, data: 22, scanTime: 5, ring: false,
    blurb: 'Frozen seas hide a signal repeating every 11 minutes. Not natural.' },
  { name: 'THRENODY', type: 'Gas giant', x: 3080, y: 1920, radius: 80, color: '#d8a24a', color2: '#8a5a24', resource: 'he3', yield: 55, data: 10, scanTime: 6, ring: true,
    blurb: 'Banded storms wider than worlds. Scoop helium-3 from the upper clouds.' },
  { name: 'DUSTMERE', type: 'Desert world', x: 2380, y: 2180, radius: 46, color: '#c98f4e', color2: '#7a4d22', resource: 'ore', yield: 38, data: 12, scanTime: 4.5, ring: false,
    blurb: 'Dune seas and buried ruins. Something glints under the sand.' },
  { name: 'MYCELIA', type: 'Fungal world', x: 1150, y: 2080, radius: 50, color: '#9b6bc4', color2: '#4a2a6b', resource: 'data', yield: 28, data: 24, scanTime: 5.5, ring: false,
    blurb: 'A single organism the size of a continent, dreaming in spores.' },
  { name: 'VESPER', type: 'Crystal world', x: 620, y: 1520, radius: 44, color: '#6fe3d8', color2: '#1e6f78', resource: 'data', yield: 26, data: 26, scanTime: 5, ring: false,
    blurb: 'Crystal spires sing when the starlight hits them. Pure data.' },
];

export const ASTEROIDS = { count: 26, minRadius: 10, maxRadius: 26, maxSpeed: 42, hitDamage: 12 };

export const CACHE = { perPlanet: 3, radius: 11, bonus: 9, pickupRadius: 30 };

export const FLARE = { cycle: 42, warn: 5, duration: 9, drain: 7 };

export const SCAN = { baseRange: 115, maxSpeed: 260 };

export const SCORE = { scan: 150, pickup: 25, winBonus: 600 };

export const PALETTE = {
  backdrop: '#05070f',
  panel: 'rgba(10, 16, 32, 0.82)',
  panelBorder: 'rgba(120, 180, 255, 0.25)',
  text: '#e8f0ff',
  muted: '#93a5c4',
  accent: '#6fe3d8',
  gold: '#f2c94c',
  ore: '#e8a34c',
  he3: '#6fb7f2',
  data: '#c98ff2',
  fuel: '#7ee787',
  hull: '#ff7b72',
  danger: '#ff5d5d',
  station: '#8fd0ff',
};

export const FONT = 'system-ui, -apple-system, "Segoe UI", sans-serif';

/** Where the best score is kept between visits (this browser only). */
export const BEST_KEY = 'starlight-survey.best';
