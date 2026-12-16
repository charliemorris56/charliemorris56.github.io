// Begin decoding alongside the 3D model. The stripes and lettering
// are drawn directly at the output resolution, separately from the illustrations.
const alpineImages = {};
for (const [key, src] of Object.entries(alpineSources)) {
  const image = new Image();
  image.src = src;
  alpineImages[key] = image;
}
function alpineWrap(dark, width = 260) {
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

  const side = dark ? alpineImages.black : alpineImages.white;
  const base = dark ? '#000' : '#fff';
  const red = '#df051b',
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
    fade.addColorStop(0.04, 'transparent');
    fade.addColorStop(0.96, 'transparent');
    fade.addColorStop(1, base);
    c.fillStyle = fade;
    c.fillRect(-1930, top, 3890, height);
  }

  function forest(x, w, h, bottom = 208) {
    const img = alpineImages.trees,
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
          [260, -201],
          [292, -218],
          [785, -235],
          [726, -214],
        ],
        red,
      );
      shape(
        [
          [260, -170],
          [292, -189],
          [725, -204],
          [650, -184],
        ],
        red,
      );
      shape(
        [
          [328, -131],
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
    // Keep the lettering readable on both doors.
    c.save();
    c.scale(flip ? -1.4 : 1.4, 1);
    c.transform(1, 0, -0.21, 1, -40, 0);
    c.font = '600 53px Arial';
    c.textAlign = 'center';
    c.fillStyle = '#fff';
    c.fillText('P O R S C H E', 0, -172);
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
  const sheet = alpineImages.hood;
  const half = sheet.height / 2;
  for (const end of [-1, 1]) {
    c.save();
    c.translate(2300 + end * 1430, 1500);
    c.rotate((-end * Math.PI) / 2);
    const w = end < 0 ? 1160 : 1030;
    const h = end < 0 ? 865 : 774;
    c.drawImage(sheet, 0, (dark ? half : 0) + 5, sheet.width, half - 10, -w / 2, -h / 2, w, h);
    c.restore();
  }
  return canvas;
}
