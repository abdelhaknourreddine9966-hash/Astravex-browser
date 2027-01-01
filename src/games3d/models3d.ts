import * as THREE from 'three';
import { OfflineGameEntry } from '../data/offlineGames';

// Helper to ground a Group cleanly at bottom-center y=0
export function addContactShadow(
  parent: THREE.Object3D,
  shadowTex: THREE.Texture,
  width: number,
  depth: number
) {
  const mat = new THREE.MeshBasicMaterial({
    map: shadowTex,
    transparent: true,
    depthWrite: false,
    opacity: 0.55,
  });
  const plane = new THREE.Mesh(new THREE.PlaneGeometry(width, depth), mat);
  plane.rotation.x = -Math.PI / 2;
  plane.position.y = 0.02;
  parent.add(plane);
}

// 1. Composite 3D Supercar (10-part aerodynamic chassis + wheels + glass + headlights + spoiler)
export function buildSupercar3D(
  primaryHex: string,
  accentHex: string,
  variant: number,
  shadowTex?: THREE.Texture
): { group: THREE.Group; wheels: THREE.Object3D[] } {
  const group = new THREE.Group();
  const wheels: THREE.Object3D[] = [];

  const bodyMat = new THREE.MeshPhysicalMaterial({
    color: new THREE.Color(primaryHex),
    metalness: 0.72,
    roughness: 0.22,
    clearcoat: 1.0,
    clearcoatRoughness: 0.1,
  });
  const carbonMat = new THREE.MeshStandardMaterial({
    color: 0x111827,
    metalness: 0.3,
    roughness: 0.72,
  });
  const glassMat = new THREE.MeshPhysicalMaterial({
    color: 0x0f172a,
    metalness: 0.15,
    roughness: 0.08,
    clearcoat: 1.0,
    transparent: true,
    opacity: 0.85,
  });
  const rimMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color(accentHex),
    metalness: 0.9,
    roughness: 0.2,
  });
  const headlightMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    emissive: 0xe0f2fe,
    emissiveIntensity: 2.2,
    roughness: 0.2,
  });
  const taillightMat = new THREE.MeshStandardMaterial({
    color: 0xff2244,
    emissive: 0xff1133,
    emissiveIntensity: 2.4,
    roughness: 0.2,
  });

  // Lower sculpted chassis via ExtrudeGeometry profile
  const hullShape = new THREE.Shape();
  hullShape.moveTo(-2.15, 0.22);
  hullShape.lineTo(2.05, 0.22);
  hullShape.lineTo(2.2, 0.48);
  hullShape.lineTo(1.2, 0.72);
  hullShape.lineTo(0.45, 1.08);
  hullShape.lineTo(-0.95, 1.06);
  hullShape.lineTo(-1.85, 0.72);
  hullShape.lineTo(-2.22, 0.56);
  hullShape.closePath();

  const extrudeGeo = new THREE.ExtrudeGeometry(hullShape, {
    depth: 1.66,
    bevelEnabled: true,
    bevelThickness: 0.08,
    bevelSize: 0.07,
    bevelSegments: 2,
  });
  extrudeGeo.center();
  const hull = new THREE.Mesh(extrudeGeo, bodyMat);
  hull.rotation.y = Math.PI / 2;
  hull.position.y = 0.62;
  hull.castShadow = true;
  hull.receiveShadow = true;
  group.add(hull);

  // Front splitter & side skirts
  const splitter = new THREE.Mesh(new THREE.BoxGeometry(1.86, 0.08, 4.42), carbonMat);
  splitter.position.set(0, 0.22, 0);
  splitter.castShadow = true;
  group.add(splitter);

  // Tinted Glass Canopy
  const cabin = new THREE.Mesh(new THREE.BoxGeometry(1.36, 0.42, 1.82), glassMat);
  cabin.position.set(0, 0.94, -0.05);
  group.add(cabin);

  // Rear GT Spoiler Wing (varies slightly by heroVariant)
  const wingWidth = variant % 2 === 0 ? 1.92 : 1.76;
  const wing = new THREE.Mesh(new THREE.BoxGeometry(wingWidth, 0.07, 0.36), carbonMat);
  wing.position.set(0, variant % 2 === 0 ? 1.18 : 1.06, 1.88);
  wing.castShadow = true;
  group.add(wing);

  for (const sx of [-0.55, 0.55]) {
    const strut = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.34, 0.2), carbonMat);
    strut.position.set(sx, 0.98, 1.88);
    group.add(strut);
  }

  // Dual Headlights & Taillights
  for (const sx of [-0.64, 0.64]) {
    const hl = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.1, 0.1), headlightMat);
    hl.position.set(sx, 0.52, -2.21);
    group.add(hl);

    const tl = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.1, 0.08), taillightMat);
    tl.position.set(sx, 0.68, 2.2);
    group.add(tl);
  }

  // Dual Exhaust Pipes
  for (const sx of [-0.36, 0.36]) {
    const ex = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.08, 0.18, 12), rimMat);
    ex.rotation.x = Math.PI / 2;
    ex.position.set(sx, 0.3, 2.24);
    group.add(ex);
  }

  // 4 Multi-part Wheels (Tire + Rim + Center Hub)
  const tireGeo = new THREE.CylinderGeometry(0.36, 0.36, 0.28, 18);
  tireGeo.rotateZ(Math.PI / 2);
  const rimGeo = new THREE.CylinderGeometry(0.22, 0.22, 0.3, 12);
  rimGeo.rotateZ(Math.PI / 2);

  const wheelPositions: [number, number, number][] = [
    [-0.94, 0.36, -1.32],
    [0.94, 0.36, -1.32],
    [-0.94, 0.36, 1.32],
    [0.94, 0.36, 1.32],
  ];
  for (const [wx, wy, wz] of wheelPositions) {
    const wGrp = new THREE.Group();
    wGrp.position.set(wx, wy, wz);
    const tire = new THREE.Mesh(tireGeo, carbonMat);
    tire.castShadow = true;
    const rim = new THREE.Mesh(rimGeo, rimMat);
    wGrp.add(tire, rim);
    group.add(wGrp);
    wheels.push(wGrp);
  }

  if (shadowTex) addContactShadow(group, shadowTex, 2.4, 4.9);
  return { group, wheels };
}

