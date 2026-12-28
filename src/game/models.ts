import * as THREE from 'three';
import {
  JetpackConfig,
  PowerUpType,
  SkyZoneId,
  SuitCosmeticConfig,
} from './types';

export interface FlameRef {
  outer: THREE.Mesh;
  inner: THREE.Mesh;
  baseScale: number;
}

export interface JetpackRig {
  group: THREE.Group;
  flames: FlameRef[];
  spinParts: THREE.Object3D[];
}

export interface PilotRig {
  root: THREE.Group;
  body: THREE.Group;
  leftArm: THREE.Group;
  rightArm: THREE.Group;
  leftLeg: THREE.Group;
  rightLeg: THREE.Group;
  jetpackMount: THREE.Group;
  shieldDome: THREE.Mesh;
  magnetRing: THREE.Mesh;
  haloRing: THREE.Mesh;
  jetpack: JetpackRig;
  suitMaterials: {
    jacket: THREE.MeshStandardMaterial;
    trim: THREE.MeshStandardMaterial;
    helmet: THREE.MeshStandardMaterial;
    visor: THREE.MeshPhysicalMaterial;
  };
}

export function createGlowTexture(innerHex: string, midHex: string): THREE.CanvasTexture {
  const size = 128;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const grad = ctx.createRadialGradient(size / 2, size / 2, 2, size / 2, size / 2, size / 2);
  grad.addColorStop(0, innerHex);
  grad.addColorStop(0.35, midHex);
  grad.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function createLaunchpadTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const size = 512;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#334155';
  ctx.fillRect(0, 0, size, size);

  // Subtle concrete panel grid
  ctx.strokeStyle = 'rgba(255,255,255,0.08)';
  ctx.lineWidth = 3;
  for (let i = 64; i < size; i += 64) {
    ctx.beginPath();
    ctx.moveTo(i, 0);
    ctx.lineTo(i, size);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(0, i);
    ctx.lineTo(size, i);
    ctx.stroke();
  }

  // Outer hazard stripe ring
  ctx.save();
  ctx.translate(size / 2, size / 2);
  ctx.strokeStyle = '#f59e0b';
  ctx.lineWidth = 18;
  ctx.setLineDash([28, 22]);
  ctx.beginPath();
  ctx.arc(0, 0, 195, 0, Math.PI * 2);
  ctx.stroke();
  ctx.setLineDash([]);

  // Inner bright ring
  ctx.strokeStyle = '#f8fafc';
  ctx.lineWidth = 8;
  ctx.beginPath();
  ctx.arc(0, 0, 145, 0, Math.PI * 2);
  ctx.stroke();

  // Launch chevrons pointing up
  ctx.strokeStyle = '#38bdf8';
  ctx.lineWidth = 12;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.beginPath();
  ctx.moveTo(-48, 32);
  ctx.lineTo(0, -40);
  ctx.lineTo(48, 32);
  ctx.stroke();
  ctx.restore();

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = Math.min(maxAnisotropy, 8);
  return tex;
}

// Cached procedural PBR textures so every metallic tank, suit, cliff, and grass surface has rich real-world detail
let _brushedMetalTex: THREE.CanvasTexture | null = null;
let _suitFabricTex: THREE.CanvasTexture | null = null;
let _rockTex: THREE.CanvasTexture | null = null;
let _grassTex: THREE.CanvasTexture | null = null;

