function createSeededRng(seed) {
  let s = (Math.abs(Math.floor(seed)) || 1) % 2147483647;
  if (s <= 0) s += 2147483646;
  return () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
}

function shuffleWithRng(arr, rng) {
  const copy = [...arr];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

export const BIOMES = [
  {
    id: 0,
    name: 'Catacumbas da Entrada',
    subtitle: 'Masmorras antigas misturadas — pegue a Chave Rúnica',
    bgColor: 0x0b0c14,
    fogColor: 0x0e101c,
    fogDensity: 0.016,
    hemiSky: 0x627ab5,
    hemiGround: 0x291c15,
    theme: 'blue',
    primaryFloor: 'stone',
    secondaryFloor: 'moss',
    crystalColor: 0x57e0ff,
    abyssColor: 0x060812,
    roomCount: 3,
    difficulty: 1,
    hasBoss: false,
    keysRequired: 1,
  },
  {
    id: 1,
    name: 'Ponte dos Abismos',
    subtitle: 'Abismos violetas e lâminas oscilantes — encontre a Chave',
    bgColor: 0x0b0816,
    fogColor: 0x140e26,
    fogDensity: 0.017,
    hemiSky: 0x8668cf,
    hemiGround: 0x241424,
    theme: 'violet',
    primaryFloor: 'stone',
    secondaryFloor: 'moss',
    crystalColor: 0xd06bff,
    abyssColor: 0x0b0616,
    roomCount: 4,
    difficulty: 2,
    hasBoss: false,
    keysRequired: 1,
  },
  {
    id: 2,
    name: 'Biblioteca Arcana Submersa',
    subtitle: 'Salões esmeralda com cultistas e correntes rúnicas',
    bgColor: 0x071214,
    fogColor: 0x0b1d1e,
    fogDensity: 0.016,
    hemiSky: 0x4db8a2,
    hemiGround: 0x122624,
    theme: 'emerald',
    primaryFloor: 'moss',
    secondaryFloor: 'stone',
    crystalColor: 0x52ffbe,
    abyssColor: 0x041212,
    roomCount: 4,
    difficulty: 3,
    hasBoss: false,
    keysRequired: 1,
  },
  {
    id: 3,
    name: 'Bastilha dos Ventos Partidos',
    subtitle: 'Pontes aéreas misturadas e espirais de vento sobre o abismo',
    bgColor: 0x09101a,
    fogColor: 0x0f1a29,
    fogDensity: 0.015,
    hemiSky: 0x6ea0de,
    hemiGround: 0x162230,
    theme: 'blue',
    primaryFloor: 'stone',
    secondaryFloor: 'moss',
    crystalColor: 0x6ceeff,
    abyssColor: 0x050b14,
    roomCount: 4,
    difficulty: 3,
    hasBoss: false,
    keysRequired: 1,
  },
  {
    id: 4,
    name: 'Forjas de Ferro Negro',
    subtitle: 'Calor vulcânico, barris explosivos e cavaleiros blindados',
    bgColor: 0x140b09,
    fogColor: 0x1d0f0b,
    fogDensity: 0.016,
    hemiSky: 0xd97848,
    hemiGround: 0x29110a,
    theme: 'ember',
    primaryFloor: 'stone',
    secondaryFloor: 'stone',
    crystalColor: 0xff8c2e,
    abyssColor: 0x1c0805,
    useMagma: true,
    roomCount: 4,
    difficulty: 4,
    hasBoss: false,
    keysRequired: 1,
  },
  {
    id: 5,
    name: 'Claustro da Névoa Sombria',
    subtitle: 'Naves destruídas, pêndulos e santuários de cultistas',
    bgColor: 0x0e0917,
    fogColor: 0x170e26,
    fogDensity: 0.015,
    hemiSky: 0x9774d9,
    hemiGround: 0x20132e,
    theme: 'violet',
    primaryFloor: 'stone',
    secondaryFloor: 'moss',
    crystalColor: 0xd980ff,
    abyssColor: 0x080512,
    roomCount: 5,
    difficulty: 5,
    hasBoss: false,
    keysRequired: 1,
  },
  {
    id: 6,
    name: 'Jardins da Cripta Antiga',
    subtitle: 'Claustros em ruínas — explore os ramos 3D até o Portal',
    bgColor: 0x08130e,
    fogColor: 0x0e1f16,
    fogDensity: 0.015,
    hemiSky: 0x6ec48e,
    hemiGround: 0x1b2618,
    theme: 'emerald',
    primaryFloor: 'moss',
    secondaryFloor: 'moss',
    crystalColor: 0x7eff88,
    abyssColor: 0x06100b,
    roomCount: 5,
    difficulty: 5,
    hasBoss: false,
    keysRequired: 1,
  },
  {
    id: 7,
    name: 'O Trono do Guardião',
    subtitle: 'Atravesse o salão em brasa e derrote o Guardião de Ferro',
    bgColor: 0x13080b,
    fogColor: 0x1a0b0e,
    fogDensity: 0.015,
    hemiSky: 0xc96b4d,
    hemiGround: 0x260c08,
    theme: 'ember',
    primaryFloor: 'stone',
    secondaryFloor: 'stone',
    crystalColor: 0xff5a28,
    abyssColor: 0x1d0704,
    useMagma: true,
    roomCount: 3,
    difficulty: 6,
    hasBoss: true,
    keysRequired: 0,
  },
];

// 12 distinct 3D Room Modules that stitch cleanly along +X while winding through Z and Y
const ROOM_TEMPLATES = [
  {
    id: 'secret_balcony',
    minDiff: 1,
    build(ctx) {
      const { biome, zSign, uid } = ctx;
      const sx = 1.8;
      const p1 = { x: sx + 5.5, y: -1.0, z: 0, w: 11.0, h: 2.0, d: 9.0, type: biome.primaryFloor };
      const bz = zSign * 6.8;
      const balc = { x: sx + 5.5, y: 4.3, z: bz, w: 5.5, h: 0.5, d: 4.6, type: 'wood', oneWay: true };
      return {
        platforms: [p1, balc],
        updrafts: [{ x: sx + 5.5, y: 0.0, z: zSign * 3.1, boost: 19.0 }],
        chests: [{ x: sx + 5.5, y: 4.55, z: bz }],
        crates: [
          { x: sx + 2.5, y: 0.0, z: -zSign * 2.2, drop: 'coin' },
          { x: sx + 8.5, y: 0.0, z: zSign * 2.0, drop: 'gem' },
        ],
        collectibles: [
          { x: sx + 5.5, y: 1.4, z: 0, type: 'coin' },
        ],
        enemies: [
          { type: 'skeleton', x: sx + 6.5, y: 0.0, z: -zSign * 0.5, patrolRadius: 3.0 },
        ],
        props: [
          { type: 'pillar', x: sx + 1.5, y: 0.0, z: -zSign * 3.5, h: 3.2 },
          { type: 'crystal', x: sx + 9.5, y: 0.0, z: -zSign * 3.5, color: biome.crystalColor },
        ],
        torches: [{ x: sx + 5.5, y: 0.0, z: -zSign * 3.8 }],
        keySpot: { x: sx + 5.5, y: 5.8, z: bz },
        exit: { dx: sx + 11.0, dy: 0.0, dz: 0 },
      };
    },
  },
  {
    id: 'chasm_ferry',
    minDiff: 1,
    build(ctx) {
      const { biome, zSign, diff } = ctx;
      const sx = 1.8;
      const entry = { x: sx + 2.4, y: -1.0, z: 0, w: 4.8, h: 2.0, d: 6.0, type: biome.primaryFloor };
      const ferry = { x: sx + 9.4, y: -0.2, z: 0, w: 4.6, h: 0.65, d: 4.6, type: 'moving', axis: 'x', range: 3.4, speed: 1.35 + diff * 0.08 };
      const exitP = { x: sx + 16.6, y: -0.6, z: 0, w: 5.2, h: 2.0, d: 6.5, type: biome.secondaryFloor };
      return {
        platforms: [entry, ferry, exitP],
        collectibles: [
          { x: sx + 9.4, y: 1.2, z: 0, type: 'coin' },
          { x: sx + 16.6, y: 1.6, z: 0, type: 'gem' },
        ],
        enemies: [
          { type: 'bat', x: sx + 9.4, y: 3.8, z: zSign * 1.2, patrolRadius: 3.5 },
        ],
        props: [
          { type: 'obelisk', x: sx + 17.5, y: 0.4, z: -zSign * 2.2 },
        ],
        torches: [{ x: sx + 1.2, y: 0.0, z: zSign * 2.2 }],
        keySpot: { x: sx + 16.6, y: 2.0, z: zSign * 1.4 },
        exit: { dx: sx + 19.2, dy: 0.4, dz: 0 },
      };
    },
  },
  {
    id: 'zig_crumble',
    minDiff: 1,
    build(ctx) {
      const { biome, zSign } = ctx;
      const sx = 1.6;
      const c1 = { x: sx + 2.0, y: 0.1, z: zSign * 1.6, w: 4.3, h: 0.7, d: 4.3, type: 'crumble' };
      const c2 = { x: sx + 6.4, y: 0.55, z: zSign * 4.2, w: 4.3, h: 0.7, d: 4.3, type: 'crumble' };
      const c3 = { x: sx + 10.8, y: 1.0, z: zSign * 6.6, w: 4.3, h: 0.7, d: 4.3, type: 'crumble' };
      const landZ = zSign * 6.6;
      const land = { x: sx + 16.2, y: 0.4, z: landZ, w: 7.0, h: 2.0, d: 7.0, type: biome.secondaryFloor };
      return {
        platforms: [c1, c2, c3, land],
        crates: [{ x: sx + 15.0, y: 1.4, z: landZ + 1.8, drop: 'heal' }],
        collectibles: [
          { x: sx + 2.0, y: 1.5, z: zSign * 1.6, type: 'coin' },
          { x: sx + 6.4, y: 2.0, z: zSign * 4.2, type: 'gem' },
          { x: sx + 10.8, y: 2.4, z: zSign * 6.6, type: 'coin' },
        ],
        enemies: [
          { type: 'bat', x: sx + 6.4, y: 4.2, z: zSign * 4.2, patrolRadius: 3.2 },
          { type: 'skeleton', x: sx + 17.0, y: 1.4, z: landZ, patrolRadius: 2.4 },
        ],
        props: [
          { type: 'crystal', x: sx + 18.2, y: 1.4, z: landZ - 2.3, color: biome.crystalColor },
        ],
        torches: [{ x: sx + 14.0, y: 1.4, z: landZ - 2.6 }],
        keySpot: { x: sx + 17.0, y: 2.9, z: landZ },
        exit: { dx: sx + 19.7, dy: 1.4, dz: landZ },
      };
    },
  },
  {
    id: 'pendulum_bridge',
    minDiff: 2,
    build(ctx) {
      const { biome, zSign, diff } = ctx;
      const sx = 1.8;
      const bridge = { x: sx + 6.5, y: -1.0, z: 0, w: 13.0, h: 2.0, d: 6.4, type: biome.primaryFloor };
      return {
        platforms: [bridge],
        pendulums: [
          { pivotX: sx + 4.2, pivotY: 5.3, pivotZ: 0, length: 4.2, maxAngle: 0.72, speed: 1.9 + diff * 0.08, phase: 0, swingAxis: 'z' },
          { pivotX: sx + 9.2, pivotY: 5.3, pivotZ: 0, length: 4.2, maxAngle: 0.72, speed: 1.9 + diff * 0.08, phase: Math.PI, swingAxis: 'z' },
        ],
        barrels: [{ x: sx + 6.8, y: 0.0, z: zSign * 2.0 }],
        collectibles: [{ x: sx + 6.8, y: 1.2, z: 0, type: 'gem' }],
        enemies: [
          { type: diff >= 4 ? 'shield_knight' : 'skeleton', x: sx + 10.5, y: 0.0, z: 0, patrolRadius: 2.2 },
        ],
        props: [
          { type: 'pillar', x: sx + 1.4, y: 0.0, z: -2.4, h: 2.8 },
          { type: 'pillar', x: sx + 1.4, y: 0.0, z: 2.4, h: 2.8 },
        ],
        torches: [{ x: sx + 11.8, y: 0.0, z: -2.4 }],
        keySpot: { x: sx + 6.8, y: 1.6, z: 0 },
        exit: { dx: sx + 13.0, dy: 0.0, dz: 0 },
      };
    },
  },
  {
    id: 'lever_crypt_wing',
    minDiff: 1,
    build(ctx) {
      const { biome, zSign, diff, uid } = ctx;
      const sx = 1.8;
      const leverId = `lv_${uid}`;
      const mainHub = { x: sx + 4.5, y: -1.0, z: 0, w: 9.0, h: 2.0, d: 8.5, type: biome.primaryFloor };
      const sideBridge = { x: sx + 4.5, y: -0.4, z: zSign * 7.2, w: 4.4, h: 1.2, d: 6.2, type: biome.secondaryFloor };
      const cz = zSign * 13.4;
      const sideRoom = { x: sx + 4.5, y: -0.5, z: cz, w: 8.5, h: 1.8, d: 6.5, type: biome.primaryFloor };
      const secretBridge = { x: sx + 11.2, y: 0.3, z: cz, w: 5.0, h: 0.5, d: 3.6, type: 'wood', oneWay: true, leverId, startActive: false };
      const treasureIsle = { x: sx + 16.4, y: -0.4, z: cz, w: 5.2, h: 1.8, d: 5.2, type: biome.secondaryFloor };

      return {
        platforms: [mainHub, sideBridge, sideRoom, secretBridge, treasureIsle],
        levers: [{ x: sx + 7.2, y: 0.4, z: cz, leverId }],
        chests: [{ x: sx + 16.4, y: 0.5, z: cz }],
        barrels: [{ x: sx + 3.5, y: 0.4, z: cz - zSign * 1.5 }],
        crates: [{ x: sx + 2.5, y: 0.0, z: -zSign * 2.5, drop: 'coin' }],
        collectibles: [{ x: sx + 4.5, y: 1.1, z: zSign * 7.2, type: 'coin' }],
        enemies: [
          { type: diff >= 3 ? 'shield_knight' : 'skeleton', x: sx + 4.5, y: 0.4, z: cz, patrolRadius: 2.6 },
        ],
        props: [
          { type: 'obelisk', x: sx + 1.4, y: 0.4, z: cz + zSign * 2.0 },
          { type: 'crystal', x: sx + 17.5, y: 0.5, z: cz - zSign * 1.8, color: biome.crystalColor },
        ],
        torches: [
          { x: sx + 1.2, y: 0.4, z: cz - zSign * 2.4 },
          { x: sx + 16.4, y: 0.5, z: cz + zSign * 2.0 },
        ],
        keySpot: { x: sx + 4.5, y: 1.8, z: cz + zSign * 1.6 },
        exit: { dx: sx + 9.0, dy: 0.0, dz: 0 },
      };
    },
  },
  {
    id: 'wind_spire_citadel',
    minDiff: 1,
    build(ctx) {
      const { biome, zSign, diff } = ctx;
      const sx = 1.8;
      const lower = { x: sx + 6.5, y: -1.0, z: 0, w: 13.0, h: 2.0, d: 6.4, type: biome.secondaryFloor };
      const upperZ = -zSign * 4.5;
      const upper = { x: sx + 7.5, y: 3.9, z: upperZ, w: 7.5, h: 1.2, d: 5.5, type: biome.primaryFloor };
      const exitT = { x: sx + 16.2, y: -0.4, z: 0, w: 5.5, h: 2.0, d: 6.8, type: biome.primaryFloor };

      return {
        platforms: [lower, upper, exitT],
        spikes: [{ x: sx + 7.5, y: 0.0, z: 0, w: 2.4, d: 3.8 }],
        updrafts: [{ x: sx + 2.5, y: 0.0, z: -zSign * 1.5, boost: 19.2 }],
        collectibles: [
          { x: sx + 7.5, y: 5.6, z: upperZ, type: 'gem' },
          { x: sx + 7.5, y: 1.8, z: 0, type: 'coin' },
        ],
        crates: [{ x: sx + 16.5, y: 0.6, z: zSign * 2.0, drop: 'heal' }],
        enemies: [
          { type: diff >= 2 ? 'cultist' : 'skeleton', x: sx + 8.5, y: 4.5, z: upperZ, patrolRadius: 2.2 },
          { type: 'bat', x: sx + 12.8, y: 3.4, z: 0, patrolRadius: 3.2 },
        ],
        props: [
          { type: 'crystal', x: sx + 4.8, y: 4.5, z: upperZ - zSign * 1.8, color: biome.crystalColor },
        ],
        torches: [{ x: sx + 10.2, y: 4.5, z: upperZ }],
        keySpot: { x: sx + 7.5, y: 5.8, z: upperZ },
        exit: { dx: sx + 18.95, dy: 0.6, dz: 0 },
      };
    },
  },
  {
    id: 'walljump_monoliths',
    minDiff: 2,
    build(ctx) {
      const { biome, zSign } = ctx;
      const sx = 1.8;
      const base = { x: sx + 3.0, y: -1.0, z: 0, w: 6.0, h: 2.0, d: 7.0, type: biome.primaryFloor };
      const monoL = { x: sx + 4.5, y: 2.0, z: -2.4, w: 2.0, h: 4.8, d: 2.2, type: 'stone' };
      const monoR = { x: sx + 7.8, y: 2.4, z: 2.4, w: 2.0, h: 5.2, d: 2.2, type: 'stone' };
      const stepWood = { x: sx + 6.2, y: 2.0, z: 0, w: 3.4, h: 0.45, d: 3.4, type: 'wood', oneWay: true };
      const highDeck = { x: sx + 13.5, y: 1.0, z: 0, w: 8.5, h: 2.0, d: 7.2, type: biome.secondaryFloor };
      return {
        platforms: [base, monoL, monoR, stepWood, highDeck],
        chests: [{ x: sx + 13.5, y: 2.0, z: zSign * 2.2 }],
        collectibles: [
          { x: sx + 6.2, y: 3.1, z: 0, type: 'gem' },
          { x: sx + 7.8, y: 5.8, z: 2.4, type: 'gem' },
        ],
        enemies: [
          { type: 'bat', x: sx + 10.5, y: 4.8, z: 0, patrolRadius: 3.4 },
          { type: 'skeleton', x: sx + 14.5, y: 2.0, z: -zSign * 0.5, patrolRadius: 2.5 },
        ],
        props: [
          { type: 'crystal', x: sx + 4.5, y: 4.4, z: -2.4, color: biome.crystalColor },
        ],
        torches: [{ x: sx + 16.5, y: 2.0, z: -2.4 }],
        keySpot: { x: sx + 14.0, y: 3.4, z: -zSign * 1.5 },
        exit: { dx: sx + 17.75, dy: 2.0, dz: 0 },
      };
    },
  },
  {
    id: 'vertical_lift_keep',
    minDiff: 2,
    build(ctx) {
      const { biome, zSign, diff } = ctx;
      const sx = 1.8;
      const lower = { x: sx + 3.0, y: -1.0, z: 0, w: 6.0, h: 2.0, d: 6.5, type: biome.secondaryFloor };
      const lift = { x: sx + 8.6, y: 1.9, z: 0, w: 4.2, h: 0.65, d: 4.2, type: 'moving', axis: 'y', range: 2.1, speed: 1.5 };
      const upper = { x: sx + 16.0, y: 2.6, z: 0, w: 9.2, h: 2.0, d: 8.2, type: biome.primaryFloor };
      return {
        platforms: [lower, lift, upper],
        barrels: [{ x: sx + 15.0, y: 3.6, z: zSign * 2.4 }],
        crates: [{ x: sx + 19.0, y: 3.6, z: -zSign * 2.2, drop: 'gem' }],
        collectibles: [{ x: sx + 8.6, y: 3.6, z: 0, type: 'coin' }],
        enemies: [
          { type: diff >= 3 ? 'shield_knight' : 'skeleton', x: sx + 16.2, y: 3.6, z: 0, patrolRadius: 2.8 },
        ],
        props: [
          { type: 'obelisk', x: sx + 13.0, y: 3.6, z: -3.0 },
          { type: 'obelisk', x: sx + 13.0, y: 3.6, z: 3.0 },
        ],
        torches: [{ x: sx + 18.8, y: 3.6, z: 3.2 }],
        keySpot: { x: sx + 16.5, y: 5.0, z: -zSign * 2.2 },
        exit: { dx: sx + 20.6, dy: 3.6, dz: 0 },
      };
    },
  },
  {
    id: 'cultist_plaza',
    minDiff: 2,
    build(ctx) {
      const { biome, zSign, diff } = ctx;
      const sx = 1.8;
      const plaza = { x: sx + 6.8, y: -1.0, z: 0, w: 13.6, h: 2.0, d: 11.5, type: biome.primaryFloor };
      const cover1 = { x: sx + 4.5, y: 0.7, z: -2.8, w: 2.4, h: 1.4, d: 2.4, type: 'stone' };
      const cover2 = { x: sx + 9.0, y: 0.7, z: 2.8, w: 2.4, h: 1.4, d: 2.4, type: 'stone' };
      return {
        platforms: [plaza, cover1, cover2],
        chests: [{ x: sx + 6.8, y: 0.0, z: -zSign * 4.2 }],
        crates: [
          { x: sx + 2.5, y: 0.0, z: zSign * 3.8, drop: 'heal' },
          { x: sx + 11.2, y: 0.0, z: -zSign * 3.6, drop: 'coin' },
        ],
        collectibles: [
          { x: sx + 4.5, y: 2.2, z: -2.8, type: 'gem' },
          { x: sx + 9.0, y: 2.2, z: 2.8, type: 'gem' },
        ],
        enemies: [
          { type: 'cultist', x: sx + 7.5, y: 0.0, z: zSign * 2.0, patrolRadius: 2.5 },
          { type: diff >= 4 ? 'cultist' : 'skeleton', x: sx + 10.5, y: 0.0, z: -zSign * 2.0, patrolRadius: 2.6 },
        ],
        props: [
          { type: 'crystal', x: sx + 6.8, y: 0.0, z: zSign * 4.8, color: biome.crystalColor },
        ],
        torches: [
          { x: sx + 2.0, y: 0.0, z: -4.8 },
          { x: sx + 11.5, y: 0.0, z: 4.8 },
        ],
        keySpot: { x: sx + 6.8, y: 1.6, z: 0 },
        exit: { dx: sx + 13.6, dy: 0.0, dz: 0 },
      };
    },
  },
  {
    id: 'forge_gauntlet',
    minDiff: 1,
    build(ctx) {
      const { biome, zSign, diff } = ctx;
      const sx = 1.8;
      const platA = { x: sx + 3.2, y: -1.0, z: 0, w: 6.4, h: 2.0, d: 7.0, type: biome.primaryFloor };
      const pit = { x: sx + 8.0, y: -3.2, z: 0, w: 3.4, h: 2.0, d: 6.5, type: 'stone' };
      const platB = { x: sx + 13.2, y: -0.7, z: 0, w: 7.0, h: 2.0, d: 7.4, type: biome.secondaryFloor };
      const sniperBridge = { x: sx + 8.0, y: 2.8, z: zSign * 1.5, w: 6.5, h: 0.45, d: 3.4, type: 'wood', oneWay: true };
      return {
        platforms: [platA, pit, platB, sniperBridge],
        spikes: [{ x: sx + 8.0, y: -2.2, z: 0, w: 2.4, d: 5.0 }],
        barrels: [
          { x: sx + 4.2, y: 0.0, z: zSign * 1.8 },
          { x: sx + 12.2, y: 0.3, z: -zSign * 1.8 },
        ],
        collectibles: [
          { x: sx + 8.0, y: 3.8, z: zSign * 1.5, type: 'gem' },
        ],
        enemies: [
          { type: 'skeleton', x: sx + 4.0, y: 0.0, z: -zSign * 1.0, patrolRadius: 2.0 },
          { type: diff >= 3 ? 'shield_knight' : 'skeleton', x: sx + 13.8, y: 0.3, z: 0, patrolRadius: 2.4 },
        ],
        props: [{ type: 'obelisk', x: sx + 15.4, y: 0.3, z: -2.5 }],
        torches: [{ x: sx + 10.6, y: 0.3, z: 2.8 }],
        keySpot: { x: sx + 8.0, y: 4.1, z: zSign * 1.5 },
        exit: { dx: sx + 16.7, dy: 0.3, dz: 0 },
      };
    },
  },
  {
    id: 'z_ferry_cloister',
    minDiff: 1,
    build(ctx) {
      const { biome, zSign } = ctx;
      const sx = 1.8;
      const entry = { x: sx + 2.6, y: -1.0, z: 0, w: 5.2, h: 2.0, d: 6.0, type: biome.secondaryFloor };
      const exitZ = zSign * 4.2;
      const ferry = { x: sx + 8.0, y: -0.2, z: exitZ * 0.5, w: 4.6, h: 0.65, d: 4.6, type: 'moving', axis: 'z', range: 3.0, speed: 1.5 };
      const exitT = { x: sx + 14.2, y: -0.5, z: exitZ, w: 6.8, h: 2.0, d: 6.8, type: biome.primaryFloor };
      return {
        platforms: [entry, ferry, exitT],
        crates: [{ x: sx + 14.0, y: 0.5, z: exitZ + zSign * 2.0, drop: 'gem' }],
        collectibles: [
          { x: sx + 8.0, y: 1.3, z: exitZ * 0.5, type: 'coin' },
          { x: sx + 14.2, y: 1.8, z: exitZ, type: 'coin' },
        ],
        enemies: [
          { type: 'bat', x: sx + 8.0, y: 3.8, z: exitZ * 0.5, patrolRadius: 3.6 },
          { type: 'skeleton', x: sx + 14.8, y: 0.5, z: exitZ, patrolRadius: 2.2 },
        ],
        props: [{ type: 'crystal', x: sx + 16.4, y: 0.5, z: exitZ - zSign * 2.2, color: biome.crystalColor }],
        torches: [{ x: sx + 12.2, y: 0.5, z: exitZ - zSign * 2.4 }],
        keySpot: { x: sx + 14.2, y: 2.2, z: exitZ },
        exit: { dx: sx + 17.6, dy: 0.5, dz: exitZ },
      };
    },
  },
  {
    id: 'twin_bridge_shrine',
    minDiff: 1,
    build(ctx) {
      const { biome } = ctx;
      const sx = 1.8;
      const bridgeN = { x: sx + 5.2, y: -0.2, z: -3.4, w: 10.4, h: 0.55, d: 4.0, type: 'wood', oneWay: true };
      const bridgeS = { x: sx + 5.2, y: -0.8, z: 3.4, w: 10.4, h: 1.6, d: 4.0, type: biome.secondaryFloor };
      const shrine = { x: sx + 13.6, y: -0.6, z: 0, w: 6.4, h: 2.0, d: 9.6, type: biome.primaryFloor };
      return {
        platforms: [bridgeN, bridgeS, shrine],
        chests: [{ x: sx + 13.6, y: 0.4, z: 0 }],
        crates: [{ x: sx + 5.0, y: 0.0, z: 3.4, drop: 'coin' }],
        collectibles: [
          { x: sx + 5.2, y: 1.1, z: -3.4, type: 'gem' },
          { x: sx + 8.0, y: 1.1, z: -3.4, type: 'coin' },
        ],
        enemies: [
          { type: 'bat', x: sx + 5.2, y: 2.8, z: -3.4, patrolRadius: 3.0 },
          { type: 'skeleton', x: sx + 6.0, y: 0.0, z: 3.4, patrolRadius: 2.8 },
        ],
        props: [
          { type: 'pillar', x: sx + 15.6, y: 0.4, z: -3.4, h: 3.4 },
          { type: 'pillar', x: sx + 15.6, y: 0.4, z: 3.4, h: 3.4 },
        ],
        torches: [
          { x: sx + 12.2, y: 0.4, z: -3.6 },
          { x: sx + 12.2, y: 0.4, z: 3.6 },
        ],
        keySpot: { x: sx + 13.6, y: 2.0, z: 0 },
        exit: { dx: sx + 16.8, dy: 0.4, dz: 0 },
      };
    },
  },
  {
    id: 'spiral_sanctum',
    minDiff: 1,
    build(ctx) {
      const { biome, zSign, diff } = ctx;
      const sx = 1.8;
      const s1 = { x: sx + 3.0, y: -1.0, z: 0, w: 6.0, h: 2.0, d: 6.8, type: biome.primaryFloor };
      const s2z = zSign * 4.2;
      const s2 = { x: sx + 7.2, y: 0.4, z: s2z, w: 4.8, h: 2.0, d: 4.8, type: biome.secondaryFloor };
      const s3 = { x: sx + 11.4, y: 1.6, z: 0, w: 5.2, h: 2.0, d: 6.4, type: biome.primaryFloor };
      const skyChest = { x: sx + 7.2, y: 4.6, z: -zSign * 3.8, w: 4.2, h: 0.5, d: 4.0, type: 'wood', oneWay: true };
      return {
        platforms: [s1, s2, s3, skyChest],
        updrafts: [{ x: sx + 3.2, y: 0.0, z: -zSign * 1.8, boost: 18.6 }],
        chests: [{ x: sx + 7.2, y: 4.85, z: -zSign * 3.8 }],
        crates: [{ x: sx + 11.4, y: 2.6, z: zSign * 2.0, drop: 'heal' }],
        collectibles: [
          { x: sx + 7.2, y: 2.6, z: s2z, type: 'gem' },
          { x: sx + 11.4, y: 3.8, z: 0, type: 'coin' },
        ],
        enemies: [
          { type: 'bat', x: sx + 7.2, y: 4.2, z: 0, patrolRadius: 3.2 },
          { type: diff >= 3 ? 'cultist' : 'skeleton', x: sx + 11.4, y: 2.6, z: -zSign * 0.6, patrolRadius: 2.1 },
        ],
        props: [
          { type: 'obelisk', x: sx + 7.2, y: 1.4, z: s2z + zSign * 1.4 },
          { type: 'crystal', x: sx + 13.0, y: 2.6, z: -zSign * 2.1, color: biome.crystalColor },
        ],
        torches: [{ x: sx + 9.4, y: 2.6, z: 2.2 }],
        keySpot: { x: sx + 7.2, y: 5.9, z: -zSign * 3.8 },
        exit: { dx: sx + 14.0, dy: 2.6, dz: 0 },
      };
    },
  },
  {
    id: 'broken_cathedral_nave',
    minDiff: 2,
    build(ctx) {
      const { biome, zSign, diff } = ctx;
      const sx = 1.8;
      const floor = { x: sx + 7.0, y: -1.0, z: 0, w: 14.0, h: 2.0, d: 11.2, type: biome.primaryFloor };
      const sideN = { x: sx + 7.0, y: 2.2, z: -3.8, w: 11.0, h: 0.5, d: 3.4, type: 'wood', oneWay: true };
      const sideS = { x: sx + 7.0, y: 2.2, z: 3.8, w: 11.0, h: 0.5, d: 3.4, type: 'wood', oneWay: true };
      return {
        platforms: [floor, sideN, sideS],
        spikes: [{ x: sx + 7.0, y: 0.0, z: 0, w: 3.8, d: 2.4 }],
        pendulums: [
          { pivotX: sx + 7.0, pivotY: 5.6, pivotZ: 0, length: 4.1, maxAngle: 0.7, speed: 2.0, phase: 0, swingAxis: 'z' },
        ],
        crates: [
          { x: sx + 3.0, y: 2.45, z: -3.8, drop: 'gem' },
          { x: sx + 11.0, y: 2.45, z: 3.8, drop: 'coin' },
        ],
        collectibles: [{ x: sx + 7.0, y: 3.4, z: zSign * 3.8, type: 'gem' }],
        enemies: [
          { type: diff >= 4 ? 'shield_knight' : 'skeleton', x: sx + 10.6, y: 0.0, z: -zSign * 2.0, patrolRadius: 2.4 },
          { type: 'skeleton', x: sx + 7.0, y: 2.45, z: -3.8, patrolRadius: 2.8 },
        ],
        props: [
          { type: 'pillar', x: sx + 2.0, y: 0.0, z: -4.4, h: 3.6 },
          { type: 'pillar', x: sx + 2.0, y: 0.0, z: 4.4, h: 3.6 },
        ],
        torches: [
          { x: sx + 12.2, y: 0.0, z: -4.4 },
          { x: sx + 12.2, y: 0.0, z: 4.4 },
        ],
        keySpot: { x: sx + 7.0, y: 3.7, z: -zSign * 3.8 },
        exit: { dx: sx + 14.0, dy: 0.0, dz: 0 },
      };
    },
  },
  {
    id: 'magma_stepping_pillars',
    minDiff: 1,
    build(ctx) {
      const { biome, zSign, diff } = ctx;
      const sx = 1.6;
      const p1 = { x: sx + 2.4, y: -1.0, z: 0, w: 4.8, h: 2.0, d: 6.2, type: biome.primaryFloor };
      const st1 = { x: sx + 6.4, y: -0.2, z: -zSign * 2.2, w: 4.2, h: 2.4, d: 4.2, type: 'crumble' };
      const st2 = { x: sx + 10.6, y: 0.2, z: zSign * 2.0, w: 4.3, h: 2.4, d: 4.3, type: 'crumble' };
      const pEnd = { x: sx + 15.8, y: -0.6, z: 0, w: 6.2, h: 2.0, d: 7.0, type: biome.secondaryFloor };
      return {
        platforms: [p1, st1, st2, pEnd],
        barrels: [{ x: sx + 15.0, y: 0.4, z: -zSign * 2.0 }],
        crates: [{ x: sx + 17.2, y: 0.4, z: zSign * 2.0, drop: 'gem' }],
        collectibles: [
          { x: sx + 6.4, y: 2.1, z: -zSign * 2.2, type: 'coin' },
          { x: sx + 10.6, y: 2.5, z: zSign * 2.0, type: 'gem' },
        ],
        enemies: [
          { type: 'bat', x: sx + 8.5, y: 4.0, z: 0, patrolRadius: 3.4 },
          { type: diff >= 4 ? 'shield_knight' : 'skeleton', x: sx + 15.8, y: 0.4, z: 0, patrolRadius: 2.2 },
        ],
        props: [{ type: 'crystal', x: sx + 17.6, y: 0.4, z: -zSign * 2.4, color: biome.crystalColor }],
        torches: [{ x: sx + 13.8, y: 0.4, z: 2.6 }],
        keySpot: { x: sx + 15.8, y: 2.0, z: 0 },
        exit: { dx: sx + 18.9, dy: 0.4, dz: 0 },
      };
    },
  },
  {
    id: 'arcane_sky_arch',
    minDiff: 1,
    build(ctx) {
      const { biome, zSign } = ctx;
      const sx = 1.8;
      const t1 = { x: sx + 2.8, y: -0.5, z: 0, w: 5.6, h: 2.5, d: 6.8, type: biome.primaryFloor };
      const archWood = { x: sx + 8.6, y: 2.2, z: 0, w: 6.6, h: 0.5, d: 4.2, type: 'wood', oneWay: true };
      const t2 = { x: sx + 14.8, y: 0.2, z: 0, w: 6.2, h: 2.2, d: 7.0, type: biome.secondaryFloor };
      return {
        platforms: [t1, archWood, t2],
        updrafts: [{ x: sx + 4.3, y: 0.75, z: 0, boost: 17.8 }],
        chests: [{ x: sx + 8.6, y: 2.45, z: 0 }],
        crates: [{ x: sx + 14.8, y: 1.3, z: zSign * 2.2, drop: 'heal' }],
        collectibles: [
          { x: sx + 6.8, y: 3.4, z: 0, type: 'coin' },
          { x: sx + 10.4, y: 3.4, z: 0, type: 'gem' },
        ],
        enemies: [
          { type: 'bat', x: sx + 8.6, y: 4.6, z: -zSign * 1.4, patrolRadius: 3.5 },
          { type: 'skeleton', x: sx + 15.0, y: 1.3, z: 0, patrolRadius: 2.2 },
        ],
        props: [
          { type: 'obelisk', x: sx + 1.5, y: 0.75, z: -2.4 },
          { type: 'obelisk', x: sx + 16.5, y: 1.3, z: 2.4 },
        ],
        torches: [{ x: sx + 13.0, y: 1.3, z: -2.6 }],
        keySpot: { x: sx + 8.6, y: 3.9, z: 0 },
        exit: { dx: sx + 17.9, dy: 1.3, dz: 0 },
      };
    },
  },
  {
    id: 'twin_elevator_bastion',
    minDiff: 2,
    build(ctx) {
      const { biome, zSign, diff } = ctx;
      const sx = 1.8;
      const eBase = { x: sx + 2.5, y: -1.0, z: 0, w: 5.0, h: 2.0, d: 6.8, type: biome.primaryFloor };
      const elevN = { x: sx + 7.4, y: 1.5, z: -3.2, w: 4.0, h: 0.65, d: 4.0, type: 'moving', axis: 'y', range: 1.5, speed: 1.4 };
      const elevS = { x: sx + 7.4, y: 1.5, z: 3.2, w: 4.0, h: 0.65, d: 4.0, type: 'moving', axis: 'y', range: 1.5, speed: 1.6 };
      const bastion = { x: sx + 13.8, y: 1.0, z: 0, w: 7.6, h: 2.0, d: 8.6, type: biome.secondaryFloor };
      return {
        platforms: [eBase, elevN, elevS, bastion],
        chests: [{ x: sx + 13.8, y: 2.0, z: -zSign * 2.8 }],
        crates: [{ x: sx + 15.8, y: 2.0, z: zSign * 2.8, drop: 'gem' }],
        collectibles: [
          { x: sx + 7.4, y: 3.3, z: -3.2, type: 'coin' },
          { x: sx + 7.4, y: 3.3, z: 3.2, type: 'gem' },
        ],
        enemies: [
          { type: diff >= 4 ? 'shield_knight' : 'cultist', x: sx + 14.0, y: 2.0, z: 0, patrolRadius: 2.4 },
        ],
        props: [{ type: 'crystal', x: sx + 16.4, y: 2.0, z: -zSign * 3.0, color: biome.crystalColor }],
        torches: [{ x: sx + 11.4, y: 2.0, z: 3.4 }],
        keySpot: { x: sx + 14.2, y: 3.5, z: zSign * 1.5 },
        exit: { dx: sx + 17.6, dy: 2.0, dz: 0 },
      };
    },
  },
];

function translateRoomResult(res, ox, oy, oz) {
  const platforms = (res.platforms || []).map((p) => ({
    ...p,
    x: p.x + ox,
    y: p.y + oy,
    z: (p.z ?? 0) + oz,
  }));
  const spikes = (res.spikes || []).map((s) => ({
    ...s,
    x: s.x + ox,
    y: s.y + oy,
    z: (s.z ?? 0) + oz,
  }));
  const pendulums = (res.pendulums || []).map((pen) => ({
    ...pen,
    pivotX: pen.pivotX + ox,
    pivotY: pen.pivotY + oy,
    pivotZ: (pen.pivotZ ?? 0) + oz,
  }));
  const crates = (res.crates || []).map((c) => ({
    ...c,
    x: c.x + ox,
    y: c.y + oy,
    z: (c.z ?? 0) + oz,
  }));
  const chests = (res.chests || []).map((c) => ({
    ...c,
    x: c.x + ox,
    y: c.y + oy,
    z: (c.z ?? 0) + oz,
  }));
  const levers = (res.levers || []).map((l) => ({
    ...l,
    x: l.x + ox,
    y: l.y + oy,
    z: (l.z ?? 0) + oz,
  }));
  const barrels = (res.barrels || []).map((b) => ({
    ...b,
    x: b.x + ox,
    y: b.y + oy,
    z: (b.z ?? 0) + oz,
  }));
  const updrafts = (res.updrafts || []).map((u) => ({
    ...u,
    x: u.x + ox,
    y: u.y + oy,
    z: (u.z ?? 0) + oz,
  }));
  const collectibles = (res.collectibles || []).map((c) => ({
    ...c,
    x: c.x + ox,
    y: c.y + oy,
    z: (c.z ?? 0) + oz,
  }));
  const checkpoints = (res.checkpoints || []).map((cp) => ({
    ...cp,
    x: cp.x + ox,
    y: cp.y + oy,
    z: (cp.z ?? 0) + oz,
  }));
  const enemies = (res.enemies || []).map((e) => ({
    ...e,
    x: e.x + ox,
    y: e.y + oy,
    z: (e.z ?? 0) + oz,
    minX: e.minX !== undefined ? e.minX + ox : undefined,
    maxX: e.maxX !== undefined ? e.maxX + ox : undefined,
    minZ: e.minZ !== undefined ? e.minZ + oz : undefined,
    maxZ: e.maxZ !== undefined ? e.maxZ + oz : undefined,
  }));
  const props = (res.props || []).map((pr) => ({
    ...pr,
    x: pr.x + ox,
    y: pr.y + oy,
    z: (pr.z ?? 0) + oz,
  }));
  const torches = (res.torches || []).map((t) => ({
    ...t,
    x: t.x + ox,
    y: t.y + oy,
    z: (t.z ?? 0) + oz,
  }));
  const keySpot = res.keySpot
    ? { x: res.keySpot.x + ox, y: res.keySpot.y + oy, z: (res.keySpot.z ?? 0) + oz }
    : null;

  return {
    platforms,
    spikes,
    pendulums,
    crates,
    chests,
    levers,
    barrels,
    updrafts,
    collectibles,
    checkpoints,
    enemies,
    props,
    torches,
    keySpot,
  };
}

export function generateMixedBiomeLevel(biomeIndex, seed = Date.now(), mixAllThemes = false) {
  const rng = createSeededRng(seed + (biomeIndex + 7) * 7919);
  const safeIdx = biomeIndex >= 0 && biomeIndex < BIOMES.length ? biomeIndex : Math.floor(rng() * (BIOMES.length - 1));
  const biome = BIOMES[safeIdx] || BIOMES[0];
  const routeCode = Math.floor(rng() * 900) + 100;
  const effectiveDiff = mixAllThemes ? Math.max(biome.difficulty, 4) : biome.difficulty;
  const effectiveRoomCount = mixAllThemes ? 4 + (seed % 2) : biome.roomCount;

  const level = {
    id: biome.id,
    name: mixAllThemes ? `Expedição Misturada: ${biome.name}` : `Fase ${biome.id + 1}: ${biome.name}`,
    subtitle: `${biome.subtitle} (Rota #${routeCode})`,
    bgColor: biome.bgColor,
    fogColor: biome.fogColor,
    fogDensity: biome.fogDensity,
    hemiSky: biome.hemiSky,
    hemiGround: biome.hemiGround,
    theme: biome.theme,
    crystalColor: biome.crystalColor,
    abyssColor: biome.abyssColor,
    useMagma: Boolean(biome.useMagma),
    spawn: { x: 0, y: 0.2, z: 0 },
    keysRequired: biome.keysRequired,
    hasBoss: biome.hasBoss,
    isArena: false,
    platforms: [],
    spikes: [],
    pendulums: [],
    crates: [],
    chests: [],
    levers: [],
    barrels: [],
    updrafts: [],
    collectibles: [],
    checkpoints: [],
    enemies: [],
    props: [],
    torches: [],
    gate: null,
    bounds: { minX: -6, maxX: 80, minZ: -24, maxZ: 24, minY: -9, maxY: 22 },
  };

  const merge = (t) => {
    level.platforms.push(...t.platforms);
    level.spikes.push(...t.spikes);
    level.pendulums.push(...t.pendulums);
    level.crates.push(...t.crates);
    level.chests.push(...t.chests);
    level.levers.push(...t.levers);
    level.barrels.push(...t.barrels);
    level.updrafts.push(...t.updrafts);
    level.collectibles.push(...t.collectibles);
    level.checkpoints.push(...t.checkpoints);
    level.enemies.push(...t.enemies);
    level.props.push(...t.props);
    level.torches.push(...t.torches);
  };

  // 1. Start Sanctuary Terrace
  merge({
    platforms: [{ x: 3.5, y: -1.0, z: 0, w: 11.0, h: 2.0, d: 9.0, type: biome.primaryFloor }],
    spikes: [],
    pendulums: [],
    crates: [
      { x: 6.2, y: 0.0, z: -2.4, drop: 'coin' },
      { x: 6.8, y: 0.0, z: 2.4, drop: 'gem' },
    ],
    chests: [],
    levers: [],
    barrels: [],
    updrafts: [],
    collectibles: [{ x: 4.5, y: 0.9, z: 0, type: 'coin' }],
    checkpoints: [],
    enemies: [],
    props: [
      { type: 'pillar', x: -0.5, y: 0.0, z: -3.4, h: 3.5 },
      { type: 'pillar', x: -0.5, y: 0.0, z: 3.4, h: 3.5 },
      { type: 'crystal', x: 7.5, y: 0.0, z: -3.6, color: biome.crystalColor },
    ],
    torches: [
      { x: -0.5, y: 0.0, z: -2.6 },
      { x: -0.5, y: 0.0, z: 2.6 },
    ],
  });

  let curX = 9.0;
  let curY = 0.0;
  let curZ = 0.0;
  let uidCounter = 1;

  // 2. Pick distinct shuffled rooms matching difficulty, cross-blending neighboring biome textures
  const eligible = ROOM_TEMPLATES.filter((r) => r.minDiff <= effectiveDiff);
  const picked = shuffleWithRng(eligible, rng).slice(0, effectiveRoomCount);

  const midIndex = Math.max(1, Math.floor(picked.length / 2));
  let keyRoomIdx = Math.max(1, picked.length - 1);
  if (biome.keysRequired > 0 && picked.length >= 2) {
    keyRoomIdx = Math.min(picked.length - 1, midIndex + Math.floor(rng() * (picked.length - midIndex)));
  }

  let keySpotChosen = null;

  for (let i = 0; i < picked.length; i++) {
    // Mix neighboring biome floor palette & crystals between rooms so every stage feels organically blended
    const donorBiome = BIOMES[(safeIdx + i + (mixAllThemes ? Math.floor(rng() * BIOMES.length) : 0)) % BIOMES.length];
    const roomBiome = i % 2 === 1
      ? {
          ...biome,
          primaryFloor: donorBiome.secondaryFloor,
          secondaryFloor: biome.primaryFloor,
          crystalColor: donorBiome.crystalColor,
        }
      : biome;

    // Insert Checkpoint Hub right before the second half
    if (i === midIndex) {
      const cpX = curX + 1.8;
      merge(
        translateRoomResult(
          {
            platforms: [{ x: 4.2, y: -1.0, z: 0, w: 8.4, h: 2.0, d: 8.2, type: roomBiome.secondaryFloor }],
            checkpoints: [{ x: 4.2, y: 0.0, z: 0 }],
            crates: [{ x: 6.2, y: 0.0, z: 2.4, drop: 'heal' }],
            props: [{ type: 'obelisk', x: 2.2, y: 0.0, z: -3.0 }],
            torches: [
              { x: 2.2, y: 0.0, z: 3.0 },
              { x: 6.2, y: 0.0, z: -3.0 },
            ],
          },
          cpX,
          curY,
          curZ
        )
      );
      curX = cpX + 8.4;
    }

    // Steer Z smoothly back toward center if drifted out
    const zSign = curZ > 3.0 ? -1 : curZ < -3.0 ? 1 : rng() > 0.5 ? 1 : -1;
    const roomRaw = picked[i].build({
      biome: roomBiome,
      zSign,
      diff: effectiveDiff,
      uid: uidCounter++,
      rng,
    });
    const placed = translateRoomResult(roomRaw, curX, curY, curZ);
    merge(placed);

    if (i === keyRoomIdx && placed.keySpot) {
      keySpotChosen = placed.keySpot;
    }

    curX += roomRaw.exit.dx;
    curY += roomRaw.exit.dy;
    curZ += roomRaw.exit.dz;
  }

  if (biome.keysRequired > 0 && keySpotChosen) {
    level.collectibles.push({ ...keySpotChosen, type: 'key' });
  }

  // 3. Final Anchor: Either Boss Arena (Stage 6) or Exit Gate Sanctuary (Stages 1-5)
  if (biome.hasBoss) {
    const preX = curX + 1.8;
    merge(
      translateRoomResult(
        {
          platforms: [{ x: 3.8, y: -1.0, z: 0, w: 7.6, h: 2.0, d: 7.0, type: biome.primaryFloor }],
          checkpoints: [{ x: 3.8, y: 0.0, z: 0 }],
          crates: [
            { x: 2.2, y: 0.0, z: -2.2, drop: 'heal' },
            { x: 5.2, y: 0.0, z: 2.2, drop: 'heal' },
          ],
          torches: [{ x: 3.8, y: 0.0, z: -2.8 }],
        },
        preX,
        curY,
        curZ
      )
    );
    curX = preX + 7.6;

    const arenaStartX = curX + 2.0;
    const arenaCenterX = arenaStartX + 15.0;
    level.bossTriggerX = arenaStartX + 2.2;
    level.arenaSealX = arenaStartX - 0.2;
    level.arenaOrigin = { x: arenaCenterX, y: curY, z: curZ };

    merge(
      translateRoomResult(
        {
          platforms: [
            { x: 15.0, y: -1.0, z: 0, w: 30.0, h: 2.0, d: 26.0, type: 'stone' },
            { x: 7.0, y: 2.6, z: -7.5, w: 4.8, h: 0.45, d: 4.8, type: 'wood', oneWay: true },
            { x: 7.0, y: 2.6, z: 7.5, w: 4.8, h: 0.45, d: 4.8, type: 'wood', oneWay: true },
            { x: 23.0, y: 2.6, z: -7.5, w: 4.8, h: 0.45, d: 4.8, type: 'wood', oneWay: true },
            { x: 23.0, y: 2.6, z: 7.5, w: 4.8, h: 0.45, d: 4.8, type: 'wood', oneWay: true },
          ],
          updrafts: [
            { x: 3.5, y: 0.0, z: 0, boost: 17.5 },
            { x: 26.0, y: 0.0, z: 0, boost: 17.5 },
          ],
          barrels: [
            { x: 10.0, y: 0.0, z: -5.5 },
            { x: 10.0, y: 0.0, z: 5.5 },
            { x: 19.5, y: 0.0, z: 0.0 },
          ],
          crates: [
            { x: 7.0, y: 2.825, z: -7.5, drop: 'heal' },
            { x: 23.0, y: 2.825, z: 7.5, drop: 'heal' },
          ],
          collectibles: [
            { x: 7.0, y: 3.8, z: 7.5, type: 'gem' },
            { x: 23.0, y: 3.8, z: -7.5, type: 'gem' },
          ],
          enemies: [
            {
              type: 'boss',
              x: 20.5,
              y: 0.0,
              z: 0,
              minX: 1.5,
              maxX: 28.5,
              minZ: -11.5,
              maxZ: 11.5,
            },
          ],
          props: [
            { type: 'pillar', x: 15.0, y: 0.0, z: -11.5, h: 4.8 },
            { type: 'pillar', x: 15.0, y: 0.0, z: 11.5, h: 4.8 },
          ],
          torches: [
            { x: 2.0, y: 0.0, z: -11.5 },
            { x: 2.0, y: 0.0, z: 11.5 },
            { x: 15.0, y: 0.0, z: -11.5 },
            { x: 15.0, y: 0.0, z: 11.5 },
            { x: 28.0, y: 0.0, z: -11.5 },
            { x: 28.0, y: 0.0, z: 11.5 },
          ],
        },
        arenaStartX,
        curY,
        curZ
      )
    );

    level.gate = { x: arenaStartX + 28.0, y: curY, z: curZ, facing: 'west' };
    curX = arenaStartX + 30.0;
  } else {
    const endX = curX + 1.8;
    merge(
      translateRoomResult(
        {
          platforms: [{ x: 6.5, y: -1.0, z: 0, w: 13.0, h: 2.0, d: 9.5, type: biome.primaryFloor }],
          spikes: [{ x: 3.5, y: 0.0, z: 0, w: 2.2, d: 5.0 }],
          enemies: [
            {
              type: biome.difficulty >= 4 ? 'shield_knight' : 'skeleton',
              x: 7.2,
              y: 0.0,
              z: 0,
              patrolRadius: 2.5,
            },
          ],
          props: [
            { type: 'obelisk', x: 9.2, y: 0.0, z: -3.6 },
            { type: 'obelisk', x: 9.2, y: 0.0, z: 3.6 },
          ],
          torches: [
            { x: 10.6, y: 0.0, z: -3.6 },
            { x: 10.6, y: 0.0, z: 3.6 },
          ],
        },
        endX,
        curY,
        curZ
      )
    );
    level.gate = { x: endX + 10.8, y: curY, z: curZ, facing: 'west' };
    curX = endX + 13.0;
  }

  // Compute tight dynamic bounds around all generated platforms
  let minX = -6;
  let maxX = curX + 6;
  let minZ = -18;
  let maxZ = 18;
  let minY = -9;
  for (const p of level.platforms) {
    minX = Math.min(minX, p.x - p.w * 0.5 - 5);
    maxX = Math.max(maxX, p.x + p.w * 0.5 + 5);
    minZ = Math.min(minZ, (p.z ?? 0) - (p.d ?? 3) * 0.5 - 6);
    maxZ = Math.max(maxZ, (p.z ?? 0) + (p.d ?? 3) * 0.5 + 6);
    minY = Math.min(minY, p.y - p.h * 0.5 - 7);
  }
  level.bounds = { minX, maxX, minZ, maxZ, minY, maxY: 22 };

  return level;
}