// 2. Traffic Sedan 3D (for highway racing obstacles)
export function buildTrafficSedan3D(colorHex: string, shadowTex?: THREE.Texture): THREE.Group {
  const grp = new THREE.Group();
  const bodyMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color(colorHex),
    metalness: 0.55,
    roughness: 0.3,
  });
  const darkMat = new THREE.MeshStandardMaterial({ color: 0x111827, roughness: 0.78 });
  const tailMat = new THREE.MeshStandardMaterial({
    color: 0xff2233,
    emissive: 0xff1122,
    emissiveIntensity: 1.8,
  });

  const base = new THREE.Mesh(new THREE.BoxGeometry(1.75, 0.54, 4.0), bodyMat);
  base.position.y = 0.52;
  base.castShadow = true;
  const top = new THREE.Mesh(new THREE.BoxGeometry(1.42, 0.45, 2.05), darkMat);
  top.position.set(0, 0.96, 0.1);
  grp.add(base, top);

  for (const sx of [-0.62, 0.62]) {
    const tl = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.11, 0.08), tailMat);
    tl.position.set(sx, 0.58, 2.01);
    grp.add(tl);
  }

  const wGeo = new THREE.CylinderGeometry(0.32, 0.32, 0.24, 12);
  wGeo.rotateZ(Math.PI / 2);
  for (const [wx, wz] of [
    [-0.86, -1.2],
    [0.86, -1.2],
    [-0.86, 1.2],
    [0.86, 1.2],
  ]) {
    const w = new THREE.Mesh(wGeo, darkMat);
    w.position.set(wx, 0.32, wz);
    grp.add(w);
  }
  if (shadowTex) addContactShadow(grp, shadowTex, 2.2, 4.4);
  return grp;
}

