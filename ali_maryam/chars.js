import { Person } from './people.js';
// ---- character definitions (stylized likenesses)
const ALI_BASE = {
  skin: '#a96b45', headR: 0.135, sx: 0.88, sy: 1.1, sz: 0.98, jaw: 0.1, cheek: 0.02, chin: 0.06,
  eyeR: 0.135, eyeX: 0.33, eyeY: 0.04, iris: '#2a170c', browW: 0.042, browArch: 0.025, browColor: '#120c08',
  nose: 1.3, ears: 1.25, lipColor: '#7e4440', lipU: 0.02, lipL: 0.03, mouthW: 0.34,
  hair: { color: '#15100c', thick: 0.025, top: 0.06, line: [[0, 0.7], [0.3, 0.76], [0.6, 0.62], [1.1, 0.42], [1.45, 0.3], [2.2, -0.15], [Math.PI, -0.4]] },
  beard: { color: '#0d0907', thick: 0.05, chinThick: 0.1 }, mouthOut: 0.035,
  glasses: { color: '#4b3d30', r: 0.21 },
  shoulders: 0.2, build: 1.05,
};
const MAR_BASE = {
  skin: '#e6b896', headR: 0.128, sx: 0.98, sy: 1.0, sz: 0.98, jaw: 0.08, cheek: 0.12, chin: 0.02,
  eyeR: 0.165, eyeX: 0.34, eyeY: 0.02, iris: '#4a2a15', lashes: true, browW: 0.026, browArch: 0.06, browColor: '#2a1a10',
  nose: 0.85, lipColor: '#c46d6d', lipU: 0.024, lipL: 0.032, mouthW: 0.42, blush: 0.22,
  shoulders: 0.19, build: 0.95, height: 0.95, handS: 0.88, legs: '#222', hideLegs: false,
};
const outfits = {
  ali_blazer: { top: '#f2f0ec', jacket: '#1d1d20', legs: '#26262a', collar: true, lapels: true },
  ali_orange: { top: '#b0602a', buttons: true, pocket: true, legs: '#2d2f36', collar: 'shirt' },
  ali_grey: { top: '#8c8d8f', zip: true, legs: '#25262a', collar: true },
  mar_black: { top: '#1a1a1c', jacket: '#141416', legs: '#18181a', hijab: { color: '#121214', studs: true } },
  mar_beige: { top: '#2b2b2e', jacket: '#26221f', legs: '#1e1e20', hijab: { color: '#c4a68c' } },
  mar_rose: { top: '#e9e4de', jacket: '#7d8089', legs: '#2a2a2e', hijab: { color: '#d895a4' } },
  ali_home: { top: '#ece8e0', legs: '#3a3c44', collar: true },
  ali_selfie: { top: '#c9cacb', zip: true, jacket: '#151515', jacketSheen: true, legs: '#25262a', collar: true },
  mar_selfie: { top: '#f2f0ec', jacket: '#111113', legs: '#18181a', hijab: { color: '#121214' } },
  mar_pink: { dress: '#d79aa6', dressSatin: true, hideLegs: true, legs: '#d79aa6', wideSleeves: true, hijab: { color: '#e2a7b2', satin: true } },
};
export function makeAli(outfit = 'ali_blazer', extra = {}) { return new Person({ ...ALI_BASE, ...outfits[outfit], ...extra }); }
export function makeMaryam(outfit = 'mar_black', extra = {}) { return new Person({ ...MAR_BASE, ...outfits[outfit], ...extra }); }
export function makeYoungAli() {
  return new Person({ ...ALI_BASE, beard: null, glasses: null, headR: 0.125, height: 0.62, build: 0.9, child: true, eyeR: 0.17, sy: 1.0, sx: 0.92,
    hair: { color: '#15100c', thick: 0.05, top: 0.1, line: [[0, 0.5], [0.6, 0.45], [1.2, 0.3], [1.5, 0.2], [2.2, -0.15], [Math.PI, -0.4]] }, top: '#5a7fa8', legs: '#4a4038', collar: true, nose: 0.9, ears: 1.2, browW: 0.03 });
}
export function makeYoungMaryam() {
  return new Person({ ...MAR_BASE, headR: 0.122, height: 0.58, build: 0.85, child: true, eyeR: 0.18, lashes: false,
    hair: { color: '#2a1810', thick: 0.06, top: 0.06, braid: true, line: [[0, 0.62], [0.8, 0.5], [1.3, 0.15], [1.6, -0.2], [2.2, -0.5], [Math.PI, -0.6]] },
    dress: '#b8343a', legs: '#b8343a', hideLegs: true, blush: 0.3 });
}
export function makeMother() {
  return new Person({ ...MAR_BASE, skin: '#c99272', headR: 0.13, eyeR: 0.14, cheek: 0.1, jaw: 0.06, blush: 0.1, height: 0.96, build: 1.08,
    dress: '#1a1a1c', legs: '#1a1a1c', hideLegs: true, wideSleeves: true, hijab: { color: '#151517' }, lipColor: '#9a5b55', browArch: 0.04 });
}
export function makeFather() {
  return new Person({ ...ALI_BASE, skin: '#b07250', beard: null, glasses: null, mustache: '#c8c4bc', eyeR: 0.12, sx: 0.92, jaw: 0.06, cheek: 0.06,
    hair: { color: '#bdb8b0', thick: 0.03, top: 0.03, line: [[0, 0.78], [0.5, 0.7], [1.0, 0.35], [1.5, 0.2], [2.2, -0.1], [Math.PI, -0.35]] },
    browColor: '#8d877e', top: '#6e6455', jacket: '#3e3a36', legs: '#2c2a28', collar: true, build: 1.12 });
}
export function makeFaleh() {
  return new Person({ ...ALI_BASE, skin: '#c48a64', beard: null, mustache: '#3a3430', eyeR: 0.125, sx: 0.95, sy: 1.04, jaw: 0.04, cheek: 0.1, nose: 1.2,
    glasses: { color: '#2b2622', r: 0.2 },
    hair: { color: '#4a4440', thick: 0.04, top: 0.04, line: [[0, 0.66], [0.6, 0.6], [1.0, 0.35], [1.5, 0.2], [2.2, -0.1], [Math.PI, -0.35]] },
    browColor: '#3a3430', top: '#d9d2c4', legs: '#3b3a40', collar: true, build: 1.1 });
}
export function makeYoungFather(kind) { // fathers before 2006 (younger, dark hair)
  if (kind === 'faleh') return new Person({ ...ALI_BASE, skin: '#c48a64', beard: null, mustache: '#1e1712', eyeR: 0.125, sx: 0.95, sy: 1.04, jaw: 0.04, cheek: 0.1, nose: 1.2, glasses: null,
    hair: { color: '#1e1712', thick: 0.05, top: 0.06, line: [[0, 0.58], [0.6, 0.55], [1.0, 0.35], [1.5, 0.2], [2.2, -0.1], [Math.PI, -0.35]] }, browColor: '#1e1712', top: '#e8e2d6', legs: '#3b3a40', collar: true, build: 1.05 });
  return new Person({ ...ALI_BASE, skin: '#b07250', beard: null, glasses: null, mustache: '#1a130e', eyeR: 0.12, sx: 0.92, jaw: 0.06, cheek: 0.06,
    hair: { color: '#1a130e', thick: 0.04, top: 0.05, line: [[0, 0.64], [0.5, 0.6], [1.0, 0.35], [1.5, 0.2], [2.2, -0.1], [Math.PI, -0.35]] }, top: '#8a9aa6', legs: '#2c2a28', collar: true, build: 1.05 });
}
