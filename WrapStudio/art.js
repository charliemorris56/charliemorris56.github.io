// Begin decoding alongside the 3D model. The stripes and lettering
// are drawn directly at the output resolution, separately from the illustrations.
const alpineImages = {};
for (const [key, src] of Object.entries(alpineSources)) {
  const image = new Image();
  image.src = src;
  alpineImages[key] = image;
}
// A continuous, gently forward-raked outline avoids desktop font substitutions.
// Each letter has its own counter and square ends, as on the reference sills.
const sillLettering = new Path2D(
  [
    'M0 56V0H78Q91 0 91 13V20Q91 34 78 34H10V56Z M10 9V25H76Q81 25 81 20V14Q81 9 76 9Z',
    'M118 0H185Q198 0 198 13V43Q198 56 185 56H118Q105 56 105 43V13Q105 0 118 0Z M121 9Q115 9 115 15V41Q115 47 121 47H182Q188 47 188 41V15Q188 9 182 9Z',
    'M212 56V0H290Q303 0 303 13V20Q303 33 290 33H279L306 56H291L265 33H222V56Z M222 9V24H288Q293 24 293 19V14Q293 9 288 9Z',
    'M318 56V47H393Q399 47 399 42V38Q399 33 393 33H331Q318 33 318 20V13Q318 0 331 0H407V9H334Q328 9 328 14V19Q328 24 334 24H396Q409 24 409 37V43Q409 56 396 56Z',
    'M514 0V9H439Q433 9 433 15V41Q433 47 439 47H514V56H436Q423 56 423 43V13Q423 0 436 0Z',
    'M528 56V0H538V23H609V0H619V56H609V32H538V56Z',
    'M635 56V0H722V9H645V23H716V32H645V47H722V56Z',
  ].join(' '),
);

// Dusk uses the existing ink strokes so the scenery stays aligned with the
// black edition. Map shadows to indigo, midtones to blue, and snow to warm light.
const duskPlates = new WeakMap();
function duskInks(source) {
  if (duskPlates.has(source)) return duskPlates.get(source);
  const plate = document.createElement('canvas');
  plate.width = source.width;
  plate.height = source.height;
  const ctx = plate.getContext('2d');
  ctx.drawImage(source, 0, 0);
  const pixels = ctx.getImageData(0, 0, plate.width, plate.height);
  function gradient(stops) {
    return Array.from({ length: 256 }, (_, v) => {
      const p = (v * (stops.length - 1)) / 255,
        j = Math.min(stops.length - 2, Math.floor(p));
      return stops[j].map((c, k) => c + (stops[j + 1][k] - c) * (p - j));
    });
  }
  const shade = gradient([
    [0, 0, 0],
    [12, 25, 71],
    [10, 53, 151],
    [9, 102, 193],
    [0, 157, 219],
    [24, 188, 231],
    [65, 210, 240],
    [114, 223, 244],
    [198, 244, 255],
  ]);
  const sunset = gradient([
    [0, 0, 0],
    [43, 15, 67],
    [80, 27, 97],
    [146, 33, 98],
    [224, 73, 84],
    [255, 119, 90],
    [255, 156, 78],
    [255, 196, 106],
    [255, 239, 183],
  ]);
  const panorama = source === alpineImages.black;
  const data = pixels.data;
  // The two end prints share a sheet. Localise the warmth to the peaks
  // nearest each sun and leave the shaded forest in cool blue light.
  for (let y = 0; y < plate.height; y++) {
    const v = panorama ? y / plate.height : (2 * y) / plate.height - 1;
    const falloff = ((v - (panorama ? 0.34 : 0.2)) / (panorama ? 0.42 : 0.71)) ** 2;
    for (let x = 0; x < plate.width; x++) {
      const i = 4 * (y * plate.width + x);
      const distance = (x / plate.width - (panorama ? 0.584 : 0.473)) / (panorama ? 0.209 : 0.51);
      const warm = Math.max(0, Math.min(1, 1.28 - distance * distance - falloff));
      const tone = data[i + 1],
        scarlet = Math.max(0, data[i] - tone);
      const cool = shade[tone],
        gold = sunset[tone];
      data[i] = cool[0] + (gold[0] - cool[0]) * warm + scarlet * 1.19;
      data[i + 1] = cool[1] + (gold[1] - cool[1]) * warm + scarlet * 0.084;
      data[i + 2] = cool[2] + (gold[2] - cool[2]) * warm + scarlet * 0.166;
    }
  }
  ctx.putImageData(pixels, 0, 0);
  duskPlates.set(source, plate);
  return plate;
}

