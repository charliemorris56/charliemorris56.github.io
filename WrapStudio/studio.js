'use strict';
const $ = (id) => document.getElementById(id);
const T = THREE;
const scene = new T.Scene();
const camera = new T.PerspectiveCamera(29, 1, 0.04, 50);
const canvas = $('scene');
let renderer;
try {
  renderer = new T.WebGLRenderer({ canvas, antialias: true, alpha: true });
} catch (error) {
  $('notice').textContent =
    'This preview needs WebGL 2. Enable hardware acceleration in your browser and reload.';
  throw error;
}
// Supersample even on a 1x display, within a pixel budget for large monitors.
function sizePreview(w, h) {
  const ratio = Math.min(Math.max(2, devicePixelRatio), Math.sqrt(5000000 / (w * h)));
  renderer.setDrawingBufferSize(w, h, ratio);
}
const controls = new T.OrbitControls(camera, canvas);
controls.target.set(0, 0.62, 0);
controls.enablePan = false;
controls.maxPolarAngle = Math.PI * 0.493;
controls.autoRotateSpeed = 1.6;
const streetExposure = { value: 1 };
const paint = new T.MeshPhysicalMaterial({
  side: T.DoubleSide,
  metalness: 0.18,
  roughness: 0.21,
  clearcoat: 0.62,
  clearcoatRoughness: 0.1,
});
let car;

