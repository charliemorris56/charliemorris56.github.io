'use strict';
const $ = (id) => document.getElementById(id);
const T = THREE;
const scene = new T.Scene();
const camera = new T.PerspectiveCamera(29, 1, 0.04, 50);
const canvas = $('scene');
let renderer;
try {
  renderer = new T.WebGLRenderer({ canvas, antialias: true });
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
const paint = new T.MeshPhysicalMaterial({
  side: T.DoubleSide,
  metalness: 0.18,
  roughness: 0.22,
  clearcoat: 0.62,
  clearcoatRoughness: 0.13,
});
const car = createBoxster(paint);
scene.add(car);

// Procedural studio lighting. The soft boxes are visible as reflections
// in the glass and paint without loading an external HDR panorama.
function studioEnvironment() {
  const w = 1024,
    h = 512,
    data = new Float32Array(w * h * 4);
  const softbox = (x, y) => Math.exp(-(x ** 6 + y ** 4));
  for (let j = 0; j < h; j++)
    for (let i = 0; i < w; i++) {
      const u = i / w,
        v = j / h;
      let l =
        0.032 +
        0.28 * (1 - T.MathUtils.smoothstep(v, 0.23, 0.47)) +
        0.66 * T.MathUtils.smoothstep(v, 0.51, 0.82);
      l += 1.5 * softbox((((u * 4) % 1) - 0.45) / 0.38, (v - 0.586) / 0.026);
      l += 4.4 * softbox((((u * 3 + 0.27) % 1) - 0.38) / 0.33, (v - 0.73) / 0.067);
      l += 2.1 * softbox((((u * 5 + 0.21) % 1) - 0.15) / 0.045, (v - 0.54) / 0.138);
      data.set([l * 0.96, l, l * 1.07, 1], 4 * (j * w + i));
    }
  const env = new T.DataTexture(data, w, h, T.RGBAFormat, T.FloatType);
  env.mapping = T.EquirectangularReflectionMapping;
  env.needsUpdate = true;
  return env;
}
scene.environment = studioEnvironment();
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
  scene.background?.dispose();
  scene.background = studioTexture(false, dark);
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
shadow(0.05, 0, 6.9, 3.05, 0.6);
shadow(0, 0, 5.37, 2.45, 0.97);
for (const { x, track, tyreWidth } of car.userData.axles)
  for (const s of [-1, 1]) shadow(x, track * 0.5 * s, 0.79, tyreWidth * 2, 0.98);
const key = new T.DirectionalLight(0xfffaf3, 1.02);
key.position.set(-3, 6, 3);
scene.add(key);
const rim = new T.DirectionalLight(0xe6eeff, 0.85);
rim.position.set(2, 3, -4);
scene.add(rim);

// Keep paint islands distinct from the mirrors, arch lips and A pillars.
const details = paint.clone(),
  panels = [];
car.traverse((obj) => {
  if (obj.material !== paint) return;
  const geo = obj.geometry;
  if (!geo.userData.body) {
    obj.material = details;
    return;
  }
  const pos = geo.attributes.position;
  const maps = { tile: geo.attributes.uv };
  for (const mode of ['alpine', 'stripe', 'side', 'top']) {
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
      if (mode === 'alpine' || mode === 'stripe')
        uv.setXY(i, 0.5 + x / 4.6, 0.5 + (Math.sign(z) * (Math.min(1.5, height) - 1.5)) / 3);
      if (mode === 'side') uv.setXY(i, z < -0.55 ? -x - 0.11 : x + 0.11, y - 0.47);
      if (mode === 'top') uv.setXY(i, z, x + 1.42);
    }
    maps[mode] = uv;
  }
  panels.push({ geo, maps });
});

let currentView = 'perspective',
  frame = 0;