function getBrushedMetalTexture(): THREE.CanvasTexture {
  if (_brushedMetalTex) return _brushedMetalTex;
  const s = 256;
  const c = document.createElement('canvas');
  c.width = s;
  c.height = s;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#e2e8f0';
  ctx.fillRect(0, 0, s, s);
  for (let i = 0; i < 420; i++) {
    const y = Math.random() * s;
    const alpha = 0.03 + Math.random() * 0.07;
    ctx.strokeStyle = Math.random() > 0.5 ? `rgba(255,255,255,${alpha})` : `rgba(15,23,42,${alpha})`;
    ctx.lineWidth = 1 + Math.random() * 1.4;
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(s, y);
    ctx.stroke();
  }
  // Subtle panel seam & rivets
  ctx.strokeStyle = 'rgba(15,23,42,0.16)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(0, s * 0.5);
  ctx.lineTo(s, s * 0.5);
  ctx.stroke();
  ctx.fillStyle = 'rgba(15,23,42,0.22)';
  for (let x = 16; x < s; x += 32) {
    ctx.beginPath();
    ctx.arc(x, s * 0.46, 2.2, 0, Math.PI * 2);
    ctx.arc(x, s * 0.54, 2.2, 0, Math.PI * 2);
    ctx.fill();
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  _brushedMetalTex = tex;
  return tex;
}

function getSuitFabricTexture(): THREE.CanvasTexture {
  if (_suitFabricTex) return _suitFabricTex;
  const s = 128;
  const c = document.createElement('canvas');
  c.width = s;
  c.height = s;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#f1f5f9';
  ctx.fillRect(0, 0, s, s);
  for (let y = 0; y < s; y += 4) {
    for (let x = 0; x < s; x += 4) {
      const bright = ((x + y) / 4) % 2 === 0;
      ctx.fillStyle = bright ? 'rgba(255,255,255,0.09)' : 'rgba(15,23,42,0.07)';
      ctx.fillRect(x, y, 2, 2);
    }
  }
  // Subtle quilted flight jacket seams
  ctx.strokeStyle = 'rgba(15,23,42,0.12)';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(0, s * 0.33);
  ctx.lineTo(s, s * 0.33);
  ctx.moveTo(0, s * 0.66);
  ctx.lineTo(s, s * 0.66);
  ctx.stroke();
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(2, 2);
  _suitFabricTex = tex;
  return tex;
}

function getRockTexture(): THREE.CanvasTexture {
  if (_rockTex) return _rockTex;
  const s = 256;
  const c = document.createElement('canvas');
  c.width = s;
  c.height = s;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#d6d3d1';
  ctx.fillRect(0, 0, s, s);
  for (let i = 0; i < 65; i++) {
    const y = Math.random() * s;
    const h = 4 + Math.random() * 14;
    ctx.fillStyle =
      Math.random() > 0.5
        ? `rgba(255,255,255,${0.06 + Math.random() * 0.08})`
        : `rgba(28,25,23,${0.08 + Math.random() * 0.14})`;
    ctx.fillRect(0, y, s, h);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  _rockTex = tex;
  return tex;
}

function getGrassTexture(): THREE.CanvasTexture {
  if (_grassTex) return _grassTex;
  const s = 256;
  const c = document.createElement('canvas');
  c.width = s;
  c.height = s;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#e5e7eb';
  ctx.fillRect(0, 0, s, s);
  for (let i = 0; i < 600; i++) {
    const x = Math.random() * s;
    const y = Math.random() * s;
    const r = 2 + Math.random() * 7;
    ctx.fillStyle =
      Math.random() > 0.45
        ? `rgba(255,255,255,${0.07 + Math.random() * 0.09})`
        : `rgba(20,83,45,${0.07 + Math.random() * 0.12})`;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(3, 3);
  _grassTex = tex;
  return tex;
}

function makeNozzleAndFlame(
  parent: THREE.Group,
  x: number,
  y: number,
  z: number,
  scale: number,
  bodyMat: THREE.Material,
  flameMat: THREE.Material,
  coreMat: THREE.Material
): FlameRef {
  const nozzle = new THREE.Mesh(
    new THREE.CylinderGeometry(0.11 * scale, 0.16 * scale, 0.24 * scale, 12),
    bodyMat
  );
  nozzle.position.set(x, y - 0.12 * scale, z);
  parent.add(nozzle);

  const lip = new THREE.Mesh(
    new THREE.TorusGeometry(0.155 * scale, 0.028 * scale, 8, 16),
    bodyMat
  );
  lip.rotation.x = Math.PI / 2;
  lip.position.set(x, y - 0.24 * scale, z);
  parent.add(lip);

  const outerGeo = new THREE.ConeGeometry(0.145 * scale, 0.9 * scale, 10);
  outerGeo.rotateX(Math.PI);
  outerGeo.translate(0, -0.45 * scale, 0);
  const outer = new THREE.Mesh(outerGeo, flameMat);
  outer.position.set(x, y - 0.22 * scale, z);
  parent.add(outer);

  const innerGeo = new THREE.ConeGeometry(0.08 * scale, 0.56 * scale, 8);
  innerGeo.rotateX(Math.PI);
  innerGeo.translate(0, -0.28 * scale, 0);
  const inner = new THREE.Mesh(innerGeo, coreMat);
  inner.position.set(x, y - 0.22 * scale, z);
  parent.add(inner);

  return { outer, inner, baseScale: scale };
}

export function buildJetpackModel(config: JetpackConfig): JetpackRig {
  const group = new THREE.Group();
  const flames: FlameRef[] = [];
  const spinParts: THREE.Object3D[] = [];

  const metalMap = getBrushedMetalTexture();
  const bodyMat = new THREE.MeshStandardMaterial({
    color: config.bodyColor,
    map: metalMap,
    metalness: 0.78,
    roughness: 0.24,
  });
  const accentMat = new THREE.MeshStandardMaterial({
    color: config.accentColor,
    metalness: 0.62,
    roughness: 0.26,
    emissive: config.accentColor,
    emissiveIntensity: config.price >= 5000 || config.rebirthRequired ? 0.38 : 0.12,
  });
  const darkMetalMat = new THREE.MeshStandardMaterial({
    color: '#1e293b',
    map: metalMap,
    metalness: 0.88,
    roughness: 0.22,
  });
  const flameMat = new THREE.MeshBasicMaterial({
    color: config.flameColor,
    transparent: true,
    opacity: 0.88,
  });
  const coreMat = new THREE.MeshBasicMaterial({
    color: config.flameCoreColor,
    transparent: true,
    opacity: 0.96,
  });

  // Central chassis plate
  const chassis = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.78, 0.28), darkMetalMat);
  chassis.position.set(0, 0.05, 0);
  group.add(chassis);

  // Twin primary fuel tanks
  const tankRadius = config.style === 'classic' ? 0.17 : 0.2;
  const tankHeight = config.style === 'classic' ? 0.86 : 0.96;
  const tankOffset = 0.27;
  for (const dir of [-1, 1]) {
    const tank = new THREE.Mesh(
      new THREE.CylinderGeometry(tankRadius, tankRadius, tankHeight, 16),
      bodyMat
    );
    tank.position.set(dir * tankOffset, 0.08, -0.06);
    group.add(tank);

    const cap = new THREE.Mesh(
      new THREE.SphereGeometry(tankRadius, 14, 10, 0, Math.PI * 2, 0, Math.PI / 2),
      accentMat
    );
    cap.position.set(dir * tankOffset, 0.08 + tankHeight / 2, -0.06);
    group.add(cap);

    const band = new THREE.Mesh(
      new THREE.TorusGeometry(tankRadius * 1.02, 0.03, 8, 16),
      accentMat
    );
    band.rotation.x = Math.PI / 2;
    band.position.set(dir * tankOffset, 0.14, -0.06);
    group.add(band);

    flames.push(
      makeNozzleAndFlame(
        group,
        dir * tankOffset,
        0.08 - tankHeight / 2,
        -0.06,
        config.style === 'reactor' || config.style === 'celestial' ? 1.15 : 1.0,
        darkMetalMat,
        flameMat,
        coreMat
      )
    );
  }

  // Distinct wings / energy cores per jetpack tier
  if (config.style === 'scout' || config.style === 'nova' || config.style === 'cosmic') {
    const wingLen = config.style === 'scout' ? 0.65 : config.style === 'nova' ? 0.9 : 1.1;
    for (const dir of [-1, 1]) {
      const wing = new THREE.Mesh(new THREE.BoxGeometry(wingLen, 0.36, 0.08), accentMat);
      wing.position.set(dir * (0.4 + wingLen * 0.45), 0.18, -0.1);
      wing.rotation.z = dir * -0.22;
      group.add(wing);

      if (config.style !== 'scout') {
        const pod = new THREE.Mesh(
          new THREE.CylinderGeometry(0.08, 0.1, 0.56, 10),
          bodyMat
        );
        pod.position.set(dir * (0.55 + wingLen * 0.52), 0.1, -0.1);
        group.add(pod);
        flames.push(
          makeNozzleAndFlame(
            group,
            dir * (0.55 + wingLen * 0.52),
            -0.18,
            -0.1,
            0.62,
            darkMetalMat,
            flameMat,
            coreMat
          )
        );
      }
    }
  } else if (config.style === 'thunder') {
    // Center third turbine + jagged yellow fins
    const centerTank = new THREE.Mesh(
      new THREE.CylinderGeometry(0.18, 0.18, 0.9, 14),
      accentMat
    );
    centerTank.position.set(0, 0.1, -0.16);
    group.add(centerTank);
    flames.push(makeNozzleAndFlame(group, 0, -0.35, -0.16, 1.05, darkMetalMat, flameMat, coreMat));

    for (const dir of [-1, 1]) {
      const fin = new THREE.Mesh(new THREE.ConeGeometry(0.28, 1.0, 4), accentMat);
      fin.rotation.z = dir * -1.25;
      fin.position.set(dir * 0.72, 0.34, -0.12);
      group.add(fin);
    }
  } else if (config.style === 'dragon' || config.style === 'phoenix') {
    // Swept dramatic layered dragon/phoenix wings
    for (const dir of [-1, 1]) {
      const wingMain = new THREE.Mesh(new THREE.BoxGeometry(1.15, 0.44, 0.08), bodyMat);
      wingMain.position.set(dir * 0.85, 0.34, -0.14);
      wingMain.rotation.z = dir * 0.35;
      wingMain.rotation.y = dir * -0.18;
      group.add(wingMain);

      const featherTop = new THREE.Mesh(new THREE.ConeGeometry(0.24, 1.25, 4), accentMat);
      featherTop.position.set(dir * 1.18, 0.62, -0.18);
      featherTop.rotation.z = dir * -0.98;
      group.add(featherTop);

      const featherMid = new THREE.Mesh(new THREE.ConeGeometry(0.18, 0.95, 4), accentMat);
      featherMid.position.set(dir * 1.0, 0.24, -0.16);
      featherMid.rotation.z = dir * -1.3;
      group.add(featherMid);
    }
    const coreGem = new THREE.Mesh(new THREE.OctahedronGeometry(0.22, 0), accentMat);
    coreGem.position.set(0, 0.22, -0.22);
    group.add(coreGem);
    spinParts.push(coreGem);
  } else if (config.style === 'galaxy' || config.style === 'void' || config.style === 'celestial') {
    // Grand sweeping starlight wings + floating energy ring
    for (const dir of [-1, 1]) {
      const bladeA = new THREE.Mesh(new THREE.BoxGeometry(1.35, 0.28, 0.07), accentMat);
      bladeA.position.set(dir * 0.96, 0.42, -0.15);
      bladeA.rotation.z = dir * 0.4;
      group.add(bladeA);

      const bladeB = new THREE.Mesh(new THREE.BoxGeometry(1.05, 0.22, 0.07), bodyMat);
      bladeB.position.set(dir * 0.78, 0.08, -0.18);
      bladeB.rotation.z = dir * 0.14;
      group.add(bladeB);

      flames.push(
        makeNozzleAndFlame(group, dir * 0.92, -0.05, -0.16, 0.68, darkMetalMat, flameMat, coreMat)
      );
    }
    const halo = new THREE.Mesh(
      new THREE.TorusGeometry(0.55, 0.055, 10, 28),
      new THREE.MeshStandardMaterial({
        color: config.accentColor,
        emissive: config.glowColor,
        emissiveIntensity: 0.9,
        metalness: 0.8,
        roughness: 0.15,
      })
    );
    halo.position.set(0, 0.22, -0.26);
    group.add(halo);
    spinParts.push(halo);
  } else if (config.style === 'reactor') {
    // Rotating infinite fusion ring + twin side thrusters
    const ringOuter = new THREE.Mesh(
      new THREE.TorusGeometry(0.68, 0.075, 12, 32),
      accentMat
    );
    ringOuter.position.set(0, 0.18, -0.22);
    group.add(ringOuter);
    spinParts.push(ringOuter);

    const core = new THREE.Mesh(
      new THREE.IcosahedronGeometry(0.24, 1),
      new THREE.MeshStandardMaterial({
        color: '#ffffff',
        emissive: config.glowColor,
        emissiveIntensity: 1.4,
        roughness: 0.1,
      })
    );
    core.position.set(0, 0.18, -0.22);
    group.add(core);
    spinParts.push(core);
  }

  return { group, flames, spinParts };
}

export function buildPilotModel(
  jetpackConfig: JetpackConfig,
  suitConfig: SuitCosmeticConfig
): PilotRig {
  const root = new THREE.Group();
  const body = new THREE.Group();
  root.add(body);

  const fabricMap = getSuitFabricTexture();
  const jacketMat = new THREE.MeshStandardMaterial({
    color: suitConfig.jacketColor,
    map: fabricMap,
    roughness: 0.62,
    metalness: 0.12,
  });
  const trimMat = new THREE.MeshStandardMaterial({
    color: suitConfig.trimColor,
    roughness: 0.32,
    metalness: 0.42,
  });
  const pantsMat = new THREE.MeshStandardMaterial({
    color: '#1e293b',
    map: fabricMap,
    roughness: 0.76,
    metalness: 0.06,
  });
  const helmetMat = new THREE.MeshStandardMaterial({
    color: suitConfig.helmetColor,
    roughness: 0.22,
    metalness: 0.3,
  });
  const visorMat = new THREE.MeshPhysicalMaterial({
    color: suitConfig.visorColor,
    metalness: 0.85,
    roughness: 0.08,
    clearcoat: 1.0,
    emissive: suitConfig.visorColor,
    emissiveIntensity: 0.2,
  });
  const bootMat = new THREE.MeshStandardMaterial({
    color: '#0f172a',
    roughness: 0.45,
    metalness: 0.3,
  });

  // Torso (pivot near center of mass)
  const torso = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.76, 0.4), jacketMat);
  torso.position.set(0, 1.28, 0);
  torso.castShadow = true;
  body.add(torso);

  // Chest stripe & belt
  const stripe = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.72, 0.42), trimMat);
  stripe.position.set(0, 1.28, 0);
  body.add(stripe);

  const belt = new THREE.Mesh(new THREE.BoxGeometry(0.72, 0.12, 0.44), bootMat);
  belt.position.set(0, 0.94, 0);
  body.add(belt);

  const buckle = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.12, 0.46), trimMat);
  buckle.position.set(0, 0.94, 0);
  body.add(buckle);

  // Helmet / Head
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.32, 18, 16), helmetMat);
  head.position.set(0, 1.98, 0);
  head.castShadow = true;
  body.add(head);

  const visor = new THREE.Mesh(
    new THREE.SphereGeometry(0.29, 16, 12, -Math.PI * 0.38, Math.PI * 0.76, Math.PI * 0.28, Math.PI * 0.36),
    visorMat
  );
  visor.position.set(0, 1.99, 0.08);
  body.add(visor);

  // Arms
  const makeArm = (dir: number): THREE.Group => {
    const g = new THREE.Group();
    g.position.set(dir * 0.46, 1.56, 0);
    const shoulder = new THREE.Mesh(new THREE.SphereGeometry(0.14, 10, 10), trimMat);
    g.add(shoulder);
    const sleeve = new THREE.Mesh(new THREE.CapsuleGeometry(0.115, 0.36, 6, 10), jacketMat);
    sleeve.position.set(dir * 0.04, -0.26, 0);
    sleeve.castShadow = true;
    g.add(sleeve);
    const glove = new THREE.Mesh(new THREE.SphereGeometry(0.115, 10, 10), bootMat);
    glove.position.set(dir * 0.06, -0.5, 0);
    g.add(glove);
    return g;
  };
  const leftArm = makeArm(-1);
  const rightArm = makeArm(1);
  body.add(leftArm, rightArm);

  // Legs
  const makeLeg = (dir: number): THREE.Group => {
    const g = new THREE.Group();
    g.position.set(dir * 0.19, 0.88, 0);
    const leg = new THREE.Mesh(new THREE.CapsuleGeometry(0.13, 0.38, 6, 10), pantsMat);
    leg.position.set(0, -0.28, 0);
    leg.castShadow = true;
    g.add(leg);
    const boot = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.22, 0.34), bootMat);
    boot.position.set(0, -0.62, 0.05);
    boot.castShadow = true;
    g.add(boot);
    return g;
  };
  const leftLeg = makeLeg(-1);
  const rightLeg = makeLeg(1);
  body.add(leftLeg, rightLeg);

  // Jetpack mount (on pilot's back, facing -Z so chase cam behind sees jetpack!)
  const jetpackMount = new THREE.Group();
  jetpackMount.position.set(0, 1.32, -0.32);
  body.add(jetpackMount);

  const jetpack = buildJetpackModel(jetpackConfig);
  jetpackMount.add(jetpack.group);

  // Rebirth 3 Celestial Halo
  const haloRing = new THREE.Mesh(
    new THREE.TorusGeometry(0.32, 0.04, 8, 24),
    new THREE.MeshBasicMaterial({ color: '#facc15' })
  );
  haloRing.rotation.x = Math.PI / 2;
  haloRing.position.set(0, 2.42, 0);
  haloRing.visible = suitConfig.id === 'celestial_halo';
  body.add(haloRing);

  // Shield power-up dome
  const shieldDome = new THREE.Mesh(
    new THREE.IcosahedronGeometry(1.55, 2),
    new THREE.MeshBasicMaterial({
      color: '#38bdf8',
      transparent: true,
      opacity: 0.22,
      wireframe: false,
      depthWrite: false,
    })
  );
  shieldDome.position.set(0, 1.25, 0);
  shieldDome.visible = false;
  root.add(shieldDome);

  // Shield wireframe accent
  const shieldWire = new THREE.Mesh(
    new THREE.IcosahedronGeometry(1.57, 1),
    new THREE.MeshBasicMaterial({
      color: '#bae6fd',
      transparent: true,
      opacity: 0.48,
      wireframe: true,
      depthWrite: false,
    })
  );
  shieldDome.add(shieldWire);

  // Magnet aura ring
  const magnetRing = new THREE.Mesh(
    new THREE.TorusGeometry(1.85, 0.05, 8, 32),
    new THREE.MeshBasicMaterial({
      color: '#fb7185',
      transparent: true,
      opacity: 0.72,
    })
  );
  magnetRing.rotation.x = Math.PI / 2;
  magnetRing.position.set(0, 1.2, 0);
  magnetRing.visible = false;
  root.add(magnetRing);

  return {
    root,
    body,
    leftArm,
    rightArm,
    leftLeg,
    rightLeg,
    jetpackMount,
    shieldDome,
    magnetRing,
    haloRing,
    jetpack,
    suitMaterials: {
      jacket: jacketMat,
      trim: trimMat,
      helmet: helmetMat,
      visor: visorMat,
    },
  };
}