// The studio blends broad highlights with an overcast panorama. Keep the
// environment independent from the plain background and from night lighting.
function studioEnvironment(night = false) {
  const w = 1024,
    h = 512,
    data = new Float32Array(w * h * 4);
  let sky;
  if (!night && typeof daySky !== 'undefined' && daySky.naturalWidth) {
    const tile = document.createElement('canvas');
    tile.width = w;
    tile.height = h;
    const ctx = tile.getContext('2d');
    ctx.drawImage(daySky, 0, 0, w, h);
    sky = ctx.getImageData(0, 0, w, h).data;
  }
  const softbox = (x, y) => {
    if (Math.abs(x) > 1.7 || Math.abs(y) > 2) return 0;
    const xx = x * x,
      yy = y * y;
    return Math.exp(-(xx * xx * xx + yy * yy));
  };
  for (let j = 0; j < h; j++)
    for (let i = 0; i < w; i++) {
      const u = i / w,
        v = j / h;
      const azimuth = (u - 0.5) * Math.PI * 2,
        elevation = (v - 0.5) * Math.PI;
      const x = Math.cos(azimuth) * Math.cos(elevation);
      const y = Math.sin(elevation),
        z = Math.sin(azimuth) * Math.cos(elevation);
      // Long white light banks above the wings with a darker centre strip.
      // Model them in 3D so the reflected lines follow the curvature of the car.
      const up = Math.max(0.01, y),
        side = Math.max(0.01, Math.abs(z));
      let l =
        0.023 +
        0.137 * (1 - T.MathUtils.smoothstep(y, -0.54, 0)) +
        0.52 * T.MathUtils.smoothstep(y, 0, 0.86);
      l += 3.93 * softbox((x / up + 0.16) / 1.79, (Math.abs(z) / up - 0.69) / 0.143);
      l += 2.8 * softbox((x / side - 0.36) / 2.9, (y / side - 0.43) / 0.072);
      l += 1.45 * softbox((x / side + 0.09) / 1.9, (y / side - 0.16) / 0.019);
      l += 2.72 * softbox((Math.abs(x) - 0.94) / 0.076, (y - 0.35) / 0.081);
      l += 2.7 * softbox((Math.abs(x) - 0.71) / 0.035, (y - 0.041) / 0.23);
      l += 0.43 * softbox(x / 0.69, (y - 0.48) / 0.22);
      const offset = 4 * (j * w + i);
      if (night) {
        // Sparse amber street lamps and blue shop-front reflections. Leave
        // enough dark space between them to pick out the curves of black paint.
        const amber =
          16 * softbox((x / up + 0.556) / 0.117, (z / up - 0.87) / 0.077) +
          4.5 * softbox((x / side + 0.4) / 1.65, (y / side - 0.15) / 0.032) * Math.max(0, z);
        const blue =
          12 * softbox((x / up - 0.556) / 0.119, (z / up + 0.87) / 0.076) +
          4 * softbox((x / side - 0.16) / 1.86, (y / side - 0.234) / 0.043) * Math.max(0, -z);
        data[offset] = l * 0.094 + amber + 0.28 * blue;
        data[offset + 1] = l * 0.16 + 0.52 * amber + 0.56 * blue;
        data[offset + 2] = l * 0.281 + 0.173 * amber + blue;
        data[offset + 3] = 1;
        continue;
      }
      if (sky) {
        // Equirectangular images start at the zenith. Reduce the ground
        // bounce and keep the colour of the vinyl neutral in the shadows.
        const k = 4 * ((h - j - 1) * w + i);
        const level = sky[k + 1] / 255;
        const power = 0.24 + 0.76 * T.MathUtils.smoothstep(y, -0.045, 0.074);
        const reflection = 3.75 * level ** 3 * power;
        const fill = l * 0.085;
        data[offset] = fill + reflection * (0.56 + (0.34 * sky[k]) / (sky[k + 1] + 1));
        data[offset + 1] = fill + reflection;
        data[offset + 2] = fill + reflection * (0.78 + (0.34 * sky[k + 2]) / (sky[k + 1] + 1));
        data[offset + 3] = 1;
        continue;
      }
      data[offset] = l * 0.982;
      data[offset + 1] = l;
      data[offset + 2] = l * 1.032;
      data[offset + 3] = 1;
    }
  const env = new T.DataTexture(data, w, h, T.RGBAFormat, T.FloatType);
  env.mapping = T.EquirectangularReflectionMapping;
  env.needsUpdate = true;
  return env;
}
let studioBackdrop, street, daylight;
// The filtered environment supplies indirect light. Re-sample the original
// panorama for the narrow reflection lobe on clear glass and polished paint.
const skyReflection = { value: null };
const daylightReflection = { value: 0 };
function reflectSky(shader, glass = false) {
  shader.uniforms.skyReflection = skyReflection;
  shader.uniforms.daylightReflection = daylightReflection;
  shader.fragmentShader =
    'uniform sampler2D skyReflection; uniform float daylightReflection;\n' +
    shader.fragmentShader.replace(
      '#include <opaque_fragment>',
      `
      if(daylightReflection>0.0) {
        vec3 r = inverseTransformDirection(reflect(-normalize(vViewPosition),normal),viewMatrix);
        vec2 uvSky = vec2(atan(r.z,r.x)*0.15915494,asin(clamp(r.y,-1.,1.))*0.31830989)+0.5;
        // Use the shortest distance across the panorama seam when selecting mip levels.
        vec2 skyDx = dFdx(uvSky);
        vec2 skyDy = dFdy(uvSky);
        skyDx.x -= round(skyDx.x);
        skyDy.x -= round(skyDy.x);
        float skyBias = exp2(-.8);
        vec3 encoded = textureGrad(skyReflection, uvSky, skyDx * skyBias, skyDy * skyBias).rgb;
        vec3 source = encoded*encoded*encoded*5.835;
        float sky = smoothstep(-.024,.055,r.y);
        float intensity = max(.0, source.g-.37);
        vec3 live = vec3(.86,.94,1.12)*pow(intensity,1.5)*sky;
        ${
          glass
            ? 'outgoingLight = outgoingLight*.61 + live*.152;'
            : `
          float inkLight = dot(diffuseColor.rgb,vec3(.333));
          // A trace of diffuse and reflected ground light on the black
          // basecoat keeps its flanks legible below the horizon.
          float black = 1.-smoothstep(.0,.026,inkLight);
          outgoingLight += black * (.0026 + .012*min(.2,source.g));
          #ifdef USE_CLEARCOAT
            float gloss = clearcoat*clearcoat*(1.-smoothstep(.003,.44,inkLight));
            outgoingLight += live*.192*gloss;
          #endif
        `
        }
      }
      #include <opaque_fragment>
    `,
    );
}
scene.environmentIntensity = 0.68;
function studioTexture(shadow, dark = false) {
  const tile = document.createElement('canvas');
  tile.width = tile.height = 512;
  const ctx = tile.getContext('2d');
  const g = shadow
    ? ctx.createRadialGradient(256, 256, 0, 256, 256, 256)
    : ctx.createLinearGradient(0, 0, 0, 512);
  const stops = shadow
    ? [
        [0, '#080a0dff'],
        [0.46, '#101317ed'],
        [0.7, '#15171c93'],
        [0.82, '#1011152c'],
        [1, '#14141900'],
      ]
    : dark
      ? [
          [0, '#1b1c21'],
          [0.34, '#484d57'],
          [0.56, '#5b606b'],
          [0.76, '#33363d'],
          [1, '#1c1e23'],
        ]
      : [
          [0, '#f6f6f7'],
          [0.37, '#e5e6e8'],
          [0.57, '#d8dadd'],
          [1, '#f4f5f6'],
        ];
  for (const [p, col] of stops) g.addColorStop(p, col);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 512, 512);
  const texture = new T.CanvasTexture(tile);
  texture.colorSpace = T.SRGBColorSpace;
  return texture;
}
function setTheme(dark) {
  document.documentElement.dataset.theme = dark ? 'dark' : 'light';
  $('theme').setAttribute('aria-pressed', String(dark));
  $('theme').title = dark ? 'Switch to light mode' : 'Switch to dark mode';
  studioBackdrop?.dispose();
  studioBackdrop = studioTexture(false, dark);
  if (!street?.world.visible) scene.background = studioBackdrop;
}
setTheme(document.documentElement.dataset.theme === 'dark');
$('theme').onclick = () => {
  setTheme(document.documentElement.dataset.theme !== 'dark');
  draw();
  try {
    localStorage.setItem('boxster-theme', document.documentElement.dataset.theme);
  } catch {
    // The toggle still works if the browser blocks persistent storage.
  }
};
const shadowMap = studioTexture(true);
function shadow(x, z, w, d, opacity) {
  const plane = new T.Mesh(
    new T.PlaneGeometry(w, d),
    new T.MeshBasicMaterial({ map: shadowMap, transparent: true, opacity, depthWrite: false }),
  );
  plane.position.set(x, 0.001, z);
  plane.rotation.x = -Math.PI / 2;
  scene.add(plane);
}
const key = new T.DirectionalLight(0xfffaf3, 1.02);
key.position.set(-3, 6, 3);
scene.add(key);
const rim = new T.DirectionalLight(0xe6eeff, 0.85);
rim.position.set(2, 3, -4);
scene.add(rim);
// Only the roof moves relative to the lights. Cache a single shadow map
// between roof changes, including while orbiting or editing the wrap.
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = T.PCFSoftShadowMap;
renderer.shadowMap.autoUpdate = false;
renderer.shadowMap.needsUpdate = true;
key.castShadow = true;
key.shadow.mapSize.set(1536, 1536);
Object.assign(key.shadow.camera, {
  left: -2.34,
  right: 2.34,
  top: 2.5,
  bottom: -2,
  near: 4.4,
  far: 10.7,
});
key.shadow.camera.updateProjectionMatrix();
key.shadow.normalBias = 0.006;
key.shadow.bias = -0.00035;
// Keep paint islands distinct from the mirrors, arch lips and A pillars.
function panelCoordinates(pos, tile) {
  const maps = { tile };
  for (const mode of ['alpine', 'side', 'top']) {
    const uv = new T.BufferAttribute(new Float32Array(pos.count * 2), 2);
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i),
        y = pos.getY(i),
        z = pos.getZ(i);
      const flank = Math.max(0, 0.824 - Math.abs(z));
      const height =
        y +
        flank * 0.83 * T.MathUtils.smoothstep(y, 0.46, 0.7) +
        (0.816 - y) * (1 - T.MathUtils.smoothstep(Math.abs(z), 0, 0.55));
      if (mode === 'alpine')
        uv.setXY(i, 0.5 + x / 4.6, 0.5 + (Math.sign(z) * (Math.min(1.5, height) - 1.5)) / 3);
      if (mode === 'side') uv.setXY(i, z < -0.55 ? -x - 0.11 : x + 0.11, y - 0.47);
      if (mode === 'top') uv.setXY(i, z, x + 1.42);
    }
    maps[mode] = uv;
  }
  return maps;
}
const stripedPaint = racingMaterial(paint);
stripedPaint.color = paint.color;
const details = paint.clone(),
  panels = [];
