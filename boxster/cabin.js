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
  gold,
  lens,
}) {
  const T = THREE,
    { sin, cos, PI } = Math;
  const leather = material(0xc51429, 0.04, 0.46);
  const insert = material(0x9e0b20, 0.01, 0.58);
  const welt = material(0x690716, 0.02, 0.53);
  const stitch = material(0xe65558, 0, 0.67);
  const carpet = material(0x100e12, 0, 1);
  const padding = material(0x171719, 0.03, 0.65);
  const ivory = material(0xe6e0da, 0.18, 0.22);
  const display = material(0x0f2028, 0.3, 0.14);
  const lacquer = material(0x09090a, 0.26, 0.19);
  const rounded = (n, power = 0.65) => Math.sign(n) * Math.abs(n) ** power;

  // A soft-edged box with a fixed corner radius, including narrow trim pieces.
  function block(x, y, z, w, h, d, r, mat) {
    const geo = new T.BoxGeometry(w, h, d, 16, 16, 16);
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
  block(0.536, 0.956, 0, 0.012, 0.159, 0.303, 0.005, lens);
  // Dashboard, passenger fascia and centre stack
  block(-0.614, 0.576, 0, 0.314, 0.443, 1.364, 0.097, insert);
  block(-0.617, 0.776, 0, 0.384, 0.111, 1.371, 0.052, padding);
  oval(V(-0.66, 0.806, 0), [0.185, 0.039, 0.672], padding);
  block(-0.459, 0.691, 0, 0.025, 0.023, 1.242, 0.011, alloy);
  for (const z of [-0.563, -0.075, 0.075, 0.563]) {
    oval(V(-0.438, 0.749, z), [0.03, 0.072, 0.067], chrome);
    oval(V(-0.425, 0.749, z), [0.027, 0.062, 0.059], black);
    for (let j = -2; j <= 2; j++) block(-0.399, 0.749 + j * 0.016, z, 0.007, 0.006, 0.086, 0.002, trim);
  }
  block(-0.364, 0.573, 0, 0.138, 0.261, 0.254, 0.026, padding).rotation.z = 0.28;
  block(-0.299, 0.598, 0, 0.021, 0.12, 0.215, 0.009, alloy).rotation.z = 0.28;
  block(-0.286, 0.601, 0, 0.016, 0.099, 0.192, 0.007, display).rotation.z = 0.28;
  for (const s of [-1, 1]) oval(V(-0.26, 0.515, 0.08 * s), [0.021, 0.021, 0.021], chrome);
  // Centre tunnel, gear selector, parking brake and arm rest
  block(0.012, 0.432, 0, 0.837, 0.194, 0.199, 0.045, leather);
  block(-0.174, 0.526, 0, 0.323, 0.044, 0.176, 0.02, alloy);
  oval(V(-0.158, 0.556, 0), [0.099, 0.055, 0.068], black);
  oval(V(-0.158, 0.606, 0), [0.018, 0.061, 0.018], chrome);
  oval(V(-0.158, 0.659, 0), [0.036, 0.044, 0.037], padding);
  oval(V(-0.158, 0.689, 0), [0.028, 0.019, 0.029], alloy);
  block(0.166, 0.531, 0, 0.277, 0.066, 0.17, 0.03, leather);
  line([V(0.064, 0.498, -0.093), V(-0.027, 0.57, -0.093), V(-0.117, 0.581, -0.093)], 0.017, black);

  // Gauge cluster and three-spoke steering wheel, set at a slight rake
  const driver = -0.35;
  oval(V(-0.53, 0.817, driver), [0.164, 0.081, 0.205], padding);
  for (const j of [-1, 0, 1]) {
    const z = driver + j * 0.098,
      h = 0.812 - 0.014 * Math.abs(j),
      r = j ? 0.059 : 0.072;
    oval(V(-0.404, h, z), [0.025, r, r], chrome);
    oval(V(-0.393, h, z), [0.024, r * 0.92, r * 0.92], black);
    line([V(-0.365, h, z), V(-0.368, h + 0.019, z - 0.033)], 0.003, leather);
    for (let k = 0; k < 10; k++) {
      const a = k * 0.5 - 0.68;
      oval(V(-0.375, h + sin(a) * r * 0.69, z + cos(a) * r * 0.69), [0.003, 0.003, 0.003], ivory);
    }
  }
  const rim = (t) => V(-0.259 - 0.049 * sin(t), 0.736 + 0.168 * sin(t), driver + 0.174 * cos(t));
  const circle = Array.from({ length: 48 }, (_, i) => rim((i * PI) / 24));
  line(circle, 0.021, black, true);
  for (const t of [0, PI, 1.5 * PI]) {
    const joint = rim(t);
    line([V(-0.255, 0.736, driver), joint], 0.026, padding);
    line([V(-0.228, 0.736, driver), joint.clone().add(V(0.021, 0, 0))], 0.01, alloy);
  }
  oval(V(-0.306, 0.736, driver), [0.105, 0.056, 0.062], black);
  oval(V(-0.242, 0.736, driver), [0.047, 0.079, 0.085], padding);
  oval(V(-0.196, 0.736, driver), [0.006, 0.019, 0.014], gold);
  // Rear-view mirror
  line([V(-0.276, 1.229, 0), V(-0.216, 1.171, 0)], 0.009, trim);
  block(-0.211, 1.161, 0, 0.041, 0.069, 0.222, 0.019, black);
  block(-0.19, 1.161, 0, 0.009, 0.053, 0.202, 0.004, chrome);
}
