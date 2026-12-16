// Interior dimensions follow the opening in the Boxster shell. Front is -X,
// with the driver's seat on the right (-Z).
function createCabin({
  mesh,
  oval,
  line,
  curve,
  patch,
  profile,
  material,
  V,
  black,
  trim,
  chrome,
  alloy,
  crest,
  lens,
}) {
  const T = THREE,
    { sin, cos, PI } = Math;
  const leather = material(0xa51122, 0.02, 0.54);
  const insert = material(0x86101b, 0.01, 0.63);
  const welt = material(0x690716, 0.02, 0.53);
  const stitch = material(0xe65558, 0, 0.67);
  const carpet = material(0x100e12, 0, 1);
  const padding = material(0x171719, 0.03, 0.65);
  const lacquer = material(0x09090a, 0.26, 0.19);
  const rounded = (n, power = 0.65) => Math.sign(n) * Math.abs(n) ** power;

  // A soft-edged box with a fixed corner radius, including narrow trim pieces.
  function block(x, y, z, w, h, d, r, mat) {
    const segments = Math.max(w, h, d) > 0.15 ? 16 : 7;
    const geo = new T.BoxGeometry(w, h, d, segments, segments, segments);
    const pos = geo.attributes.position,
      normal = geo.attributes.normal;
    const bounds = V(w / 2 - r, h / 2 - r, d / 2 - r),
      lower = bounds.clone().negate();
    const p = V(),
      inner = V();
    for (let i = 0; i < pos.count; i++) {
      p.fromBufferAttribute(pos, i);
      inner.copy(p).clamp(lower, bounds);
      p.sub(inner).normalize();
      normal.setXYZ(i, p.x, p.y, p.z);
      p.multiplyScalar(r).add(inner);
      pos.setXYZ(i, p.x, p.y, p.z);
    }
    const part = mesh(geo, mat);
    part.position.set(x, y, z);
    return part;
  }
  // Vertical faces look back towards the driver. Rake tilts their top
  // towards the windscreen, matching the console and steering column.
  function facing(geo, mat, x, y, z, rake = 0) {
    const part = mesh(geo, mat);
    part.rotation.set(0, PI / 2, rake, 'ZXY');
    part.position.set(x, y, z);
    return part;
  }
  function printed(w, h, draw) {
    const tile = document.createElement('canvas');
    tile.width = w;
    tile.height = h;
    const c = tile.getContext('2d');
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    draw(c);
    const map = new T.CanvasTexture(tile);
    map.colorSpace = T.SRGBColorSpace;
    map.anisotropy = 4;
    return new T.MeshBasicMaterial({ map });
  }
  function bezel(x, y, z, r, thickness, mat, rake = 0) {
    facing(new T.TorusGeometry(r, thickness, 10, 64), mat, x, y, z, rake);
  }
  const screenMesh = material(0x111112, 0, 0.84);
  const net = new T.DataTexture(
    new Uint8Array([255, 255, 255, 255, 255, 255, 255, 255, 255, 255, 255, 255, 255, 0, 255, 255]),
    2,
    2,
    T.RGBAFormat,
  );
  net.repeat.set(177, 177);
  net.wrapS = net.wrapT = T.RepeatWrapping;
  net.minFilter = T.LinearMipmapLinearFilter;
  net.magFilter = T.LinearFilter;
  net.generateMipmaps = true;
  net.needsUpdate = true;
  screenMesh.alphaMap = net;
  screenMesh.transparent = true;
  screenMesh.opacity = 0.75;
  screenMesh.depthWrite = false;
  screenMesh.forceSinglePass = true;
  // Cabin floor, carpeted rear wall and folded hood cover
  block(-0.045, 0.28, 0, 1.39, 0.12, 1.46, 0.045, carpet);
  block(0.54, 0.606, 0, 0.104, 0.54, 1.411, 0.028, carpet);
  block(0.552, 0.861, 0, 0.151, 0.054, 1.393, 0.022, padding);
  curve((t) => V(0.669 - 0.097 * (2 * t - 1) ** 2, 0.88, (2 * t - 1) * 0.689), 0.009, black);
  curve(
    (t) => V(1.103 - 0.19 * (2 * t - 1) ** 2, 0.88 + 0.007 * Math.sin(PI * t), (2 * t - 1) * 0.705),
    0.004,
    black,
  );
  for (const s of [-1, 1]) {
    block(-0.058, 0.572, 0.692 * s, 1.317, 0.485, 0.105, 0.041, insert);
    block(-0.058, 0.794, 0.689 * s, 1.323, 0.101, 0.102, 0.036, leather).rotation.z = 0.023;
    block(-0.058, 0.846, 0.691 * s, 1.33, 0.037, 0.085, 0.017, padding).rotation.z = 0.023;
    block(-0.076, 0.604, 0.625 * s, 0.52, 0.073, 0.11, 0.032, leather);
    line(
      [V(-0.32, 0.702, 0.637 * s), V(-0.25, 0.685, 0.617 * s), V(-0.138, 0.686, 0.616 * s)],
      0.012,
      alloy,
    );
    // Pull handle pocket, door speaker and stitching across the door card.
    oval(V(-0.212, 0.701, 0.634 * s), [0.131, 0.044, 0.008], welt);
    oval(V(-0.216, 0.701, 0.627 * s), [0.111, 0.036, 0.006], padding);
    block(-0.101, 0.69, 0.625 * s, 0.049, 0.021, 0.038, 0.009, chrome);
    block(-0.228, 0.65, 0.627 * s, 0.049, 0.011, 0.018, 0.004, alloy);
    for (const h of [0.733, 0.755])
      curve((t) => V(-0.498 + 0.94 * t, h + 0.015 * t, s * 0.637), 0.0012, welt);
    const grill = mesh(new T.CircleGeometry(0.087, 48), padding);
    grill.position.set(-0.273, 0.459, 0.637 * s);
    grill.rotation.y = s > 0 ? PI : 0;
    const ring = mesh(new T.TorusGeometry(0.088, 0.003, 8, 48), welt);
    ring.position.copy(grill.position);
    const z = 0.355 * s;
    // Tubular anti-roll hoops and black mesh between the seats
    const hoop = [
      [-0.191, 0.868],
      [-0.186, 1.023],
      [-0.131, 1.096],
      [0, 1.139],
      [0.131, 1.096],
      [0.186, 1.023],
      [0.191, 0.868],
    ].map(([dz, y]) => V(0.515, y, z + dz));
    line(hoop, 0.034, padding);
    line(
      hoop.map((p) => p.clone().add(V(0.015, 0.003, 0))),
      0.023,
      lacquer,
    );
    for (const side of [-1, 1]) oval(V(0.539, 0.898, z + 0.19 * side), [0.054, 0.036, 0.056], black);

    const windStop = mesh(
      new T.ShapeGeometry(new T.Shape(hoop.map((p) => new T.Vector2(-p.z, p.y)))),
      screenMesh,
    );
    windStop.rotation.y = PI / 2;
    windStop.position.x = 0.517;
    // Horizontal cross-sections of the leather seatback. Rows specify
    // height, recline, half-depth and half-width. The head restraint is integral.
    const back = [
      [0.374, 0.235, 0.055, 0.185],
      [0.47, 0.238, 0.077, 0.233],
      [0.67, 0.266, 0.079, 0.237],
      [0.844, 0.314, 0.069, 0.253],
      [0.918, 0.335, 0.065, 0.239],
      [0.97, 0.349, 0.064, 0.171],
      [1.024, 0.357, 0.065, 0.139],
      [1.142, 0.363, 0.067, 0.131],
      [1.198, 0.365, 0.049, 0.097],
      [1.218, 0.368, 0, 0],
    ];
    function seat(t, h) {
      const [, x, dx, dz] = profile(back, h);
      return V(x + dx * rounded(cos(t)), h, z + dz * rounded(sin(t)));
    }
    patch(120, 112, (u, v) => seat(u * 2 * PI, 0.374 + 0.844 * v), leather);
    // Padded central insert, horizontal seams and flanking bolsters.
    function centre(u, v) {
      const a = 2 * u - 1,
        h = 0.46 + 0.488 * v;
      const [, x, dx] = profile(back, h);
      return V(
        x - dx - 0.022 - 0.012 * cos(a * 1.57) - 0.006 * Math.abs(sin(PI * v * 4)),
        h,
        z + 0.139 * a,
      );
    }
    patch(48, 80, centre, insert);
    for (const v of [0.25, 0.5, 0.75, 1]) curve((t) => centre(t, v), 0.0017, welt);
    for (const u of [0.12, 0.88]) curve((t) => centre(u, t), 0.0013, welt);
    for (const side of [-1, 1]) {
      const bolster = [
        [0.39, 0.124, 0.041, 0.026],
        [0.495, 0.159, 0.112, 0.057],
        [0.71, 0.192, 0.115, 0.06],
        [0.85, 0.24, 0.099, 0.068],
        [0.92, 0.276, 0.072, 0.055],
        [0.963, 0.319, 0, 0],
      ];
      function pad(u, v) {
        const [, x, dx, dz] = profile(bolster, 0.39 + 0.573 * v);
        return V(x + dx * cos(u), 0.39 + 0.573 * v, z + side * (0.174 - 0.04 * v ** 8 + dz * sin(u)));
      }
      patch(72, 72, (u, v) => pad(u * 2 * PI, v), leather);
      curve((t) => pad(3.67, t), 0.0021, stitch);
      curve((t) => pad(3.79, t), 0.0019, welt);
      curve((t) => seat(PI + side * 0.985, 0.96 + 0.258 * t), 0.0018, welt);
      oval(V(0.011, 0.457, z + side * 0.185), [0.232, 0.075, 0.061], leather).rotation.z = -0.13;
      curve((t) => V(-0.186 + 0.368 * t, 0.529 - 0.046 * t, z + side * 0.158), 0.002, stitch);
    }
    block(0.031, 0.391, z, 0.502, 0.119, 0.415, 0.056, insert).rotation.z = -0.086;
    block(0.033, 0.456, z, 0.428, 0.049, 0.28, 0.023, leather).rotation.z = -0.09;
    for (const x of [-0.09, 0.028, 0.13])
      curve((t) => V(x, 0.48 - 0.09 * x, z + 0.25 * t - 0.125), 0.002, welt);
    block(0.165, 0.487, s * 0.132, 0.048, 0.078, 0.029, 0.011, black);
    block(0.165, 0.525, s * 0.132, 0.034, 0.012, 0.021, 0.005, leather);
    line(
      [V(0.478, 0.93, s * 0.592), V(0.432, 0.753, s * 0.597), V(0.336, 0.45, s * 0.58)],
      0.019,
      carpet,
    );
  }
  const deflector = lens.clone();
  deflector.transparent = true;
  deflector.opacity = 0.35;
  deflector.depthWrite = false;
  block(0.536, 0.977, 0, 0.012, 0.19, 0.305, 0.005, deflector);
  block(0.536, 1.072, 0, 0.015, 0.009, 0.33, 0.004, trim);
  // Dashboard, passenger fascia and centre stack
  block(-0.614, 0.576, 0, 0.314, 0.443, 1.364, 0.097, insert);
  block(-0.617, 0.776, 0, 0.384, 0.111, 1.371, 0.052, padding);
  oval(V(-0.66, 0.806, 0), [0.185, 0.039, 0.672], padding);
  block(-0.459, 0.691, 0, 0.025, 0.023, 1.242, 0.011, alloy);
  // Four circular vents, vertical vanes and a continuous passenger dash strip.
  for (const z of [-0.575, -0.081, 0.081, 0.575]) {
    const x = -0.416,
      y = 0.757;
    oval(V(x - 0.024, y, z), [0.036, 0.067, 0.067], padding);
    facing(new T.CircleGeometry(0.055, 64), black, x + 0.012, y, z, 0.22);
    bezel(x + 0.012, y, z, 0.058, 0.005, alloy, 0.22);
    for (let j = -2; j <= 2; j++) {
      block(
        x + 0.02,
        y,
        z + j * 0.017,
        0.008,
        2 * Math.sqrt(0.051 ** 2 - (j * 0.017) ** 2),
        0.003,
        0.0015,
        trim,
      ).rotation.z = 0.22;
    }
    block(x + 0.026, y, z, 0.01, 0.035, 0.009, 0.003, chrome).rotation.z = 0.22;
  }
  block(-0.442, 0.592, 0.364, 0.069, 0.175, 0.424, 0.026, leather).rotation.z = 0.18;
  block(-0.404, 0.625, 0.364, 0.014, 0.032, 0.089, 0.006, padding);
  block(-0.396, 0.626, 0.364, 0.007, 0.017, 0.063, 0.003, alloy);

  // Central radio and climate unit. An atlas keeps the legends and controls
  // readable in the cabin camera without a separate mesh for every button.
  const panel = printed(544, 634, (c) => {
    c.fillStyle = '#151516';
    c.fillRect(0, 0, 544, 634);
    c.fillStyle = '#383b40';
    c.fillRect(9, 7, 526, 34);
    c.fillStyle = '#0b0c0e';
    c.fillRect(43, 19, 458, 7);
    c.fillStyle = '#3b4248';
    c.fillRect(76, 53, 392, 254);
    c.fillStyle = '#121a20';
    c.fillRect(87, 64, 370, 231);
    c.fillStyle = '#cbcfce';
    c.font = 'bold 19px Arial';
    c.fillText('FM', 118, 86);
    c.fillText('STEREO', 396, 86);
    c.font = 'bold 52px Arial';
    c.fillText('98.7', 271, 167);
    c.font = '20px Arial';
    c.fillText('MHz', 274, 206);
    c.fillStyle = '#806950';
    c.fillRect(106, 245, 332, 3);
    c.fillStyle = '#e59a4c';
    c.fillRect(242, 227, 4, 40);
    function key(x, y, w, h, text) {
      const g = c.createLinearGradient(x, y, x, y + h);
      g.addColorStop(0, '#48494b');
      g.addColorStop(1, '#222326');
      c.fillStyle = g;
      c.fillRect(x, y, w, h);
      c.fillStyle = '#ededeb';
      c.font = 'bold 14px Arial';
      c.fillText(text, x + w / 2, y + h / 2, w - 4);
    }
    ['FM', 'AM', 'CD', 'AUX', 'INFO', 'SET', 'TP', 'TEL'].forEach((item, i) =>
      key(i < 4 ? 9 : 475, 53 + 50 * (i % 4), 60, 46, item),
    );
    for (let i = 0; i < 6; i++) key(11 + 88 * i, 319, 82, 45, String(i + 1));
    key(7, 381, 186, 46, 'OPTION');
    key(200, 381, 136, 46, '▲');
    key(343, 381, 195, 46, 'SOUND');
    c.fillStyle = '#0a0d10';
    c.fillRect(66, 449, 410, 91);
    c.fillStyle = '#c4c4c7';
    c.font = 'bold 28px Arial';
    c.fillText('20.0°     IIIII      20.0°', 272, 494);
    ['TEMP', 'AUTO', 'A/C', 'OFF', 'FAN'].forEach((word, i) => key(9 + i * 106, 555, 101, 51, word));
  });
  const rake = 0.308;
  const at = (h) => -0.315 - (h - 0.582) * Math.tan(rake);
  block(-0.387, 0.565, 0, 0.144, 0.306, 0.306, 0.029, padding).rotation.z = rake;
  for (const s of [-1, 1]) {
    block(-0.36, 0.566, 0.143 * s, 0.133, 0.301, 0.056, 0.021, leather).rotation.z = rake;
    block(-0.308, 0.586, 0.112 * s, 0.008, 0.247, 0.007, 0.003, alloy).rotation.z = rake;
    const h = 0.608;
    oval(V(at(h) + 0.026, h, 0.092 * s), [0.014, 0.015, 0.015], chrome);
    oval(V(at(h) + 0.03, h, 0.092 * s), [0.014, 0.013, 0.013], black);
    block(-0.289, 0.509, 0.09 * s, 0.025, 0.036, 0.032, 0.006, alloy).rotation.z = rake;
  }
  facing(new T.PlaneGeometry(0.224, 0.22), panel, -0.306, 0.599, 0, rake);
  // Centre tunnel, gear selector, parking brake and arm rest
  block(0.012, 0.432, 0, 0.837, 0.194, 0.199, 0.045, leather);
  block(-0.137, 0.522, 0, 0.279, 0.052, 0.166, 0.024, alloy);
  const boot = (u, v) => {
    const a = u * PI * 2,
      folds = 1 + 0.084 * sin(9 * a) * sin(PI * v);
    return V(
      -0.15 + 0.075 * folds * cos(a) * (1 - 0.802 * v),
      0.55 + v * 0.083,
      0.065 * folds * sin(a) * (1 - 0.79 * v),
    );
  };
  patch(76, 22, boot, padding);
  for (const a of [0.25, 0.75]) curve((t) => boot(a, t), 0.0016, welt);
  curve((t) => boot(t, 0), 0.0045, trim);
  oval(V(-0.15, 0.631, 0), [0.018, 0.041, 0.018], chrome);
  oval(V(-0.15, 0.664, 0), [0.035, 0.038, 0.032], padding);
  oval(V(-0.149, 0.686, 0), [0.03, 0.018, 0.027], alloy);
  for (const dz of [-0.012, 0, 0.012])
    curve((t) => V(-0.16 + 0.019 * t, 0.704 - 0.002 * Math.abs(2 * t - 1), dz), 0.0012, black);
  block(0.166, 0.531, 0, 0.277, 0.066, 0.17, 0.03, leather);
  line([V(0.064, 0.498, -0.093), V(-0.027, 0.57, -0.093), V(-0.117, 0.581, -0.093)], 0.017, black);

  // The central tachometer overlaps the smaller dials in the 987 binnacle.
  const driver = -0.35;
  oval(V(-0.53, 0.809, driver), [0.168, 0.099, 0.208], padding);
  const dial = (index) =>
    printed(384, 384, (c) => {
      c.translate(192, 192);
      c.fillStyle = '#141518';
      c.fillRect(-192, -192, 384, 384);
      const count = index === 1 ? 4 : 8;
      for (let i = 0; i <= count * 5; i++) {
        const a = -0.76 * PI + (1.52 * PI * i) / (count * 5);
        c.save();
        c.rotate(a);
        c.fillStyle = index === 0 && i >= 35 ? '#ef4830' : '#eee8d8';
        c.fillRect(-1.8, -172, 3.6, i % 5 ? 10 : 22);
        c.restore();
        if (i % 5 === 0) {
          c.font = 'bold 25px Arial';
          c.fillText(String((i / 5) * (index === -1 ? 20 : 1)), sin(a) * 128, -cos(a) * 128);
        }
      }
      c.fillStyle = '#2b3034';
      c.fillRect(-76, 45, 152, 52);
      c.fillStyle = '#f1eee2';
      c.font = '22px Arial';
      c.fillText(index === 0 ? '0 mph' : index === -1 ? 'mph' : '°C', 0, 72);
      c.rotate(index === 1 ? 0.52 : -2.2);
      c.fillStyle = '#ec4f2c';
      c.fillRect(-3, -145, 6, 180);
      c.fillStyle = '#414249';
      c.beginPath();
      c.arc(0, 0, 22, 0, PI * 2);
      c.fill();
    });
  for (const j of [-1, 1, 0]) {
    const z = driver + j * 0.106,
      h = 0.811 - 0.013 * Math.abs(j),
      r = j ? 0.057 : 0.069;
    const x = j ? -0.377 : -0.362;
    oval(V(x - 0.052, h, z), [0.039, r + 0.006, r + 0.006], black);
    bezel(x, h, z, r, 0.0032, chrome, 0.25);
    facing(new T.CircleGeometry(r, 72), dial(j), x + 0.003, h + 0.001, z, 0.25);
  }
  const rim = (t) => V(-0.259 - 0.049 * sin(t), 0.736 + 0.168 * sin(t), driver + 0.174 * cos(t));
  const circle = Array.from({ length: 64 }, (_, i) => rim((i * PI) / 32));
  line(circle, 0.0195, black, true);
  for (const s of [-1, 1]) {
    const a = s > 0 ? 0 : PI;
    curve((t) => rim(a - 0.3 + 0.65 * t).add(V(0, 0, -0.006 * s)), 0.021, padding);
    block(-0.254, 0.752, driver + s * 0.123, 0.043, 0.055, 0.091, 0.016, black).rotation.z = 0.28;
    block(-0.231, 0.758, driver + s * 0.126, 0.016, 0.051, 0.069, 0.007, alloy).rotation.z = 0.28;
    line([V(-0.332, 0.728, driver), V(-0.339, 0.763, driver + 0.159 * s)], 0.009, black);
  }
  block(-0.231, 0.615, driver, 0.04, 0.11, 0.046, 0.016, trim).rotation.z = 0.28;
  oval(V(-0.316, 0.736, driver), [0.084, 0.062, 0.07], black);
  const pad = new T.Shape();
  pad.moveTo(-0.074, 0.051);
  pad.bezierCurveTo(-0.109, 0.044, -0.081, 0.001, -0.028, -0.07);
  pad.bezierCurveTo(-0.012, -0.089, 0.012, -0.089, 0.028, -0.07);
  pad.bezierCurveTo(0.081, 0.001, 0.109, 0.044, 0.074, 0.051);
  pad.bezierCurveTo(0.043, 0.058, -0.043, 0.058, -0.074, 0.051);
  const horn = new T.ExtrudeGeometry(pad, {
    depth: 0.031,
    bevelSize: 0.008,
    bevelThickness: 0.012,
    bevelSegments: 5,
  });
  facing(horn, padding, -0.263, 0.742, driver, 0.28);
  facing(new T.PlaneGeometry(0.029, 0.039), crest, -0.222, 0.768, driver, 0.28);
  // Rear-view mirror
  line([V(-0.276, 1.229, 0), V(-0.216, 1.171, 0)], 0.009, trim);
  block(-0.211, 1.161, 0, 0.041, 0.069, 0.222, 0.019, black);
  block(-0.19, 1.161, 0, 0.009, 0.053, 0.202, 0.004, chrome);
}