export function updatePilotAppearance(
  rig: PilotRig,
  jetpackConfig: JetpackConfig,
  suitConfig: SuitCosmeticConfig
): void {
  // Replace jetpack group cleanly
  rig.jetpackMount.clear();
  rig.jetpack = buildJetpackModel(jetpackConfig);
  rig.jetpackMount.add(rig.jetpack.group);

  // Update halo visibility
  rig.haloRing.visible = suitConfig.id === 'celestial_halo';

  // Update all shared suit materials (torso, sleeves, shoulders, stripe, buckle, helmet, visor)
  rig.suitMaterials.jacket.color.set(suitConfig.jacketColor);
  rig.suitMaterials.trim.color.set(suitConfig.trimColor);
  rig.suitMaterials.helmet.color.set(suitConfig.helmetColor);
  rig.suitMaterials.visor.color.set(suitConfig.visorColor);
  rig.suitMaterials.visor.emissive.set(suitConfig.visorColor);
}

export function buildCollectibleMesh(type: PowerUpType): THREE.Group {
  const g = new THREE.Group();

  if (type === 'coin') {
    const disc = new THREE.Mesh(
      new THREE.CylinderGeometry(0.55, 0.55, 0.14, 18),
      new THREE.MeshStandardMaterial({
        color: '#facc15',
        emissive: '#f59e0b',
        emissiveIntensity: 0.35,
        metalness: 0.85,
        roughness: 0.2,
      })
    );
    disc.rotation.x = Math.PI / 2;
    g.add(disc);
    const rim = new THREE.Mesh(
      new THREE.TorusGeometry(0.42, 0.055, 8, 18),
      new THREE.MeshStandardMaterial({
        color: '#fef08a',
        metalness: 0.9,
        roughness: 0.15,
      })
    );
    rim.position.z = 0.06;
    g.add(rim);
    return g;
  }

  if (type === 'fuel') {
    const body = new THREE.Mesh(
      new THREE.BoxGeometry(0.9, 1.05, 0.52),
      new THREE.MeshStandardMaterial({
        color: '#ef4444',
        emissive: '#dc2626',
        emissiveIntensity: 0.3,
        metalness: 0.35,
        roughness: 0.32,
      })
    );
    g.add(body);
    const stripe = new THREE.Mesh(
      new THREE.BoxGeometry(0.94, 0.24, 0.56),
      new THREE.MeshStandardMaterial({
        color: '#fef08a',
        emissive: '#facc15',
        emissiveIntensity: 0.2,
        roughness: 0.4,
      })
    );
    stripe.position.y = -0.05;
    g.add(stripe);
    const cap = new THREE.Mesh(
      new THREE.CylinderGeometry(0.14, 0.14, 0.26, 10),
      new THREE.MeshStandardMaterial({ color: '#e2e8f0', metalness: 0.8, roughness: 0.2 })
    );
    cap.position.set(0.24, 0.64, 0);
    g.add(cap);
    const handle = new THREE.Mesh(
      new THREE.BoxGeometry(0.42, 0.12, 0.18),
      new THREE.MeshStandardMaterial({ color: '#e2e8f0', metalness: 0.7, roughness: 0.25 })
    );
    handle.position.set(-0.18, 0.58, 0);
    g.add(handle);
    return g;
  }

  if (type === 'money_bag') {
    const bag = new THREE.Mesh(
      new THREE.SphereGeometry(0.68, 14, 12),
      new THREE.MeshStandardMaterial({
        color: '#10b981',
        emissive: '#059669',
        emissiveIntensity: 0.32,
        roughness: 0.55,
        metalness: 0.1,
      })
    );
    bag.scale.set(1, 0.92, 0.82);
    g.add(bag);
    const knot = new THREE.Mesh(
      new THREE.ConeGeometry(0.32, 0.46, 10),
      new THREE.MeshStandardMaterial({ color: '#34d399', roughness: 0.55 })
    );
    knot.position.y = 0.66;
    knot.rotation.x = Math.PI;
    g.add(knot);
    const tie = new THREE.Mesh(
      new THREE.TorusGeometry(0.22, 0.06, 8, 16),
      new THREE.MeshStandardMaterial({ color: '#facc15', metalness: 0.8, roughness: 0.2 })
    );
    tie.rotation.x = Math.PI / 2;
    tie.position.y = 0.52;
    g.add(tie);
    const coinSeal = new THREE.Mesh(
      new THREE.CylinderGeometry(0.24, 0.24, 0.1, 14),
      new THREE.MeshStandardMaterial({
        color: '#fde047',
        emissive: '#f59e0b',
        emissiveIntensity: 0.5,
        metalness: 0.85,
        roughness: 0.15,
      })
    );
    coinSeal.rotation.x = Math.PI / 2;
    coinSeal.position.z = 0.52;
    g.add(coinSeal);
    return g;
  }

  if (type === 'speed') {
    const orb = new THREE.Mesh(
      new THREE.OctahedronGeometry(0.56, 1),
      new THREE.MeshStandardMaterial({
        color: '#06b6d4',
        emissive: '#22d3ee',
        emissiveIntensity: 0.9,
        metalness: 0.3,
        roughness: 0.1,
      })
    );
    g.add(orb);
    const ringA = new THREE.Mesh(
      new THREE.TorusGeometry(0.82, 0.065, 8, 24),
      new THREE.MeshBasicMaterial({ color: '#e0f2fe' })
    );
    g.add(ringA);
    const ringB = new THREE.Mesh(
      new THREE.TorusGeometry(0.82, 0.055, 8, 24),
      new THREE.MeshBasicMaterial({ color: '#38bdf8' })
    );
    ringB.rotation.x = Math.PI / 2;
    g.add(ringB);
    return g;
  }

  if (type === 'shield') {
    const core = new THREE.Mesh(
      new THREE.IcosahedronGeometry(0.58, 0),
      new THREE.MeshStandardMaterial({
        color: '#3b82f6',
        emissive: '#60a5fa',
        emissiveIntensity: 0.7,
        metalness: 0.4,
        roughness: 0.18,
      })
    );
    g.add(core);
    const halo = new THREE.Mesh(
      new THREE.TorusGeometry(0.84, 0.08, 10, 6),
      new THREE.MeshBasicMaterial({ color: '#bae6fd' })
    );
    g.add(halo);
    return g;
  }

  // Magnet (U horseshoe)
  const arch = new THREE.Mesh(
    new THREE.TorusGeometry(0.5, 0.18, 10, 18, Math.PI),
    new THREE.MeshStandardMaterial({
      color: '#ef4444',
      emissive: '#f43f5e',
      emissiveIntensity: 0.45,
      metalness: 0.55,
      roughness: 0.25,
    })
  );
  arch.position.y = 0.05;
  g.add(arch);
  const tipMat = new THREE.MeshStandardMaterial({
    color: '#e2e8f0',
    metalness: 0.9,
    roughness: 0.18,
  });
  for (const dir of [-1, 1]) {
    const tip = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.34, 0.34), tipMat);
    tip.position.set(dir * 0.5, -0.14, 0);
    g.add(tip);
  }
  return g;
}

