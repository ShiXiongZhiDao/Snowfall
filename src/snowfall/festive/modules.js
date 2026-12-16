// snowfall: ES-module bridge for the festive layer. The rule modules are dual
// format: in the browser they attach themselves to `globalThis`, while Node (main
// process and tests) loads them through CommonJS. Importing the namespace and
// falling back to the CJS default keeps a single source of truth and lets the
// overlay module be imported in tests too.
import * as constantsNs from './constants.js';
import * as artNs from './art.js';
import * as coordinatesNs from './coordinate-mapper.js';
import * as snowMassNs from './snow-mass.js';
import * as physicsNs from './physics.js';
import * as scenesNs from './scene.js';
import * as occlusionNs from './occlusion.js';

function resolve(name, namespace) {
  const value = globalThis[name] || (namespace && namespace.default) || namespace;
  if (!value || Object.keys(value).length === 0) throw new Error(`Snowfall festive module failed to load: ${name}`);
  return value;
}

export const Constants = resolve('SnowfallFestiveConstants', constantsNs);
export const Art = resolve('SnowfallFestiveArt', artNs);
export const Coordinates = resolve('SnowfallFestiveCoordinates', coordinatesNs);
export const SnowMass = resolve('SnowfallFestiveSnowMass', snowMassNs);
export const Physics = resolve('SnowfallFestivePhysics', physicsNs);
export const Scenes = resolve('SnowfallFestiveScene', scenesNs);
export const Occlusion = resolve('SnowfallFestiveOcclusion', occlusionNs);
