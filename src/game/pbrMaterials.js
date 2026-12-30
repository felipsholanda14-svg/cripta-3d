import * as THREE from 'three';

/**
 * Injects world-space 3D multi-scale stone veining, top-surface moss/ash patina,
 * crevice darkening, and damp specular micro-glints into MeshPhysicalMaterial.
 */
export function applyWorldWeatheringShader(mat, {
  mossColor = 0x355c38,
  mossAmount = 0.0,
  wetness = 0.28,
  grainScale = 0.42,
} = {}) {
  const mossVec = new THREE.Color(mossColor);
  const key = `weather_${mossAmount.toFixed(2)}_${wetness.toFixed(2)}_${grainScale.toFixed(2)}`;
  mat.customProgramCacheKey = () => key;

  mat.onBeforeCompile = (shader) => {
    shader.uniforms.uMossColor = { value: mossVec };
    shader.uniforms.uMossAmount = { value: mossAmount };
    shader.uniforms.uWetness = { value: wetness };
    shader.uniforms.uGrainScale = { value: grainScale };

    shader.vertexShader = shader.vertexShader
      .replace(
        '#include <common>',
        `#include <common>
        varying vec3 vWPos;
        varying vec3 vWNorm;`
      )
      .replace(
        '#include <worldpos_vertex>',
        `#include <worldpos_vertex>
        vec4 wpW = vec4( transformed, 1.0 );
        #ifdef USE_INSTANCING
          wpW = instanceMatrix * wpW;
        #endif
        vWPos = ( modelMatrix * wpW ).xyz;
        vWNorm = normalize( mat3( modelMatrix ) * objectNormal );`
      );

    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>
        uniform vec3 uMossColor;
        uniform float uMossAmount;
        uniform float uWetness;
        uniform float uGrainScale;
        varying vec3 vWPos;
        varying vec3 vWNorm;
        float wHash(vec3 p) {
          p = fract(p * 0.3183099 + 0.1);
          p *= 17.0;
          return fract(p.x * p.y * p.z * (p.x + p.y + p.z));
        }
        float wNoise(vec3 x) {
          vec3 i = floor(x);
          vec3 f = fract(x);
          f = f * f * (3.0 - 2.0 * f);
          return mix(
            mix(mix(wHash(i + vec3(0,0,0)), wHash(i + vec3(1,0,0)), f.x),
                mix(wHash(i + vec3(0,1,0)), wHash(i + vec3(1,1,0)), f.x), f.y),
            mix(mix(wHash(i + vec3(0,0,1)), wHash(i + vec3(1,0,1)), f.x),
                mix(wHash(i + vec3(0,1,1)), wHash(i + vec3(1,1,1)), f.x), f.y),
            f.z
          );
        }`
      )
      .replace(
        '#include <color_fragment>',
        `#include <color_fragment>
        float n1 = wNoise(vWPos * uGrainScale);
        float n2 = wNoise(vWPos * (uGrainScale * 3.1));
        float strata = n1 * 0.65 + n2 * 0.35;
        diffuseColor.rgb *= mix(0.84, 1.18, strata);
        float bottomShade = smoothstep(-2.4, 0.8, vWNorm.y);
        diffuseColor.rgb *= mix(0.72, 1.04, bottomShade);
        if (uMossAmount > 0.01) {
          float topMask = smoothstep(0.45, 0.92, vWNorm.y);
          float mossNoise = smoothstep(0.38, 0.72, strata);
          diffuseColor.rgb = mix(diffuseColor.rgb, uMossColor * (0.78 + 0.45 * n2), topMask * mossNoise * uMossAmount);
        }`
      )
      .replace(
        '#include <roughnessmap_fragment>',
        `#include <roughnessmap_fragment>
        float wetPatch = smoothstep(0.55, 0.82, wNoise(vWPos * 0.35));
        roughnessFactor = clamp(roughnessFactor - wetPatch * uWetness, 0.14, 0.96);`
      );
  };
}

export function createArchitecturalStoneMaterial(texSet, {
  color = 0xffffff,
  mossAmount = 0.0,
  mossColor = 0x3b693c,
  wetness = 0.24,
  repeatX = 1,
  repeatY = 1,
  normalStrength = 1.25,
  emissive = null,
  emissiveIntensity = 0,
  side = THREE.FrontSide,
} = {}) {
  const cloneTex = (t) => {
    if (!t) return null;
    const c = t.clone();
    c.repeat.set(repeatX, repeatY);
    c.needsUpdate = true;
    return c;
  };

  const mat = new THREE.MeshPhysicalMaterial({
    color,
    map: cloneTex(texSet.map),
    normalMap: cloneTex(texSet.normalMap),
    normalScale: new THREE.Vector2(normalStrength, normalStrength),
    aoMap: cloneTex(texSet.aoMap),
    aoMapIntensity: 0.75,
    roughnessMap: cloneTex(texSet.roughnessMap),
    roughness: 0.84,
    metalness: 0.06,
    clearcoat: wetness > 0.15 ? 0.2 : 0.05,
    clearcoatRoughness: 0.38,
    side,
  });

  if (emissive !== null && texSet.emissiveMap) {
    mat.emissive = new THREE.Color(emissive);
    mat.emissiveMap = cloneTex(texSet.emissiveMap);
    mat.emissiveIntensity = emissiveIntensity;
  }

  applyWorldWeatheringShader(mat, { mossAmount, mossColor, wetness });
  return mat;
}

export function createRoyalArmorMaterial(textures, {
  color = 0xffffff,
  metalness = 0.9,
  roughness = 0.22,
  clearcoat = 0.42,
  iridescence = 0.14,
} = {}) {
  return new THREE.MeshPhysicalMaterial({
    color,
    map: textures.knightArmor.map,
    normalMap: textures.knightArmor.normalMap,
    normalScale: new THREE.Vector2(0.85, 0.85),
    aoMap: textures.knightArmor.aoMap,
    aoMapIntensity: 0.65,
    roughnessMap: textures.knightArmor.roughnessMap,
    metalness,
    roughness,
    clearcoat,
    clearcoatRoughness: 0.16,
    iridescence,
    iridescenceIOR: 1.45,
  });
}

export function createVelvetClothMaterial(textures, colorHex = 0xb0212e) {
  return new THREE.MeshPhysicalMaterial({
    color: colorHex,
    map: textures.knightCloth.map,
    normalMap: textures.knightCloth.normalMap,
    normalScale: new THREE.Vector2(0.65, 0.65),
    roughness: 0.82,
    metalness: 0.02,
    sheen: 1.0,
    sheenRoughness: 0.44,
    sheenColor: new THREE.Color(0xffdfa8),
  });
}