export function buildObstacleMesh(isSpace: boolean): THREE.Group {
  const g = new THREE.Group();
  if (isSpace) {
    const rock = new THREE.Mesh(
      new THREE.DodecahedronGeometry(1.15, 0),
      new THREE.MeshStandardMaterial({
        color: '#475569',
        roughness: 0.88,
        metalness: 0.18,
      })
    );
    g.add(rock);
    const band = new THREE.Mesh(
      new THREE.TorusGeometry(1.42, 0.07, 6, 18),
      new THREE.MeshBasicMaterial({ color: '#fb7185', transparent: true, opacity: 0.72 })
    );
    band.rotation.x = Math.PI / 3;
    g.add(band);
  } else {
    // Stylized storm hazard drone
    const core = new THREE.Mesh(
      new THREE.SphereGeometry(0.88, 12, 10),
      new THREE.MeshStandardMaterial({
        color: '#1e293b',
        metalness: 0.75,
        roughness: 0.28,
      })
    );
    g.add(core);
    const eye = new THREE.Mesh(
      new THREE.SphereGeometry(0.38, 10, 10),
      new THREE.MeshBasicMaterial({ color: '#ef4444' })
    );
    eye.position.set(0, 0, 0.7);
    g.add(eye);
    const ring = new THREE.Mesh(
      new THREE.TorusGeometry(1.28, 0.12, 8, 22),
      new THREE.MeshStandardMaterial({
        color: '#f59e0b',
        emissive: '#ef4444',
        emissiveIntensity: 0.55,
        metalness: 0.5,
        roughness: 0.3,
      })
    );
    ring.rotation.x = Math.PI / 2;
    g.add(ring);
  }
  return g;
}