// 3. Tactical Armored Drone / Mech Target (7-part composite for Shooter3D & Defense3D)
export function buildArmoredDrone3D(
  primaryHex: string,
  accentHex: string,
  shadowTex?: THREE.Texture
): THREE.Group {
  const grp = new THREE.Group();
  const armorMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color(primaryHex),
    metalness: 0.78,
    roughness: 0.28,
  });
  const frameMat = new THREE.MeshStandardMaterial({
    color: 0x1e293b,
    metalness: 0.5,
    roughness: 0.65,
  });
  const visorMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color(accentHex),
    emissive: new THREE.Color(accentHex),
    emissiveIntensity: 2.3,
    roughness: 0.15,
  });

  // Legs/base & armored torso
  for (const sx of [-0.36, 0.36]) {
    const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.18, 0.9, 8), frameMat);
    leg.position.set(sx, 0.45, 0);
    leg.castShadow = true;
    grp.add(leg);
  }
  const torso = new THREE.Mesh(new THREE.BoxGeometry(1.15, 0.95, 0.75), armorMat);
  torso.position.y = 1.32;
  torso.castShadow = true;
  grp.add(torso);

  // Head + Glowing Visor
  const head = new THREE.Mesh(new THREE.BoxGeometry(0.58, 0.42, 0.54), frameMat);
  head.position.y = 2.0;
  const visor = new THREE.Mesh(new THREE.BoxGeometry(0.48, 0.12, 0.08), visorMat);
  visor.position.set(0, 2.02, 0.28);
  grp.add(head, visor);

  // Dual Shoulder Missile/Laser Pods
  for (const sx of [-0.76, 0.76]) {
    const pod = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.22, 0.68, 10), armorMat);
    pod.rotation.x = Math.PI / 2;
    pod.position.set(sx, 1.56, 0.12);
    pod.castShadow = true;
    grp.add(pod);
  }
  if (shadowTex) addContactShadow(grp, shadowTex, 1.8, 1.5);
  return grp;
}

// 4. First-Person Tactical Rifle Viewmodel (for Shooter3D)
export function buildWeaponViewmodel3D(accentHex: string): THREE.Group {
  const grp = new THREE.Group();
  const gunMetal = new THREE.MeshStandardMaterial({
    color: 0x1e293b,
    metalness: 0.88,
    roughness: 0.24,
  });
  const gripMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.85 });
  const opticMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color(accentHex),
    emissive: new THREE.Color(accentHex),
    emissiveIntensity: 2.0,
  });

  const receiver = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.16, 0.82), gunMetal);
  const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.03, 0.65, 10), gunMetal);
  barrel.rotation.x = Math.PI / 2;
  barrel.position.set(0, 0.03, -0.68);
  const shroud = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.11, 0.45), gripMat);
  shroud.position.set(0, 0.02, -0.45);
  const sight = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.07, 0.16), gunMetal);
  sight.position.set(0, 0.12, -0.05);
  const dot = new THREE.Mesh(new THREE.SphereGeometry(0.014, 8, 8), opticMat);
  dot.position.set(0, 0.12, -0.05);
  grp.add(receiver, barrel, shroud, sight, dot);
  return grp;
}

