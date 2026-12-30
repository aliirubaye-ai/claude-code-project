import { Blocky } from './blocky.js';
// ---- blocky avatar characters (likeness by colours, hair, beard, glasses, hijab)
const ALI_BASE = { skin: '#a96b45', hair: { color: '#15100c', cap: 0.3, quiff: true }, beard: 'rgba(22,14,10,0.92)', glasses: '#3b2d22', browW: 11, browColor: '#120c08', build: 1.05, shoes: '#1a1a1a' };
const MAR_BASE = { skin: '#e6b896', lashes: true, blush: 0.28, browW: 8, browColor: '#2a1a10', build: 0.95, height: 0.95, legs: '#222', shoes: '#151515' };
const outfits = {
  ali_blazer: { top: '#f2f0ec', jacket: '#1d1d20', legs: '#26262a' },
  ali_orange: { top: '#c0682c', buttons: true, pocket: true, legs: '#2d2f36', collar: true },
  ali_grey: { top: '#8c8d8f', zip: true, legs: '#25262a', collar: true },
  mar_black: { top: '#2a2a2e', jacket: '#141416', legs: '#18181a', hijab: { color: '#17171a' } },
  mar_beige: { top: '#3a3633', jacket: '#2a2522', legs: '#1e1e20', hijab: { color: '#c9a98c' } },
  mar_rose: { top: '#ece6df', jacket: '#7d8089', legs: '#2a2a2e', hijab: { color: '#dc98a8' } },
  ali_home: { top: '#ece8e0', legs: '#3a3c44', collar: true },
  ali_selfie: { top: '#c9cacb', zip: true, jacket: '#151515', legs: '#25262a' },
  mar_selfie: { top: '#f2f0ec', jacket: '#111113', legs: '#18181a', hijab: { color: '#17171a' } },
};
export function makeAli(outfit = 'ali_blazer', extra = {}) { return new Blocky({ ...ALI_BASE, ...outfits[outfit], ...extra }); }
export function makeMaryam(outfit = 'mar_black', extra = {}) { return new Blocky({ ...MAR_BASE, ...outfits[outfit], ...extra }); }
export function makeYoungAli() {
  return new Blocky({ skin: '#a96b45', height: 0.62, build: 0.9, child: true, hair: { color: '#15100c', cap: 0.34, bangs: true }, browW: 8, browColor: '#120c08', top: '#5a7fa8', legs: '#4a4038', collar: true, shoes: '#3a2a20' });
}
export function makeYoungMaryam() {
  return new Blocky({ skin: '#e6b896', height: 0.58, build: 0.85, child: true, blush: 0.32, browW: 7, browColor: '#2a1810',
    hair: { color: '#2a1810', cap: 0.36, braid: true, bangs: true, back: 0.85, side: 0.25 }, dress: '#b8343a', legs: '#b8343a', hideLegs: true, shoes: '#5a1a1a' });
}
export function makeMother() {
  return new Blocky({ skin: '#c99272', height: 0.96, build: 1.08, blush: 0.12, lashes: true, browW: 8, browColor: '#3a2a20', dress: '#1d1d20', legs: '#1d1d20', hideLegs: true, hijab: { color: '#18181b' } });
}
export function makeFather() {
  return new Blocky({ skin: '#b07250', hair: { color: '#c4bfb6', cap: 0.24 }, mustache: '#cfcac2', browW: 10, browColor: '#8d877e', top: '#6e6455', jacket: '#3e3a36', legs: '#2c2a28', build: 1.12, shoes: '#2a201a' });
}
export function makeYoungFather(kind) { // fathers before 2006 (younger, dark hair)
  if (kind === 'faleh') return new Blocky({ skin: '#c48a64', hair: { color: '#1e1712', cap: 0.3 }, mustache: '#1e1712', browW: 10, browColor: '#1e1712', top: '#e8e2d6', legs: '#3b3a40', collar: true, build: 1.05 });
  return new Blocky({ skin: '#b07250', hair: { color: '#1a130e', cap: 0.28 }, mustache: '#1a130e', browW: 10, browColor: '#1a130e', top: '#8a9aa6', legs: '#2c2a28', collar: true, build: 1.05 });
}