export function buildCloudCluster(): THREE.Group {
  const g = new THREE.Group();
  const mat = new THREE.MeshStandardMaterial({
    color: '#ffffff',
    roughness: 0.92,
    metalness: 0,
  });
  const puffs = [
    { x: 0, y: 0, z: 0, r: 2.2 },
    { x: -1.9, y: -0.35, z: 0.2, r: 1.55 },
    { x: 2.0, y: -0.28, z: -0.1, r: 1.65 },
    { x: 0.85, y: 0.95, z: 0.1, r: 1.35 },
    { x: -0.8, y: 0.7, z: -0.2, r: 1.25 },
  ];
  for (const p of puffs) {
    const m = new THREE.Mesh(new THREE.SphereGeometry(p.r, 10, 8), mat);
    m.position.set(p.x, p.y, p.z);
    m.scale.y = 0.76;
    g.add(m);
  }
  return g;
}

export function buildFloatingIsland(zoneStyle: SkyZoneId = 'blue_sky'): THREE.Group {
  const g = new THREE.Group();
  const isKingdom = zoneStyle === 'cloud_kingdom';
  const rockColor = isKingdom ? '#94a3b8' : zoneStyle === 'galaxy' ? '#3b0764' : '#78716c';
  const topColor = isKingdom ? '#fef3c7' : zoneStyle === 'sunset_zone' ? '#c2410c' : zoneStyle === 'galaxy' ? '#0f766e' : '#22c55e';

  const base = new THREE.Mesh(
    new THREE.ConeGeometry(4.2, 6.2, 11),
    new THREE.MeshStandardMaterial({
      color: rockColor,
      map: getRockTexture(),
      roughness: 0.94,
      metalness: 0.05,
      flatShading: true,
    })
  );
  base.rotation.x = Math.PI;
  base.position.y = -3.1;
  g.add(base);

  const cap = new THREE.Mesh(
    new THREE.CylinderGeometry(4.35, 4.15, 0.95, 11),
    new THREE.MeshStandardMaterial({
      color: topColor,
      map: getGrassTexture(),
      roughness: 0.84,
      metalness: 0.04,
      flatShading: true,
    })
  );
  cap.position.y = 0.3;
  g.add(cap);

  if (isKingdom) {
    // Small sanctuary pillars
    const pillarMat = new THREE.MeshStandardMaterial({ color: '#f8fafc', roughness: 0.5 });
    for (let i = 0; i < 3; i++) {
      const angle = (i / 3) * Math.PI * 2;
      const pillar = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.34, 2.4, 8), pillarMat);
      pillar.position.set(Math.cos(angle) * 2.1, 1.9, Math.sin(angle) * 2.1);
      g.add(pillar);
    }
  } else {
    // Stylized pine trees
    const trunkMat = new THREE.MeshStandardMaterial({ color: '#713f12', roughness: 0.9 });
    const leafMat = new THREE.MeshStandardMaterial({
      color: zoneStyle === 'sunset_zone' ? '#9a3412' : '#15803d',
      roughness: 0.85,
      flatShading: true,
    });
    const trees = [
      { x: -1.6, z: -0.9, s: 1.0 },
      { x: 1.4, z: -1.2, s: 1.25 },
      { x: 0.3, z: 1.5, s: 0.85 },
    ];
    for (const t of trees) {
      const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.18 * t.s, 0.24 * t.s, 1.2 * t.s, 6), trunkMat);
      trunk.position.set(t.x, 0.78 + 0.4 * t.s, t.z);
      g.add(trunk);
      const cone = new THREE.Mesh(new THREE.ConeGeometry(1.0 * t.s, 2.4 * t.s, 7), leafMat);
      cone.position.set(t.x, 1.35 + 1.1 * t.s, t.z);
      g.add(cone);
    }
  }
  return g;
}