// 5. Football 3D Stadium Goal, Goalkeeper & Soccer Ball
export function buildFootballStadium3D(
  primaryHex: string,
  accentHex: string,
  shadowTex?: THREE.Texture
) {
  const root = new THREE.Group();

  // Goal Frame
  const postMat = new THREE.MeshStandardMaterial({
    color: 0xf8fafc,
    metalness: 0.6,
    roughness: 0.25,
  });
  const netMat = new THREE.MeshStandardMaterial({
    color: 0xe2e8f0,
    wireframe: true,
    transparent: true,
    opacity: 0.42,
  });

  const goalW = 11.2;
  const goalH = 4.2;
  const goalD = 2.6;
  const leftPost = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.12, goalH, 10), postMat);
  leftPost.position.set(-goalW / 2, goalH / 2, -16);
  leftPost.castShadow = true;
  const rightPost = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.12, goalH, 10), postMat);
  rightPost.position.set(goalW / 2, goalH / 2, -16);
  rightPost.castShadow = true;
  const crossbar = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.12, goalW + 0.24, 10), postMat);
  crossbar.rotation.z = Math.PI / 2;
  crossbar.position.set(0, goalH, -16);
  crossbar.castShadow = true;

  const netBox = new THREE.Mesh(new THREE.BoxGeometry(goalW, goalH, goalD, 14, 6, 4), netMat);
  netBox.position.set(0, goalH / 2, -16 - goalD / 2);
  root.add(leftPost, rightPost, crossbar, netBox);

  // Goalkeeper (composite articulated figure)
  const gk = new THREE.Group();
  gk.position.set(0, 0, -15.4);
  const jerseyMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color(accentHex),
    roughness: 0.65,
  });
  const shortMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.75 });
  const skinMat = new THREE.MeshStandardMaterial({ color: 0xf1c27d, roughness: 0.55 });
  const gloveMat = new THREE.MeshStandardMaterial({ color: new THREE.Color(primaryHex), roughness: 0.4 });

  for (const sx of [-0.26, 0.26]) {
    const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.1, 1.05, 8), shortMat);
    leg.position.set(sx, 0.52, 0);
    leg.castShadow = true;
    gk.add(leg);
  }
  const body = new THREE.Mesh(new THREE.BoxGeometry(0.88, 1.05, 0.45), jerseyMat);
  body.position.y = 1.55;
  body.castShadow = true;
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.26, 12, 12), skinMat);
  head.position.y = 2.34;
  gk.add(body, head);

  for (const sx of [-0.68, 0.68]) {
    const arm = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.72, 0.22), jerseyMat);
    arm.position.set(sx, 1.72, 0);
    arm.rotation.z = sx < 0 ? 0.45 : -0.45;
    const glove = new THREE.Mesh(new THREE.SphereGeometry(0.18, 10, 10), gloveMat);
    glove.position.set(sx * 1.18, 2.04, 0.1);
    gk.add(arm, glove);
  }
  if (shadowTex) addContactShadow(gk, shadowTex, 1.6, 1.2);
  root.add(gk);

  // Football (white + dark pentagon accent look)
  const ballGrp = new THREE.Group();
  const ballMat = new THREE.MeshPhysicalMaterial({
    color: 0xffffff,
    roughness: 0.35,
    clearcoat: 0.4,
  });
  const ballMesh = new THREE.Mesh(new THREE.IcosahedronGeometry(0.42, 1), ballMat);
  ballMesh.castShadow = true;
  const patchMesh = new THREE.Mesh(
    new THREE.IcosahedronGeometry(0.425, 0),
    new THREE.MeshStandardMaterial({ color: 0x0f172a, wireframe: true })
  );
  ballGrp.add(ballMesh, patchMesh);
  ballGrp.position.set(0, 0.42, 4);
  root.add(ballGrp);

  return { root, gk, ballGrp };
}

// 6. Sculpted Staunton Chess Piece (LatheGeometry + carved details)
export function buildChessPiece3D(
  typeChar: string,
  isWhite: boolean,
  primaryHex: string,
  accentHex: string
): THREE.Group {
  const grp = new THREE.Group();
  const t = typeChar.toLowerCase();
  const mat = new THREE.MeshPhysicalMaterial({
    color: isWhite ? new THREE.Color(primaryHex) : 0x1e293b,
    roughness: isWhite ? 0.28 : 0.22,
    metalness: isWhite ? 0.12 : 0.45,
    clearcoat: 0.75,
    clearcoatRoughness: 0.15,
  });
  const collarMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color(accentHex),
    metalness: 0.85,
    roughness: 0.2,
  });

  const hScale =
    t === 'k' ? 1.35 : t === 'q' ? 1.22 : t === 'b' ? 1.05 : t === 'n' ? 0.96 : t === 'r' ? 0.88 : 0.72;
  const pts = [
    new THREE.Vector2(0.0, 0.0),
    new THREE.Vector2(0.36, 0.0),
    new THREE.Vector2(0.36, 0.12),
    new THREE.Vector2(0.28, 0.22),
    new THREE.Vector2(0.16, 0.45 * hScale),
    new THREE.Vector2(0.13, 0.72 * hScale),
    new THREE.Vector2(0.22, 0.8 * hScale),
    new THREE.Vector2(0.19, 0.9 * hScale),
    new THREE.Vector2(0.0, 0.94 * hScale),
  ];
  const lathe = new THREE.Mesh(new THREE.LatheGeometry(pts, 16), mat);
  lathe.castShadow = true;
  grp.add(lathe);

  const ring = new THREE.Mesh(new THREE.TorusGeometry(0.19, 0.03, 8, 16), collarMat);
  ring.rotation.x = Math.PI / 2;
  ring.position.y = 0.76 * hScale;
  grp.add(ring);

  if (t === 'k') {
    const crown = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.24, 0.1), collarMat);
    crown.position.y = 1.05 * hScale;
    const cross = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.08, 0.08), collarMat);
    cross.position.y = 1.1 * hScale;
    grp.add(crown, cross);
  } else if (t === 'q') {
    const orb = new THREE.Mesh(new THREE.OctahedronGeometry(0.14, 0), collarMat);
    orb.position.y = 1.03 * hScale;
    grp.add(orb);
  } else if (t === 'n') {
    const snout = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.24, 0.34), mat);
    snout.position.set(0, 0.88 * hScale, isWhite ? -0.09 : 0.09);
    snout.rotation.x = isWhite ? 0.35 : -0.35;
    grp.add(snout);
  } else if (t === 'r') {
    const turret = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.22, 0.18, 8), mat);
    turret.position.y = 0.92 * hScale;
    grp.add(turret);
  }
  return grp;
}