// Sample the actual brush marks across the side sun above the mountain.
// Feather the top and bottom of the wisps into the red disc.
function sunClouds(c, side, rx, ry) {
  const marks = document.createElement('canvas');
  marks.width = 256;
  marks.height = 58;
  const ctx = marks.getContext('2d');
  ctx.drawImage(side, 1157, 176, 228, 58, 0, 0, 256, 58);
  const fade = ctx.createLinearGradient(0, 0, 0, 58);
  for (const [t, col] of [
    [0, 'transparent'],
    [0.14, 'black'],
    [0.83, 'black'],
    [1, 'transparent'],
  ])
    fade.addColorStop(t, col);
  ctx.globalCompositeOperation = 'destination-in';
  ctx.fillStyle = fade;
  ctx.fillRect(0, 0, 256, 58);
  c.clip();
  c.globalCompositeOperation = 'source-over';
  c.globalAlpha = 0.91;
  c.drawImage(marks, 368 - rx, 84 - ry * 0.77, 2 * rx, ry * 0.58);
  c.globalAlpha = 0.62;
  c.drawImage(marks, 40, 3, 190, 25, 368 - rx, 84 - ry * 0.08, 2 * rx, ry * 0.23);
}

function alpineWrap(dark, width = 260, dusk = false) {
  const thumbnail = width === 260;
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = thumbnail ? 190 : Math.round((width * 3000) / 4600);
  const c = canvas.getContext('2d');
  c.imageSmoothingQuality = 'high';
  if (thumbnail) {
    c.scale(width / 1180, canvas.height / 800);
    c.translate(-1640, -2090);
  } else c.scale(width / 4600, canvas.height / 3000);

  const side = dusk ? duskInks(alpineImages.black) : dark ? alpineImages.black : alpineImages.white;
  const base = dark ? '#000' : '#fff';
  const red = dusk ? '#ff2e37' : '#df051b',
    ink = '#0c0c10';
  c.fillStyle = base;
  c.fillRect(0, 0, 4600, 3000);
  function shape(points, colour) {
    c.fillStyle = colour;
    c.beginPath();
    points.forEach(([x, y], index) => (index ? c.lineTo(x, y) : c.moveTo(x, y)));
    c.closePath();
    c.fill();
  }

  // Fit the full panorama across the flanks. Keep the snowboarder and sun
  // near their original proportions and extend the forest over each wing.
  function flank() {
    const stops = [
      [0, -1930],
      [730, dark ? -601 : -550],
      [1510, 340],
      [1850, 1150],
      [2172, 1960],
    ];
    const top = -917,
      height = 738;
    for (let i = 1; i < stops.length; i++) {
      const [left, x] = stops[i - 1],
        [right, end] = stops[i];
      // Overlap a fraction of a pixel to avoid hairlines between crops.
      c.drawImage(side, left, 0, right - left, side.height, x, top, end - x + 0.6, height);
    }
    // Feather into the paint where the panels turn under the lamps.
    const fade = c.createLinearGradient(-1930, 0, 1960, 0);
    fade.addColorStop(0, base);
    fade.addColorStop(0.04, dark ? '#0000' : '#fff0');
    fade.addColorStop(0.96, dark ? '#0000' : '#fff0');
    // Finish the fade over solid paint before the last crop. Cover the extra
    // pixel of overlap too, so it cannot print a line below the tail lights.
    fade.addColorStop(0.998, base);
    fade.addColorStop(1, base);
    c.fillStyle = fade;
    c.fillRect(-1930, top, 3894, height);
  }

  function forest(x, w, h, bottom = 208) {
    const img = dusk ? duskInks(alpineImages.trees) : alpineImages.trees,
      half = img.height / 2;
    c.save();
    c.globalCompositeOperation = dark ? 'screen' : 'multiply';
    c.drawImage(img, 0, (dark ? half : 0) + 5, img.width, half - 10, x - w / 2, -bottom - h, w, h);
    c.restore();
  }

  function rocker(flip) {
    for (const mirror of [1, -1]) {
      c.save();
      c.scale(mirror, 1);
      shape(
        [
          [-1, -124],
          [-1, -249],
          [700, -258],
          [1300, -295],
          [1960, -370],
          [1800, -140],
        ],
        base,
      );
      shape(
        [
          [-1, -132],
          [-1, -241],
          [800, -253],
          [1730, -322],
          [1930, -355],
          [1760, -145],
        ],
        ink,
      );
      shape(
        [
          [358, -201],
          [396, -224],
          [785, -235],
          [726, -214],
        ],
        red,
      );
      shape(
        [
          [358, -170],
          [395, -189],
          [725, -204],
          [650, -184],
        ],
        red,
      );
      shape(
        [
          [391, -131],
          [510, -158],
          [830, -178],
          [691, -146],
        ],
        red,
      );
      shape(
        [
          [1290, -167],
          [1610, -280],
          [1944, -424],
          [1781, -312],
          [1862, -331],
          [1690, -267],
        ],
        red,
      );
      shape(
        [
          [1276, -127],
          [1660, -227],
          [1960, -361],
          [1805, -235],
          [1935, -256],
          [1720, -149],
        ],
        base,
      );
      shape(
        [
          [610, -235],
          [890, -347],
          [1020, -379],
          [752, -265],
        ],
        red,
      );
      shape(
        [
          [1510, -483],
          [1802, -369],
          [1710, -428],
          [1956, -332],
          [1762, -365],
        ],
        red,
      );
      c.restore();
    }
    // Align to the flat section just above the sill return. The texture on
    // the far door is flipped a second time so both sides read left to right.
    c.save();
    c.translate(0, -232);
    c.scale(flip ? -0.84 : 0.84, 0.91);
    c.transform(1, 0, -0.28, 1, -352, 0);
    c.fillStyle = '#fff';
    c.fill(sillLettering, 'evenodd');
    c.restore();
  }
  // Coordinates below are millimetres, with zero at the lower edge of the car.
  for (const flip of [false, true]) {
    c.save();
    if (flip) {
      c.translate(0, 3000);
      c.scale(1, -1);
    }
    c.translate(2300, 3000);
    flank();
    // The dark illustration already contains a detailed forest. Avoid
    // screening a second white treeline over the shadows between the pines.
    if (!dark) {
      forest(-710, 779, 384);
      forest(-400, 546, 137);
      forest(410, 731, 284);
      forest(70, 682, 143);
    }
    forest(-1748, 543, 247, 298);
    forest(1700, 588, 247, 274);
    rocker(flip);
    c.restore();
    if (thumbnail) return canvas;
  }
  const sheet = dusk ? duskInks(alpineImages.hood) : alpineImages.hood;
  const half = sheet.height / 2;
  // Both mountain illustrations share this skyline. Clip the sun to the sky
  // so snow and rock keep their original colours on either base paint.
  const ridge = new Path2D(
    'M 255 -80 H 480 V 123 L 474 127 456 128 450 122 447 122 438 114 429 109 ' +
      '426 104 417 95 405 93 399 89 396 89 390 83 378 74 369 75 360 73 354 70 ' +
      '348 69 333 61 330 61 318 72 312 76 309 82 306 83 297 92 291 95 288 99 ' +
      '285 99 279 104 267 106 258 105 255 107 Z',
  );
  for (const end of [-1, 1]) {
    c.save();
    // Leave room for the sun below the centre brake light on the boot.
    c.translate(2300 + (end < 0 ? -1430 : 1620), 1500);
    c.rotate((-end * Math.PI) / 2);
    const w = end < 0 ? 1160 : 980;
    const h = end < 0 ? 865 : 615;
    c.drawImage(sheet, 0, (dark ? half : 0) + 5, sheet.width, half - 10, -w / 2, -h / 2, w, h);
    c.save();
    c.translate(-w / 2, -h / 2);
    c.scale(w / 780, h / 384);
    c.translate(0, -3);
    c.clip(ridge);
    // The deck UVs compress the transverse axis to 83% of its physical width.
    const radius = end < 0 ? 194 : 153;
    c.globalCompositeOperation = dark ? 'screen' : 'multiply';
    c.fillStyle = red;
    c.beginPath();
    const rx = (radius * 0.83 * 780) / w,
      ry = (radius * 384) / h;
    c.ellipse(368, 84, rx, ry, 0, 0, 2 * Math.PI);
    c.fill();
    sunClouds(c, side, rx, ry);
    c.restore();
    c.restore();
  }
  return canvas;
}