export function buildBird(): { group: THREE.Group; leftWing: THREE.Mesh; rightWing: THREE.Mesh } {
  const group = new THREE.Group();
  const mat = new THREE.MeshStandardMaterial({ color: '#f8fafc', roughness: 0.75 });
  const wingGeo = new THREE.BoxGeometry(0.9, 0.06, 0.34);
  wingGeo.translate(0.45, 0, 0);

  const rightWing = new THREE.Mesh(wingGeo, mat);
  const leftWing = new THREE.Mesh(wingGeo, mat);
  leftWing.rotation.y = Math.PI;
  group.add(leftWing, rightWing);
  return { group, leftWing, rightWing };
}

export function buildLaunchpadPlatform(maxAnisotropy: number): THREE.Group {
  const g = new THREE.Group();

  // Giant rocky cliff island underneath launchpad
  const island = new THREE.Mesh(
    new THREE.ConeGeometry(14, 18, 14),
    new THREE.MeshStandardMaterial({
      color: '#64748b',
      map: getRockTexture(),
      roughness: 0.94,
      flatShading: true,
    })
  );
  island.rotation.x = Math.PI;
  island.position.y = -9.6;
  g.add(island);

  const grass = new THREE.Mesh(
    new THREE.CylinderGeometry(14.4, 13.8, 1.4, 14),
    new THREE.MeshStandardMaterial({
      color: '#22c55e',
      map: getGrassTexture(),
      roughness: 0.88,
      flatShading: true,
    })
  );
  grass.position.y = -0.7;
  g.add(grass);

  // Soft contact shadow directly under the pilot standing area
  const shadowTex = createGlowTexture('rgba(2,6,23,0.48)', 'rgba(2,6,23,0.18)');
  const contactShadow = new THREE.Mesh(
    new THREE.PlaneGeometry(3.2, 3.2),
    new THREE.MeshBasicMaterial({
      map: shadowTex,
      transparent: true,
      depthWrite: false,
    })
  );
  contactShadow.rotation.x = -Math.PI / 2;
  contactShadow.position.y = 0.67;
  g.add(contactShadow);

  // Main deck with crisp launch decal texture
  const padTex = createLaunchpadTexture(maxAnisotropy);
  const deck = new THREE.Mesh(
    new THREE.CylinderGeometry(5.6, 6.2, 0.65, 24),
    [
      new THREE.MeshStandardMaterial({ color: '#1e293b', metalness: 0.75, roughness: 0.3 }),
      new THREE.MeshStandardMaterial({ map: padTex, roughness: 0.55, metalness: 0.2 }),
      new THREE.MeshStandardMaterial({ color: '#0f172a', roughness: 0.8 }),
    ]
  );
  deck.position.y = 0.32;
  deck.receiveShadow = true;
  g.add(deck);

  // Glowing beacon pylons around deck perimeter
  const beaconMat = new THREE.MeshBasicMaterial({ color: '#38bdf8' });
  const poleMat = new THREE.MeshStandardMaterial({ color: '#475569', metalness: 0.7, roughness: 0.3 });
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2 + 0.3;
    const x = Math.cos(a) * 5.85;
    const z = Math.sin(a) * 5.85;
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.18, 1.15, 8), poleMat);
    pole.position.set(x, 0.75, z);
    g.add(pole);
    const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.22, 10, 8), beaconMat);
    bulb.position.set(x, 1.4, z);
    g.add(bulb);
  }

  // Launch tower frame behind pad
  const towerMat = new THREE.MeshStandardMaterial({ color: '#f97316', metalness: 0.5, roughness: 0.4 });
  const towerBase = new THREE.Mesh(new THREE.BoxGeometry(2.4, 9.5, 2.0), towerMat);
  towerBase.position.set(-7.6, 4.75, -4.4);
  towerBase.castShadow = true;
  g.add(towerBase);

  const antenna = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.25, 3.8, 8), poleMat);
  antenna.position.set(-7.6, 11.4, -4.4);
  g.add(antenna);

  const topLight = new THREE.Mesh(
    new THREE.SphereGeometry(0.35, 10, 10),
    new THREE.MeshBasicMaterial({ color: '#ef4444' })
  );
  topLight.position.set(-7.6, 13.4, -4.4);
  g.add(topLight);

  // Decorative stylized trees around the meadow edge
  const trunkMat = new THREE.MeshStandardMaterial({ color: '#78350f', roughness: 0.9 });
  const leafMat = new THREE.MeshStandardMaterial({ color: '#16a34a', roughness: 0.82, flatShading: true });
  const treeCoords = [
    { x: 8.6, z: -4.2, s: 1.3 },
    { x: 10.2, z: 2.0, s: 1.0 },
    { x: -9.5, z: 3.1, s: 1.15 },
    { x: 5.5, z: -8.6, s: 1.4 },
    { x: -2.2, z: -9.8, s: 1.1 },
  ];
  for (const tc of treeCoords) {
    const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.28 * tc.s, 0.36 * tc.s, 1.8 * tc.s, 6), trunkMat);
    trunk.position.set(tc.x, 0.9 * tc.s, tc.z);
    g.add(trunk);
    const leaves = new THREE.Mesh(new THREE.ConeGeometry(1.65 * tc.s, 3.8 * tc.s, 7), leafMat);
    leaves.position.set(tc.x, 3.2 * tc.s, tc.z);
    leaves.castShadow = true;
    g.add(leaves);
  }

  return g;
}