// 7. Swept Delta Fighter Jet 3D (Flight + Skyglide)
export function buildFighterJet3D(
  primaryHex: string,
  accentHex: string,
  shadowTex?: THREE.Texture
): THREE.Group {
  const grp = new THREE.Group();
  const hullMat = new THREE.MeshPhysicalMaterial({
    color: new THREE.Color(primaryHex),
    metalness: 0.75,
    roughness: 0.25,
    clearcoat: 0.8,
  });
  const trimMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color(accentHex),
    metalness: 0.65,
    roughness: 0.3,
  });
  const glassMat = new THREE.MeshPhysicalMaterial({
    color: 0x0ea5e9,
    metalness: 0.2,
    roughness: 0.05,
    clearcoat: 1.0,
    transparent: true,
    opacity: 0.78,
  });
  const flameMat = new THREE.MeshBasicMaterial({ color: 0xf97316 });

  const fuselage = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.42, 4.2, 10), hullMat);
  fuselage.rotation.x = Math.PI / 2;
  fuselage.castShadow = true;
  const nose = new THREE.Mesh(new THREE.ConeGeometry(0.28, 1.1, 10), trimMat);
  nose.rotation.x = -Math.PI / 2;
  nose.position.z = -2.65;
  const canopy = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.36, 1.25), glassMat);
  canopy.position.set(0, 0.34, -0.75);

  const wings = new THREE.Mesh(new THREE.BoxGeometry(4.4, 0.08, 1.45), hullMat);
  wings.position.set(0, 0, 0.25);
  wings.castShadow = true;

  for (const sx of [-0.45, 0.45]) {
    const tailFin = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.85, 0.75), trimMat);
    tailFin.position.set(sx, 0.52, 1.55);
    tailFin.rotation.z = sx < 0 ? 0.28 : -0.28;
    grp.add(tailFin);

    const glow = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.08, 0.6, 8), flameMat);
    glow.rotation.x = Math.PI / 2;
    glow.position.set(sx * 0.55, 0, 2.28);
    grp.add(glow);
  }
  grp.add(fuselage, nose, canopy, wings);
  if (shadowTex) addContactShadow(grp, shadowTex, 3.6, 4.2);
  return grp;
}

// 8. Articulated 3D Cyber Runner
export function buildCyberRunner3D(
  primaryHex: string,
  accentHex: string,
  shadowTex?: THREE.Texture
): { group: THREE.Group; legL: THREE.Mesh; legR: THREE.Mesh; armL: THREE.Mesh; armR: THREE.Mesh } {
  const group = new THREE.Group();
  const suitMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color(primaryHex),
    metalness: 0.65,
    roughness: 0.3,
  });
  const darkMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.7 });
  const visorMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color(accentHex),
    emissive: new THREE.Color(accentHex),
    emissiveIntensity: 2.2,
  });

  const legL = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.82, 0.24), darkMat);
  legL.position.set(-0.2, 0.41, 0);
  legL.castShadow = true;
  const legR = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.82, 0.24), darkMat);
  legR.position.set(0.2, 0.41, 0);
  legR.castShadow = true;

  const torso = new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.88, 0.4), suitMat);
  torso.position.y = 1.24;
  torso.castShadow = true;
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.26, 12, 12), suitMat);
  head.position.y = 1.94;
  const visor = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.12, 0.2), visorMat);
  visor.position.set(0, 1.94, -0.18);

  const armL = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.7, 0.2), suitMat);
  armL.position.set(-0.48, 1.25, 0);
  const armR = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.7, 0.2), suitMat);
  armR.position.set(0.48, 1.25, 0);

  group.add(legL, legR, torso, head, visor, armL, armR);
  if (shadowTex) addContactShadow(group, shadowTex, 1.2, 1.2);
  return { group, legL, legR, armL, armR };
}