// Photo links skip the two-million-triangle mesh, panel UV sets and
// 3D light probes. Build those once on the first request for a full orbit.
function ensureModel() {
  if (car) return;
  car = createBoxster(paint);
  scene.add(car);
  if (typeof daySky !== 'undefined' && daySky.naturalWidth) {
    const sky = new T.Texture(daySky);
    sky.wrapS = T.RepeatWrapping;
    sky.needsUpdate = true;
    skyReflection.value = sky;
    daylightReflection.value = 1;
  }
  daylight = studioEnvironment();
  scene.environment = daylight;

  shadow(0.05, 0, 6.35, 3.05, 0.52);
  shadow(0, 0, 5.48, 2.49, 0.95);
  for (const { x, track, tyreWidth } of car.userData.axles) {
    shadow(x, 0, 2.67, 2.576, 0.63);
    for (const s of [-1, 1]) {
      shadow(x, track * 0.5 * s, 0.88, tyreWidth * 1.85, 0.86);
      shadow(x, track * 0.5 * s, 0.5, tyreWidth * 1.68, 1);
    }
  }

  car.traverse((obj) => {
    if (!obj.isMesh || obj.material.transparent) return;
    obj.castShadow = true;
    obj.receiveShadow = true;
  });

  car.traverse((obj) => {
    if (obj.material !== paint) return;
    const geo = obj.geometry;
    if (!geo.userData.body) {
      obj.material = details;
      return;
    }
    const maps = panelCoordinates(geo.attributes.position, geo.attributes.uv);
    panels.push({ obj, geo, maps });
  });

  if (street) street.attachLamps(car.userData.lamps);
  if (nightMode) {
    street.environment ??= studioEnvironment(true);
    scene.environment = street.environment;
    daylightReflection.value = 0;
  }
  car.userData.lightsOn(nightMode);
  car.userData.setRoofOpen(roofOpen);
  renderer.shadowMap.needsUpdate = true;
  if (mapMode) dressPanels(mapMode);
}

let currentView = 'perspective',
  frame = 0;
let cameraEdited = false,
  previewReady = false;
let photoMode = false,
  nightMode = false,
  photoAngle = 'side',
  photos = null;