const views = {
  perspective: [-1, 0.58, 1.58],
  front: [-1, 0.15, 0],
  side: [0, 0.15, 1],
  rear: [1, 0.15, 0],
  top: [0, 1, 0.0001],
  cabin: [0.58, 1.22, 1],
};
let roofOpen = false;
function setRoof(open) {
  roofOpen = open;
  car.userData.setRoofOpen(open);
  $('roof').setAttribute('aria-pressed', open);
  $('roof').querySelector('span').textContent = open ? 'Raise roof' : 'Lower roof';
  draw();
}
$('roof').onclick = () => {
  if (roofOpen && currentView === 'cabin') showView('perspective');
  setRoof(!roofOpen);
};
function draw() {
  if (!frame)
    frame = requestAnimationFrame(() => {
      frame = 0;
      if (controls.autoRotate) controls.update();
      renderer.render(scene, camera);
      if (controls.autoRotate) draw();
    });
}
function mark(selector, target) {
  document.querySelectorAll(selector).forEach((btn) => btn.setAttribute('aria-pressed', btn === target));
}
function spin(value) {
  controls.autoRotate = value;
  $('spin').setAttribute('aria-pressed', value);
  draw();
}
function showView(name, keepDirection = false) {
  currentView = name;
  const direction = keepDirection
    ? camera.position.clone().sub(controls.target)
    : new T.Vector3(...views[name]);
  const cabin = name === 'cabin';
  if (cabin) setRoof(true);
  controls.target.set(cabin ? -0.066 : 0, cabin ? 0.82 : 0.62, 0);
  const width = cabin ? 2.42 : name === 'front' || name === 'rear' ? 3.76 : 5.15;
  const height = cabin ? 2.42 : name === 'top' ? 6.16 : 3.92;
  // Looking down the length of the car needs extra space for the near bumper.
  const distance =
    Math.max(width / camera.aspect, height) / (2 * Math.tan((camera.fov * Math.PI) / 360));
  camera.position.copy(controls.target).addScaledVector(direction.normalize(), distance);
  controls.minDistance = 1.6;
  controls.maxDistance = Math.max(16, distance * 2);
  controls.update();
  mark('#views button', document.querySelector('[data-view="' + name + '"]'));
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
controls.addEventListener('start', () => spin(false));
for (const btn of $('views').children)
  btn.onclick = () => {
    spin(false);
    showView(btn.dataset.view);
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
  button.onclick = () => colour(hex);
  $('swatches').append(button);
});
$('tint').oninput = (e) => colour(e.target.value);
function finish(btn) {
  mark('#finishes button', btn);
  const [roughness, clearcoat] = { Gloss: [0.21, 0.62], Satin: [0.46, 0.21], Matte: [0.87, 0] }[
    btn.textContent
  ];
  for (const mat of [paint, details]) {
    mat.roughness = roughness;
    mat.clearcoat = clearcoat;
    mat.needsUpdate = true;
  }
  draw();
}
for (const btn of $('finishes').children) btn.onclick = () => finish(btn);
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
function stripeWrap(width) {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  const thumbnail = width === 260;
  canvas.height = thumbnail ? 190 : Math.round((width * 3000) / 4600);
  const ctx = canvas.getContext('2d');
  if (thumbnail) {
    const gloss = ctx.createLinearGradient(0, 0, width, canvas.height);
    gloss.addColorStop(0, '#111216');
    gloss.addColorStop(0.5, '#33353b');
    gloss.addColorStop(1, '#08090b');
    ctx.fillStyle = gloss;
    ctx.fillRect(0, 0, width, canvas.height);
    ctx.strokeStyle = '#df1428';
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.moveTo(-12, 120);
    ctx.bezierCurveTo(50, 112, 140, 117, 278, 82);
    ctx.stroke();
    ctx.strokeStyle = '#fa4050';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(-12, 130);
    ctx.bezierCurveTo(60, 122, 154, 127, 278, 93);
    ctx.stroke();
    return canvas;
  }
  ctx.scale(width / 4600, canvas.height / 3000);
  ctx.translate(2300, 1500);
  for (const side of [-1, 1]) {
    ctx.save();
    ctx.scale(1, side);
    // Broad race livery chevrons sweep over the wings and door, tapering
    // toward each wheel to follow the Boxster's side profile.
    for (let i = 0; i < 6; i++) {
      const x = -1430 + i * 510;
      const top = 408 + i * 4;
      const bottom = 1110 - i * 56;
      ctx.beginPath();
      ctx.moveTo(x - 128, top + 82);
      ctx.lineTo(x - 42, top);
      ctx.lineTo(x + 146, (top + bottom) / 2);
      ctx.lineTo(x - 42, bottom);
      ctx.lineTo(x - 134, bottom - 73);
      ctx.lineTo(x + 6, (top + bottom) / 2);
      ctx.closePath();
      ctx.fillStyle = i % 2 ? '#e91a2d' : '#d20b20';
      ctx.fill();
      ctx.beginPath();
      ctx.moveTo(x - 61, top + 102);
      ctx.lineTo(x - 15, top + 61);
      ctx.lineTo(x + 104, (top + bottom) / 2);
      ctx.lineTo(x - 14, bottom - 58);
      ctx.lineTo(x - 65, bottom - 100);
      ctx.lineTo(x + 34, (top + bottom) / 2);
      ctx.closePath();
      ctx.fillStyle = '#101115';
      ctx.fill();
    }
    // Red rear-quarter sweep carries the motorsport colour into the bumper.
    ctx.beginPath();
    ctx.moveTo(1510, 710);
    ctx.lineTo(2220, 674);
    ctx.lineTo(2220, 1390);
    ctx.lineTo(2020, 1350);
    ctx.lineTo(1830, 1080);
    ctx.closePath();
    ctx.fillStyle = '#df1024';
    ctx.fill();
    // Hood stripes cross the bonnet and continue into the front fenders.
    if (side === -1) {
      for (const offset of [-180, 180]) {
        ctx.beginPath();
        ctx.moveTo(-2200, offset - 380);
        ctx.bezierCurveTo(-1900, offset - 330, -1420, offset - 240, -1050, offset - 65);
        ctx.lineTo(-1030, offset - 8);
        ctx.bezierCurveTo(-1440, offset - 180, -1900, offset - 265, -2200, offset - 300);
        ctx.closePath();
        ctx.fillStyle = '#e51a2d';
        ctx.fill();
      }
    }
    ctx.restore();
  }
  return canvas;
}
function disposeWrap(map) {
  if (!map) return;
  map.dispose();
  map.image.width = map.image.height = 1;
}
let mapMode;
function applyMap(map, mode) {
  mapMode = mode;
  projection.value =
    mode === 'alpine'
      ? active === 'white'
        ? 3
        : 4
      : mode === 'stripe'
        ? 5
        : mode === 'side'
          ? 1
          : mode === 'top'
            ? 2
            : 0;
  for (const panel of panels) panel.geo.setAttribute('uv', panel.maps[mode]);
  paint.map = map;
  paint.needsUpdate = true;
  draw();
}
function design(name) {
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
  } else if (name === 'original') {
    colour(palette[0]);
    applyMap(null, 'tile');
  } else {
    colour(name === 'white' ? '#f4f4f6' : '#050505');
    if (!art) {
      art = texture(
        name === 'stripe' ? stripeWrap(textureLimit) : alpineWrap(name === 'black', textureLimit),
      );
      art.userData.design = name;
    }
    applyMap(art, name === 'stripe' ? 'stripe' : 'alpine');
  }
}
function loadDesigns() {
  for (const btn of $('library').children) {
    const name = btn.dataset.wrap;
    btn.onclick = () => design(name);
    if (name === 'original') continue;
    const preview = name === 'stripe' ? stripeWrap(260) : alpineWrap(name === 'black');
    btn.firstChild.style.background = 'center / cover url(' + preview.toDataURL() + ')';
  }
}
// Composite transparent artwork over the paint colour in linear space.
// Restrict decals to side panels or bonnet before applying image transforms.
const projection = { value: 0 };
paint.onBeforeCompile = (shader) => {
  shader.uniforms.projection = projection;
  shader.vertexShader =
    'varying vec3 panelPosition;\n' +
    shader.vertexShader.replace(
      '#include <begin_vertex>',
      '#include <begin_vertex>\npanelPosition = position;',
    );
  shader.fragmentShader =
    'varying vec3 panelPosition; uniform int projection;\n' +
    shader.fragmentShader
      .replace(
        '#include <map_fragment>',
        `
      #ifdef USE_MAP
        vec4 layer=texture2D(map,vMapUv,-0.35);
        // Leave the sky transparent so the base paint remains adjustable.
        if(projection==3) layer.a*=1.-smoothstep(.77,1.,min(layer.r,min(layer.g,layer.b)));
        if(projection==4) {
          // Recover contrast lost when the fine linework is filtered for the
          // current screen size. Use the adjacent mip level to limit aliasing.
          vec3 localMean=texture2D(map,vMapUv,.85).rgb;
          layer.rgb=clamp(layer.rgb+.38*(layer.rgb-localMean),0.,1.);
          layer.a*=smoothstep(.0004,.0045,max(layer.r,max(layer.g,layer.b)));
        }
        if(projection==5) layer.a*=smoothstep(.0004,.0045,max(layer.r,max(layer.g,layer.b)));
        if(projection==5) {
          float side=abs(panelPosition.z);
          layer.a*=smoothstep(.60,.75,side);
          if(panelPosition.x < -1.4) layer.a*=smoothstep(.76,.88,side);
        }
        if(projection==1 || projection==2){
          if(any(lessThan(vMapUv,vec2(0.))) || any(greaterThan(vMapUv,vec2(1.)))) layer.a=0.;
          vec3 p=panelPosition;
          if(projection==1) layer.a*=smoothstep(.62,.75,abs(p.z));
          if(projection==2) layer.a*=smoothstep(.49,.57,p.y)*(1.-smoothstep(.46,.56,abs(p.z)))*step(p.x,-.81);
        }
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
          outgoingLight=mix(outgoingLight,printLight,.14+.44*ink);
        }
      #endif
      #include <opaque_fragment>
    `,
      );
};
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
  setRoof(false);
  design('white');
  finish($('finishes').firstElementChild);
  spin(false);
  showView('perspective');
  document.querySelector('aside').scrollTop = 0;
  window.scrollTo(0, 0);
};
$('save').onclick = () => {
  const w = canvas.clientWidth,
    h = canvas.clientHeight;
  const pixels = Math.min(3200, renderer.capabilities.maxTextureSize);
  const filename = 'boxster-' + active + (roofOpen ? '-open' : '') + '.png';
  try {
    renderer.setDrawingBufferSize(w, h, pixels / Math.max(w, h));
    renderer.render(scene, camera);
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
  if (Object.values(alpineImages).every((image) => image.naturalWidth)) {
    loadDesigns();
    design('white');
  } else {
    design('original');
    $('error').textContent = 'Alpine images could not be loaded. Reload the page to retry.';
  }
  $('notice').hidden = true;
});