// 9. Bespoke Per-Game Surroundings via InstancedMesh (Potato-safe 1 draw call per biome!)
export function populateWorldSceneryInstanced(
  scene: THREE.Scene,
  game: OfflineGameEntry,
  corridorHalfWidth = 10
) {
  const seed = game.worldSeed || game.index * 9973;
  const rand = (n: number) => {
    const x = Math.sin(seed + n * 12.9898) * 43758.5453;
    return x - Math.floor(x);
  };

  const count = 44;
  const mat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    roughness: game.architectureStyle === 'skyscrapers' ? 0.32 : 0.75,
    metalness: game.architectureStyle === 'skyscrapers' || game.architectureStyle === 'pillars' ? 0.55 : 0.1,
  });

  let geo: THREE.BufferGeometry;
  if (game.architectureStyle === 'pines') {
    geo = new THREE.ConeGeometry(2.2, 8.5, 7);
  } else if (game.architectureStyle === 'canyons') {
    geo = new THREE.DodecahedronGeometry(3.2, 0);
  } else if (game.architectureStyle === 'asteroids') {
    geo = new THREE.IcosahedronGeometry(2.6, 0);
  } else if (game.architectureStyle === 'pillars') {
    geo = new THREE.CylinderGeometry(1.1, 1.4, 12, 8);
  } else if (game.architectureStyle === 'stadium') {
    geo = new THREE.BoxGeometry(5.5, 7.5, 4.2);
  } else {
    geo = new THREE.BoxGeometry(4.4, 16, 4.4);
  }

  const inst = new THREE.InstancedMesh(geo, mat, count);
  const dummy = new THREE.Object3D();
  const color = new THREE.Color();
  const baseC = new THREE.Color(game.skyBottom);
  const accentC = new THREE.Color(game.primaryColor);

  for (let i = 0; i < count; i++) {
    const side = i % 2 === 0 ? -1 : 1;
    const x = side * (corridorHalfWidth + 4 + rand(i * 3) * 28);
    const z = -120 + (i / count) * 165;
    const scaleY = 0.65 + rand(i * 5 + 1) * 1.45;
    const scaleXZ = 0.75 + rand(i * 7 + 2) * 0.7;

    let y = 0;
    if (game.architectureStyle === 'asteroids') {
      y = (rand(i * 11) - 0.35) * 26;
    } else if (game.architectureStyle === 'pines') {
      y = 4.2 * scaleY;
    } else if (game.architectureStyle === 'canyons') {
      y = 1.6 * scaleY;
    } else if (game.architectureStyle === 'pillars') {
      y = 6 * scaleY;
    } else if (game.architectureStyle === 'stadium') {
      y = 3.75 * scaleY;
    } else {
      y = 8 * scaleY;
    }

    dummy.position.set(x, y, z);
    dummy.rotation.set(
      game.architectureStyle === 'asteroids' ? rand(i) * 3 : 0,
      rand(i * 13) * Math.PI * 2,
      0
    );
    dummy.scale.set(scaleXZ, scaleY, scaleXZ);
    dummy.updateMatrix();
    inst.setMatrixAt(i, dummy.matrix);

    color.copy(baseC).lerp(accentC, 0.12 + rand(i * 19) * 0.25);
    inst.setColorAt(i, color);
  }

  inst.instanceMatrix.needsUpdate = true;
  if (inst.instanceColor) inst.instanceColor.needsUpdate = true;
  inst.computeBoundingSphere();
  scene.add(inst);
}

// 9. Sculpted 3D Checkers Disc (Beveled Wood/Acrylic + Crown Ring for King)
export function buildCheckerDisc3D(
  isWhite: boolean,
  isKing: boolean,
  primaryHex: string,
  accentHex: string
): THREE.Group {
  const grp = new THREE.Group();
  const baseMat = new THREE.MeshPhysicalMaterial({
    color: isWhite ? new THREE.Color(primaryHex) : new THREE.Color(accentHex),
    roughness: 0.24,
    metalness: 0.18,
    clearcoat: 0.85,
  });
  const rimMat = new THREE.MeshStandardMaterial({
    color: isWhite ? 0xfbbf24 : 0x0f172a,
    metalness: 0.75,
    roughness: 0.25,
  });

  const body = new THREE.Mesh(new THREE.CylinderGeometry(0.41, 0.43, 0.18, 20), baseMat);
  body.position.y = 0.09;
  body.castShadow = true;
  const groove = new THREE.Mesh(new THREE.TorusGeometry(0.28, 0.035, 8, 20), rimMat);
  groove.rotation.x = Math.PI / 2;
  groove.position.y = 0.18;
  grp.add(body, groove);

  if (isKing) {
    const crown = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.34, 0.14, 18), baseMat);
    crown.position.y = 0.25;
    const gem = new THREE.Mesh(new THREE.OctahedronGeometry(0.11, 0), rimMat);
    gem.position.y = 0.38;
    grp.add(crown, gem);
  }
  return grp;
}