let cutout = false;
const zoomPhoto = photoControls();
if (matchMedia('(pointer: coarse)').matches) $('zoom-hint').textContent = 'Pinch to zoom';
const photoAngles = ['front', 'side', 'rear'];
const orbitHint = canvas.getAttribute('aria-label');
const views = {
  perspective: [-1, 0.58, 1.58],
  front: [-1, 0.15, 0],
  side: [0.257, 0.235, 1],
  rear: [1, 0.15, 0],
  top: [0, 1, 0.0001],
  cabin: [1.18, 1.78, 0.94],
};
let roofOpen = false;
function setRoof(open) {
  roofOpen = open;
  car?.userData.setRoofOpen(open);
  renderer.shadowMap.needsUpdate = true;
  $('roof').setAttribute('aria-pressed', open);
  $('roof').querySelector('span').textContent = open ? 'Raise roof' : 'Lower roof';
  $('roof').title = $('roof').querySelector('span').textContent;
  $('roof').setAttribute('aria-label', $('roof').title);
  draw();
}
$('roof').onclick = () => {
  if (roofOpen && currentView === 'cabin') showView('perspective');
  setRoof(!roofOpen);
  syncLink(active);
};
function renderPreview(exporting = false) {
  if (photoMode) photos?.draw(photoAngle, nightMode, scene.background, cutout, exporting);
  else {
    ensureModel();
    if (nightMode) street.update(camera);
    renderer.render(scene, camera);
  }
}
function draw() {
  // Wait for the requested design and mode. In particular, opening a photo
  // link should never compile the 3D model's shaders or upload its geometry.
  if (previewReady && !frame)
    frame = requestAnimationFrame(() => {
      frame = 0;
      if (controls.autoRotate) controls.update();
      renderPreview();
      if (controls.autoRotate) draw();
    });
}
function mark(selector, target) {
  document.querySelectorAll(selector).forEach((btn) => btn.setAttribute('aria-pressed', btn === target));
}
function spin(value) {
  if (value) cameraEdited = true;
  controls.autoRotate = value;
  $('spin').setAttribute('aria-pressed', value);
  draw();
}
function markView() {
  mark(
    '#views [data-view]',
    document.querySelector('[data-view="' + (photoMode ? photoAngle : currentView) + '"]'),
  );
}
let requestedPhoto = 0;
const photoError = 'Couldn’t load that photo. Select Photo to try again.';
async function preview(photo, angle = photoAngle, updateAddress = true, initialTilt = null) {
  const token = ++requestedPhoto;
  spin(false);
  photoMode = photo;
  zoomPhoto.reset(initialTilt);
  if (photo && photoAngles.includes(angle)) photoAngle = angle;
  $('stage').classList.toggle('photos', photo);
  $('stage').setAttribute('aria-label', photo ? 'Photo preview' : '3D preview');
  canvas.setAttribute(
    'aria-label',
    photo
      ? 'Boxster ' +
          photoAngle +
          ' photo. Drag or use Shift and the arrow keys to tilt. Left and right change view. Click, pinch or use plus and minus to zoom. Press 0 to fit.'
      : orbitHint,
  );
  mark('.preview-mode button', photo ? $('photo') : $('three'));
  controls.enabled = !photo;
  $('save').title =
    photo && cutout ? 'Save the whole car as a transparent PNG' : 'Save this view as a PNG';
  markView();
  if (!photo) showView(photoAngle);
  if (updateAddress) syncLink(active);
  $('notice').hidden = !photo;
  $('save').disabled = photo;
  if (!photo) return;
  if ($('error').textContent === photoError) $('error').textContent = '';
  $('notice').textContent = 'Preparing photo…';
  try {
    photos ??= createPhotoView();
    await photos.load(photoAngle);
    if (token !== requestedPhoto) return;
    $('notice').hidden = true;
    $('save').disabled = false;
    draw();
  } catch (error) {
    if (token !== requestedPhoto) return;
    preview(false);
    $('error').textContent = photoError;
    console.error(error);
  }
}
function setNight(on, updateAddress = true) {
  if (on && !street) {
    street = streetScene();
    if (car) street.attachLamps(car.userData.lamps);
    scene.add(street.world, street.lights);
  }
  if (street) {
    if (car && on) street.environment ??= studioEnvironment(true);
    street.lights.visible = street.world.visible = on;
    scene.environment = on ? street.environment : daylight;
    scene.background = on ? null : studioBackdrop;
    scene.environmentIntensity = on ? 0.56 : 0.68;
    streetExposure.value = on ? 0.115 : 1;
    daylightReflection.value = !on && skyReflection.value ? 1 : 0;
    key.color.set(on ? 0xffbd79 : 0xfffaf3);
    key.intensity = on ? 0.56 : 1.02;
    rim.color.set(on ? 0x80baff : 0xe6eeff);
    rim.intensity = on ? 0.62 : 0.85;
    car?.userData.lightsOn(on);
    renderer.shadowMap.needsUpdate = true;
  }
  const reframe =
    nightMode !== on &&
    !cameraEdited &&
    !controls.autoRotate &&
    !photoMode &&
    currentView === 'perspective';
  nightMode = on;
  if (reframe) showView('perspective');
  $('night').setAttribute('aria-pressed', on);
  $('stage').classList.toggle('night', on);
  if (updateAddress) syncLink(active);
  draw();
}
function setCutout(on, updateAddress = true) {
  cutout = on;
  $('stage').classList.toggle('cutout', on);
  $('cutout').setAttribute('aria-pressed', on);
  $('save').title =
    photoMode && on ? 'Save the whole car as a transparent PNG' : 'Save this view as a PNG';
  if (updateAddress) syncLink(active);
  draw();
}
$('cutout').onclick = () => setCutout(!cutout);
$('night').onclick = () => setNight(!nightMode);
$('three').onclick = () => {
  if (photoMode) preview(false);
};
$('photo').onclick = () => {
  if (!photoMode) preview(true, photoAngle);
};
function showView(name, keepDirection = false) {
  currentView = name;
  if (!keepDirection) cameraEdited = false;
  const direction = keepDirection
    ? camera.position.clone().sub(controls.target)
    : new T.Vector3(...(nightMode && name === 'perspective' ? [-1, 0.14, 1.58] : views[name]));
  const cabin = name === 'cabin';
  if (cabin) setRoof(true);
  camera.clearViewOffset();
  let distance;
  if (name === 'side') {
    // Pinhole fit to the 1774 × 887 cutout using the wheel centres, sills,
    // window edges and silhouette. Preserve the orbit pivot on the vehicle.
    const frame = photoFrame(name, 2);
    controls.target.set(0.132, 0.558, 0);
    distance = 5.89;
    camera.fov = T.MathUtils.radToDeg(2 * Math.atan(443.5 / (2399 * frame.y)));
    camera.setViewOffset(camera.aspect, 1, 0, frame.lift / 2, camera.aspect, 1);
  } else {
    controls.target.set(cabin ? 0.061 : 0, cabin ? 0.82 : 0.62, 0);
    const width = cabin ? 2.18 : name === 'front' || name === 'rear' ? 3.76 : 5.15;
    const height = cabin ? 1.65 : name === 'top' ? 6.16 : 3.92;
    // Looking down the length of the car needs extra space for the near bumper.
    camera.fov = 29;
    camera.updateProjectionMatrix();
    distance =
      Math.max(width / camera.aspect, height) / (2 * Math.tan(T.MathUtils.degToRad(camera.fov / 2)));
  }
  camera.position.copy(controls.target).addScaledVector(direction.normalize(), distance);
  controls.minDistance = cabin ? 1.04 : 1.6;
  controls.maxDistance = Math.max(16, distance * 2);
  controls.update();
  markView();
  draw();
}
new ResizeObserver(() => {
  const w = canvas.clientWidth,
    h = canvas.clientHeight;
  if (!w || !h) return;
  camera.aspect = w / h;
  camera.updateProjectionMatrix();
  sizePreview(w, h);
  showView(currentView, camera.position.length() > 0);
}).observe($('stage'));
controls.addEventListener('change', draw);
controls.addEventListener('start', () => {
  cameraEdited = true;
  spin(false);
});
for (const btn of document.querySelectorAll('#views [data-view]'))
  btn.onclick = () => {
    if (photoMode) return preview(true, btn.dataset.view);
    spin(false);
    if (photoAngles.includes(btn.dataset.view)) photoAngle = btn.dataset.view;
    showView(btn.dataset.view);
    syncLink(active);
  };
