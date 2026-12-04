// Tuning constants for Starlight Survey. One fixed step keeps the simulation — and
// the screenshot autopilot — deterministic at any frame rate.
export const STEP = 1 / 60;
export const WORLD = { width: 4200, height: 3000 };
export const VIEW = { width: 1280, height: 720 };

export const SHIP = {
  radius: 14,
  thrust: 300, // px/s^2
  maxSpeed: 300,
  drag: 0.35, // per second, gentle space drag so the ship settles
  fuelDrain: 3.4, // per second of thrust
  fuelMax: 130,
  hullMax: 100,
};

export const SCAN = {
  range: 110, // extra px beyond a site's radius where scanning works
  time: 3.5, // seconds held in range to complete a survey
  maxSpeed: 150, // must be slower than this to hold a scan lock
};

export const STATION = {
  dockRange: 130, // extra px beyond the station radius where docking works
  refuelRate: 30, // fuel per second while docked
  repairRate: 6, // hull per second while docked
  orePrice: 6, // credits per unit of ore sold on docking
};

export const SITES_TO_WIN = 7;
export const BEST_KEY = 'starlight-survey-best-credits';