// 10. Sculpted 3D XO Pieces (Metallic Cross 'X' and Glowing Torus 'O')
export function buildXOPiece3D(kind: 'X' | 'O', colorHex: string): THREE.Group {
  const grp = new THREE.Group();
  const mat = new THREE.MeshPhysicalMaterial({
    color: new THREE.Color(colorHex),
    emissive: new THREE.Color(colorHex),
    emissiveIntensity: 0.35,
    metalness: 0.55,
    roughness: 0.2,
    clearcoat: 0.9,
  });

  if (kind === 'X') {
    const barGeo = new THREE.BoxGeometry(1.35, 0.24, 0.26);
    const b1 = new THREE.Mesh(barGeo, mat);
    b1.rotation.y = Math.PI / 4;
    b1.position.y = 0.16;
    const b2 = new THREE.Mesh(barGeo, mat);
    b2.rotation.y = -Math.PI / 4;
    b2.position.y = 0.16;
    grp.add(b1, b2);
  } else {
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.52, 0.14, 12, 24), mat);
    ring.rotation.x = Math.PI / 2;
    ring.position.y = 0.16;
    grp.add(ring);
  }
  return grp;
}

// 11. Sculpted Lathe Bowling Pin & Glossy Bowling Ball 3D
export function buildBowlingPin3D(accentHex: string, shadowTex?: THREE.Texture): THREE.Group {
  const grp = new THREE.Group();
  const pinMat = new THREE.MeshPhysicalMaterial({
    color: 0xf8fafc,
    roughness: 0.18,
    clearcoat: 1.0,
    clearcoatRoughness: 0.1,
  });
  const stripeMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color(accentHex),
    roughness: 0.3,
  });

  const pts = [
    new THREE.Vector2(0.0, 0.0),
    new THREE.Vector2(0.16, 0.0),
    new THREE.Vector2(0.24, 0.32),
    new THREE.Vector2(0.22, 0.56),
    new THREE.Vector2(0.11, 0.85),
    new THREE.Vector2(0.1, 1.05),
    new THREE.Vector2(0.14, 1.2),
    new THREE.Vector2(0.1, 1.32),
    new THREE.Vector2(0.0, 1.36),
  ];
  const lathe = new THREE.Mesh(new THREE.LatheGeometry(pts, 14), pinMat);
  lathe.castShadow = true;
  const collar = new THREE.Mesh(new THREE.CylinderGeometry(0.125, 0.115, 0.1, 14), stripeMat);
  collar.position.y = 0.94;
  grp.add(lathe, collar);
  if (shadowTex) addContactShadow(grp, shadowTex, 0.65, 0.65);
  return grp;
}

export function buildBowlingBall3D(primaryHex: string, shadowTex?: THREE.Texture): THREE.Group {
  const grp = new THREE.Group();
  const ballMat = new THREE.MeshPhysicalMaterial({
    color: new THREE.Color(primaryHex),
    metalness: 0.45,
    roughness: 0.12,
    clearcoat: 1.0,
    clearcoatRoughness: 0.06,
  });
  const holeMat = new THREE.MeshStandardMaterial({ color: 0x020617, roughness: 0.9 });
  const sphere = new THREE.Mesh(new THREE.SphereGeometry(0.42, 18, 16), ballMat);
  sphere.position.y = 0.42;
  sphere.castShadow = true;
  grp.add(sphere);

  for (const [hx, hy] of [
    [-0.08, 0.72],
    [0.08, 0.72],
    [0.0, 0.58],
  ]) {
    const hole = new THREE.Mesh(new THREE.CylinderGeometry(0.036, 0.036, 0.08, 8), holeMat);
    hole.position.set(hx, hy, 0.24);
    hole.rotation.x = 0.9;
    grp.add(hole);
  }
  if (shadowTex) addContactShadow(grp, shadowTex, 1.0, 1.0);
  return grp;
}