$('spin').onclick = () => spin(!controls.autoRotate);
function expand() {
  const full = document.querySelector('main').classList.toggle('full');
  $('expand').setAttribute('aria-pressed', full);
  $('expand').title = full ? 'Exit expanded preview' : 'Expand preview';
  $('expand').setAttribute('aria-label', $('expand').title);
}
$('expand').onclick = expand;
window.addEventListener('keydown', (event) => {
  if (event.key === 'Escape' && document.querySelector('.full')) expand();
});
canvas.onkeydown = (e) => {
  if (photoMode) {
    if (zoomPhoto.key(e)) return;
    if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') {
      e.preventDefault();
      const i = photoAngles.indexOf(photoAngle) + (e.key === 'ArrowLeft' ? -1 : 1);
      preview(true, photoAngles[(i + photoAngles.length) % photoAngles.length]);
    }
    return;
  }
  const dir = new T.Spherical().setFromVector3(camera.position.clone().sub(controls.target));
  switch (e.key) {
    case 'ArrowLeft':
      dir.theta -= 0.12;
      break;
    case 'ArrowRight':
      dir.theta += 0.12;
      break;
    case 'ArrowUp':
      dir.phi -= 0.1;
      break;
    case 'ArrowDown':
      dir.phi += 0.1;
      break;
    case '+':
    case '=':
      dir.radius *= 0.9;
      break;
    case '-':
      dir.radius *= 1.1;
      break;
    default:
      return;
  }
  e.preventDefault();
  spin(false);
  cameraEdited = true;
  camera.position.setFromSpherical(dir.makeSafe()).add(controls.target);
  controls.update();
};

// Wrap controls
let custom = null,
  art = null,
  active = 'white';
const palette = [
  '#000000',
  '#f5f5f4',
  '#a5aab0',
  '#52565e',
  '#19191a',
  '#b7ac93',
  '#754131',
  '#c31b26',
  '#f86625',
  '#f2c125',
  '#2c654d',
  '#238cad',
  '#214999',
  '#744884',
];
function colour(value) {
  $('tint').value = value;
  document.querySelector('.picker span').textContent = value.toUpperCase();
  for (const btn of $('swatches').children) btn.setAttribute('aria-pressed', btn.title === value);
  if (active === 'upload') custom.base = value;
  paint.color.set(value);
  details.color.set(value);
  draw();
}
palette.forEach((hex) => {
  const button = document.createElement('button');
  button.title = hex;
  button.setAttribute('aria-label', 'Paint ' + hex);
  button.style.background = hex;
  button.onclick = () => {
    colour(hex);
    syncLink(active);
  };
  $('swatches').append(button);
});
$('tint').oninput = (e) => colour(e.target.value);
$('tint').onchange = () => syncLink(active);
let selectedFinish = 'gloss';
function finish(btn) {
  selectedFinish = btn.textContent.trim().toLowerCase();
  mark('#finishes button', btn);
  const [roughness, clearcoat] = { Gloss: [0.21, 0.62], Satin: [0.46, 0.21], Matte: [0.87, 0] }[
    btn.textContent.trim()
  ];
  for (const mat of [paint, details, stripedPaint]) {
    mat.roughness = roughness;
    mat.clearcoat = clearcoat;
    mat.needsUpdate = true;
  }
  draw();
}
for (const btn of $('finishes').children)
  btn.onclick = () => {
    finish(btn);
    syncLink(active);
  };
// Limit the number of texels as well as the longest edge. Canvas pixels,
// GPU storage and mip levels all coexist during an upload.
const smallDevice = navigator.deviceMemory <= 4 || /iPhone|iPad/.test(navigator.userAgent);
const textureLimit = Math.min(renderer.capabilities.maxTextureSize, smallDevice ? 4864 : 8192);
const pixelLimit = smallDevice ? 16_000_000 : 44_000_000;
function texture(image) {
  const map = new T.CanvasTexture(image);
  map.colorSpace = T.SRGBColorSpace;
  map.anisotropy = renderer.capabilities.getMaxAnisotropy();
  return map;
}
function disposeWrap(map) {
  if (!map) return;
  map.dispose();
  map.image.width = map.image.height = 1;
}
let mapMode;
function dressPanels(mode) {
  for (const { obj, geo, maps } of panels) {
    obj.material = active === 'stripe' ? stripedPaint : paint;
    geo.setAttribute('uv', maps[mode]);
  }
  car.userData.setRaceTrim(active === 'stripe');
}
function applyMap(map, mode) {
  mapMode = mode;
  projection.value =
    mode === 'alpine' ? (active === 'white' ? 3 : 4) : mode === 'side' ? 1 : mode === 'top' ? 2 : 0;
  if (car) dressPanels(mode);
  paint.map = map;
  paint.needsUpdate = true;
  draw();
}
const designSlugs = {
  original: 'original',
  white: 'alpine-white',
  black: 'alpine-black',
  dusk: 'alpine-dusk',
  stripe: 'red-stripe',
};
function selectedDesign() {
  const value = new URL(location.href).searchParams.get('design');
  return (
    Object.keys(designSlugs).find((name) => designSlugs[name] === value || name === value) || 'white'
  );
}
function defaultPaint(name) {
  if (name === 'original' || name === 'stripe') return palette[0];
  return name === 'white' ? '#f4f4f6' : '#050505';
}
function linkForDesign(name) {
  const url = new URL(location.href);
  if (url.pathname.endsWith('/')) url.pathname += 'index.html';
  // Omit defaults, so existing single-design links retain their short form.
  const tint = $('tint').value;
  const settings = {
    design: designSlugs[name],
    mode: photoMode && 'photo',
    view: photoMode ? photoAngle : currentView !== 'perspective' && currentView,
    night: nightMode && '1',
    cutout: photoMode && cutout && '1',
    tilt: photoMode && zoomPhoto.tiltQuery(),
    roof: !photoMode && roofOpen && currentView !== 'cabin' && 'open',
    finish: selectedFinish !== 'gloss' && selectedFinish,
    colour: name !== 'upload' && tint !== defaultPaint(name) && tint.slice(1),
  };
  for (const [key, value] of Object.entries(settings)) {
    // Keep shared URLs stable regardless of which control was used first.
    url.searchParams.delete(key);
    if (value) url.searchParams.set(key, value);
  }
  return url;
}
const copyButton = $('copy-link');
const copyLabel = copyButton.querySelector('span');
let copyTimer;
copyButton.onclick = async () => {
  const url = linkForDesign(active);
  const link =
    location.protocol === 'file:'
      ? new URL('https://charliemorris56.github.io/WrapStudio/index.html' + url.search)
      : url;
  try {
    await navigator.clipboard.writeText(link.href);
    copyLabel.textContent = 'Copied';
    clearTimeout(copyTimer);
    copyTimer = setTimeout(() => (copyLabel.textContent = 'Copy link'), 1800);
  } catch {
    window.prompt('Copy this design link', link.href);
  }
};
function syncLink(name, updateAddress = true) {
  const url = linkForDesign(name);
  copyButton.hidden = name === 'upload';
  copyLabel.textContent = 'Copy link';
  document.querySelector('.guide').href = 'README.html' + url.search;
  // Some browsers restrict history changes on local files.
  if (updateAddress && url.href !== location.href) {
    try {
      history.replaceState(history.state, '', url);
    } catch (error) {
      if (location.protocol !== 'file:') throw error;
    }
  }
}
function design(name, updateAddress = true) {
  active = name;
  mark('#library button', document.querySelector('[data-wrap="' + name + '"]'));
  $('custom').hidden = !custom;
  $('choose').setAttribute('aria-pressed', name === 'upload');
  $('upload').querySelector('b').textContent = custom ? 'Replace image' : 'Upload image';
  $('error').textContent = '';
  if (art && art.userData.design !== name) {
    disposeWrap(art);
    art = null;
  }
  if (name === 'upload') {
    colour(custom.base);
    updateTexture();
  } else if (name === 'original' || name === 'stripe') {
    colour(defaultPaint(name));
    applyMap(null, 'tile');
  } else {
    colour(defaultPaint(name));
    if (!art) {
      art = texture(alpineWrap(name !== 'white', textureLimit, name === 'dusk'));
      art.userData.design = name;
    }
    applyMap(art, 'alpine');
  }
  syncLink(name, updateAddress);
}
function loadDesigns() {
  for (const btn of $('library').children) {
    const name = btn.dataset.wrap;
    btn.onclick = () => design(name);
    if (name === 'original') continue;
    const preview =
      name === 'stripe' ? stripePreview() : alpineWrap(name !== 'white', 260, name === 'dusk');
    btn.querySelector('i').style.background = 'center / cover url(' + preview.toDataURL() + ')';
  }
}
// Composite transparent artwork over the paint colour in linear space.
// Restrict decals to side panels or bonnet before applying image transforms.
const projection = { value: 0 };
// Both cameras sample the same print and use the same placement masks.
const samplePrint = `
  vec4 wrapLayer(sampler2D inkTexture, vec2 sampleUV, vec3 panelPosition, int projection) {
        vec4 layer=texture2D(inkTexture,sampleUV,-0.35);
        // Leave the sky transparent so the base paint remains adjustable.
        if(projection==3) layer.a*=1.-smoothstep(.77,1.,min(layer.r,min(layer.g,layer.b)));
        if(projection==4) {
          // Recover contrast lost when the fine linework is filtered for the
          // current screen size. Use the adjacent mip level to limit aliasing.
          vec3 localMean=texture2D(inkTexture,sampleUV,.85).rgb;
          layer.rgb=clamp(layer.rgb+.38*(layer.rgb-localMean),0.,1.);
          layer.a*=smoothstep(.0004,.0045,max(layer.r,max(layer.g,layer.b)));
        }
        if(projection==3 || projection==4){
          // Feather the edges of the side artwork where the flanks turn
          // under the bumpers or curl over into the bonnet and boot lid.
          vec3 p=abs(panelPosition);
          float corner=smoothstep(1.61,1.86,p.x);
          float lower=1.-smoothstep(.21,.29,p.y);
          float shoulder=smoothstep(.56,.66,p.y)*(1.-smoothstep(.56,.71,p.z));
          float outer=smoothstep(.45,.535,p.z);
          layer.a*=1.-corner*max(outer*shoulder,lower);
        }
        if(projection==1 || projection==2){
          if(any(lessThan(sampleUV,vec2(0.))) || any(greaterThan(sampleUV,vec2(1.)))) layer.a=0.;
          vec3 p=panelPosition;
          if(projection==1) layer.a*=smoothstep(.62,.75,abs(p.z));
          if(projection==2) layer.a*=smoothstep(.49,.57,p.y)*(1.-smoothstep(.46,.56,abs(p.z)))*step(p.x,-.81);
        }
    return layer;
  }
`;
paint.onBeforeCompile = (shader) => {
  shader.uniforms.projection = projection;
  shader.uniforms.streetExposure = streetExposure;
  shader.vertexShader =
    'varying vec3 panelPosition;\n' +
    shader.vertexShader.replace(
      '#include <begin_vertex>',
      '#include <begin_vertex>\npanelPosition = position;',
    );
  shader.fragmentShader =
    'varying vec3 panelPosition; uniform int projection; uniform float streetExposure;\n' +
    samplePrint +
    shader.fragmentShader
      .replace(
        '#include <map_fragment>',
        `
      #ifdef USE_MAP
        vec4 layer=wrapLayer(map,vMapUv,panelPosition,projection);
        diffuseColor.rgb=mix(diffuseColor.rgb,layer.rgb,layer.a);
      #endif
    `,
      )
      .replace(
        '#include <opaque_fragment>',
        `
      #ifdef USE_MAP
        if(projection==4) {
          // Keep snow, blossoms and lettering legible on shaded panels.
          // Reduce glare over the print while preserving the finish on black.
          float ink=smoothstep(.002,.095,max(layer.r,max(layer.g,layer.b)));
          vec3 printLight=diffuseColor.rgb*vec3(1.,.96,.96);
          outgoingLight=mix(outgoingLight,printLight,streetExposure*(.14+.44*ink));
        }
      #endif
      #include <opaque_fragment>
    `,
      );
  reflectSky(shader);
};
details.onBeforeCompile = (shader) => reflectSky(shader);
const sliders = [
  ['scale', 'Scale', 10, 400, 100, '%'],
  ['angle', 'Rotation', -180, 180, 0, '°'],
  ['across', 'Horizontal', -220, 220, 0, ' cm'],
  ['up', 'Vertical', -100, 100, 0, ' cm'],
];
for (const [id, label, min, max, value] of sliders) {
  const row = document.createElement('label');
  row.innerHTML = '<span class="row">' + label + '<output id="' + id + 'Value"></output></span>';
  const input = document.createElement('input');
  Object.assign(input, { type: 'range', min, max, value, id });
  input.oninput = updateTexture;
  row.append(input);
  $('sliders').append(row);
}
function updateTexture() {
  if (!custom) return;
  if (active !== 'upload') {
    design('upload');
    return;
  }
  const values = sliders.map(([id, , , , , unit]) => {
    const v = Number($(id).value);
    $(id + 'Value').textContent = v + unit;
    return v;
  });
  const [scale, angle, x, y] = values;
  const mode = $('mapping').value,
    repeat = mode === 'tile';
  const w = ({ side: 1.12, top: 0.86, tile: 0.85 }[mode] * scale) / 100;
  const h = (w * custom.image.height) / custom.image.width;
  const theta = (angle * Math.PI) / 180,
    c = Math.cos(theta),
    s = Math.sin(theta);
  custom.matrixAutoUpdate = false;
  custom.matrix.set(
    c / w,
    -s / w,
    0.5 - (x * c - y * s) / (100 * w),
    s / h,
    c / h,
    0.5 - (x * s + y * c) / (100 * h),
    0,
    0,
    1,
  );
  if (custom.wrapS !== (repeat ? T.RepeatWrapping : T.ClampToEdgeWrapping)) {
    custom.wrapS = custom.wrapT = repeat ? T.RepeatWrapping : T.ClampToEdgeWrapping;
    custom.needsUpdate = true;
  }
  if (paint.map !== custom || mapMode !== mode) applyMap(custom, mode);
  draw();
}
function resetPosition() {
  for (const [id, , , , initial] of sliders) $(id).value = initial;
}
$('mapping').onchange = () => {
  resetPosition();
  updateTexture();
};
let loading = 0;
async function upload(file) {
  if (!file) return;
  const token = ++loading;
  $('error').textContent = '';
  try {
    if (!['image/png', 'image/jpeg', 'image/webp'].includes(file.type)) throw Error();
    const image = await createImageBitmap(file);
    if (token !== loading) {
      image.close();
      return;
    }
    const ratio = Math.min(
      1,
      textureLimit / Math.max(image.width, image.height),
      Math.sqrt(pixelLimit / (image.width * image.height)),
    );
    const buffer = document.createElement('canvas');
    buffer.width = Math.max(1, Math.round(image.width * ratio));
    buffer.height = Math.max(1, Math.round(image.height * ratio));
    const ctx = buffer.getContext('2d');
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(image, 0, 0, buffer.width, buffer.height);
    image.close();
    disposeWrap(custom);
    custom = texture(buffer);
    custom.base = $('tint').value;
    $('choose').textContent = file.name;
    $('mapping').value = 'tile';
    resetPosition();
    design('upload');
    if (innerWidth > 850 && innerHeight > 520) $('sliders').scrollIntoView({ block: 'nearest' });
    else
      window.scrollTo(
        0,
        window.scrollY + $('custom').getBoundingClientRect().top - $('stage').offsetHeight - 12,
      );
  } catch {
    $('error').textContent = 'Couldn’t open that image. Try a PNG, JPG or WebP file.';
  }
}
$('upload').onclick = () => $('file').click();
$('file').onchange = (e) => {
  upload(e.target.files[0]);
  e.target.value = '';
};
document.addEventListener('dragover', (e) => {
  e.preventDefault();
  $('upload').classList.add('drag');
});
document.addEventListener('dragleave', (e) => {
  if (!e.relatedTarget) $('upload').classList.remove('drag');
});
document.addEventListener('drop', (e) => {
  e.preventDefault();
  $('upload').classList.remove('drag');
  upload(e.dataTransfer.files[0]);
});
$('choose').onclick = () => design('upload');
function clearCustom() {
  loading++;
  disposeWrap(custom);
  custom = null;
  $('custom').hidden = true;
  $('upload').querySelector('b').textContent = 'Upload image';
}
$('remove').onclick = () => {
  clearCustom();
  if (active === 'upload') design('original');
};
$('reset').onclick = () => {
  clearCustom();
  preview(false, 'side', false);
  photoAngle = 'side';
  setCutout(false, false);
  setNight(false, false);
  setRoof(false);
  finish($('finishes').firstElementChild);
  spin(false);
  showView('perspective');
  design('white');
  document.querySelector('aside').scrollTop = 0;
  window.scrollTo(0, 0);
};
$('save').onclick = () => {
  const w = canvas.clientWidth,
    h = canvas.clientHeight;
  const pixels = Math.min(3200, renderer.capabilities.maxTextureSize);
  const angle = photoMode ? '-photo-' + photoAngle : roofOpen ? '-open' : '';
  const transparent = photoMode && cutout;
  const filename =
    'boxster-' + active + angle + (nightMode ? '-night' : '') + (transparent ? '-cutout' : '') + '.png';
  try {
    if (transparent)
      renderer.setDrawingBufferSize(pixels, photoAngle === 'side' ? pixels / 2 : pixels, 1);
    else renderer.setDrawingBufferSize(w, h, pixels / Math.max(w, h));
    renderPreview(true);
    canvas.toBlob((blob) => {
      if (!blob) {
        $('error').textContent = 'Unable to save this preview.';
        return;
      }
      const link = document.createElement('a');
      link.download = filename;
      link.href = URL.createObjectURL(blob);
      link.click();
      setTimeout(() => URL.revokeObjectURL(link.href), 30000);
    });
  } finally {
    sizePreview(w, h);
    draw();
  }
};
window.addEventListener('load', () => {
  const query = new URLSearchParams(location.search);
  const photo = query.get('mode') === 'photo';
  const angle = query.get('view');
  photoMode = photo;
  if (!photo) ensureModel();
  if (photo && photoAngles.includes(angle)) photoAngle = angle;
  if (photo && query.get('cutout') === '1') setCutout(true, false);
  if (query.get('night') === '1') setNight(true, false);
  if (Object.values(alpineImages).every((image) => image.naturalWidth)) {
    loadDesigns();
    design(selectedDesign(), false);
  } else {
    design('original');
    $('error').textContent = 'Alpine images could not be loaded. Reload the page to retry.';
  }
  const tint = query.get('colour');
  if (/^[0-9a-f]{6}$/i.test(tint)) colour('#' + tint);
  const surface = [...$('finishes').children].find(
    (btn) => btn.textContent.trim().toLowerCase() === query.get('finish'),
  );
  if (surface) finish(surface);
  if (!photo) {
    if (query.get('roof') === 'open') setRoof(true);
    if (Object.hasOwn(views, angle)) {
      showView(angle);
      if (photoAngles.includes(angle)) photoAngle = angle;
    }
  }
  previewReady = true;
  $('notice').hidden = true;
  if (photo) preview(true, photoAngle, false, query.get('tilt'));
  else draw();
  syncLink(active, query.has('design'));
});
