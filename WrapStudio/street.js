'use strict';

// Everything in this scene is generated locally on first use. Keep the light
// positions fixed in world space so the wet highlights move with the camera.
function streetScene() {
  const street = new THREE.Scene();
  const lights = new THREE.Group();
  const photoCamera = new THREE.PerspectiveCamera(29, 1, 0.05, 65);
  const { PI } = Math;
  let seed = 987;
  function random() {
    seed = (Math.imul(1664525, seed) + 1013904223) >>> 0;
    return seed / 4294967296;
  }

  // The road shader samples several scales of the same repeatable noise.
  const samples = new Uint8Array(512 * 512 * 4);
  for (let i = 0; i < samples.length; i++) samples[i] = Math.floor(256 * random());
  const grain = new THREE.DataTexture(samples, 512, 512, THREE.RGBAFormat);
  grain.wrapS = grain.wrapT = THREE.RepeatWrapping;
  grain.magFilter = THREE.LinearFilter;
  grain.minFilter = THREE.LinearMipmapLinearFilter;
  grain.generateMipmaps = true;
  grain.needsUpdate = true;

  const road = new THREE.Mesh(
    new THREE.PlaneGeometry(84, 84),
    new THREE.ShaderMaterial({
      uniforms: { grain: { value: grain } },
      vertexShader: `
      varying vec3 point;
      void main() {
        point=(modelMatrix*vec4(position,1.)).xyz;
        gl_Position=projectionMatrix*viewMatrix*vec4(point,1.);
      }`,
      fragmentShader: `
      varying vec3 point;
      uniform sampler2D grain;
      const vec3 amber=vec3(1.,.465,.145);
      const vec3 blue=vec3(.276,.55,1.);
      float sq(float x){ return x*x; }
      float surfaceLight(vec3 source,vec3 eye,vec3 normal,float wet) {
        vec3 to=source-point;
        float range=dot(to,to);
        vec3 dir=normalize(to);
        vec3 bisector=normalize(eye+dir);
        float n=max(0.,dot(normal,bisector));
        return (1.05*dir.y+wet*(3.*pow(n,34.)+10.*pow(n,310.)))/(3.+range);
      }
      // Long broken reflections at grazing angles. The lateral lobe is
      // narrower than the vertical one on the rough aggregate.
      float glint(vec3 source, vec3 eye, vec2 grain) {
        vec3 incoming=normalize(source-point);
        float spread=incoming.x*eye.z-incoming.z*eye.x;
        float normal=incoming.y-eye.y;
        float forward=smoothstep(.01,.21,-dot(eye.xz,incoming.xz));
        return forward*exp(-sq(spread*29.+grain.x*3.)-sq(normal*4.1+grain.y*1.5));
      }
      void main() {
        vec2 p=point.xz;
        vec3 eye=normalize(cameraPosition-point);
        vec4 rough=texture2D(grain,p*.54);
        vec4 cracks=texture2D(grain,p*.095);
        vec4 water=texture2D(grain,p*.012);
        float wet=clamp(water.r+cracks.b*.28,.16,1.);
        vec2 tilt=.36*(rough.rg-.5)+.093*(cracks.rg-.5)+.034*(water.gb-.5);
        vec3 normal=normalize(vec3(tilt.x,1.,tilt.y));
        float grit=clamp(.19+1.28*rough.b+.33*cracks.r+.16*(water.r-.5),.2,1.85);

        // Cold skylight, two pools of sodium light and their specular streaks.
        vec3 c=vec3(.004,.007,.014);
        c+=amber*surfaceLight(vec3(-3.,5.4,4.7),eye,normal,wet);
        c+=blue*surfaceLight(vec3(3.,5.4,-4.7),eye,normal,wet)*1.14;
        c+=blue*surfaceLight(vec3(7.,5.4,4.7),eye,normal,wet)*.56;
        c+=amber*surfaceLight(vec3(-7.,5.4,-4.7),eye,normal,wet)*.77;
        // Low lamps on the pedestrian side of each kerb.
        float x=mod(p.x,9.)-4.5;
        float pavement=exp(-.37*sq(abs(p.y)-11.8)-.28*sq(x));
        c+=amber*pavement*.22;
        vec2 facets=(rough.rg-.5)*1.25+(cracks.ba-.5)*.49;
        float slick=wet*wet*smoothstep(.24,.79,rough.b+water.a*.14);
        for(int i=-2;i<2;i++) {
          float x=float(i)*9.+4.5;
          c+=.16*amber*slick*glint(vec3(x,2.87,11.8),eye,facets);
          c+=.16*amber*slick*glint(vec3(x,2.87,-11.8),eye,facets);
        }

        // A soft cut-off in front of the bumper, with two overlapping beams.
        float fromNose=-p.x-2.;
        float lane=abs(p.y);
        float beam=smoothstep(.08,1.42,fromNose)*exp(-.29*max(0.,fromNose-2.));
        beam*=exp(-sq((lane-.713-.05*fromNose)/(.21+.252*max(0.,fromNose))));
        c+=vec3(.285,.41,.63)*beam;
        float tail=max(0.,p.x-2.04);
        float red=smoothstep(.02,.68,tail)*exp(-1.37*tail-3.*sq(lane-.74));
        c+=vec3(.21,.002,.001)*red;
        for(int i=0;i<2;i++){
          float z=float(i)*1.38-.69;
          float head=glint(vec3(-1.89,.669,z),eye,facets);
          float stop=glint(vec3(1.98,.614,z),eye,facets);
          c+=vec3(.54,.75,1.)*slick*head*smoothstep(.01,.47,fromNose);
          c+=vec3(.67,.013,.002)*slick*stop*smoothstep(.01,.41,tail);
        }
        c*=grit;
        // Broken centre line and worn kerb-side paint, beyond the tyres.
        float segment=1.-smoothstep(1.09,1.115,abs(mod(p.x+2.48,5.)-2.5));
        float line=segment*(1.-smoothstep(.047,.058,abs(p.y+2.35)));
        float margin=1.-smoothstep(.043,.057,abs(lane-5.65));
        c*=1.+4.7*max(line,margin)*smoothstep(.11,.57,rough.a+cracks.g*.18);
        float distanceFade=smoothstep(11.,25.,length(p));
        c=mix(c,vec3(.001,.002,.004),distanceFade);
        gl_FragColor=vec4(c,1.);
        #include <colorspace_fragment>
      }`,
    }),
  );
  road.rotation.x = -PI / 2;
  road.position.y = -0.006;
  street.add(road);

  // The quay stays in the far field as the camera moves around the car.
  // Use a little defocus to avoid competing with the ink detail.
  const horizon = new THREE.TextureLoader().load(nightSky, draw);
  horizon.colorSpace = THREE.SRGBColorSpace;
  horizon.wrapS = THREE.RepeatWrapping;
  const skylineMesh = new THREE.Mesh(
    new THREE.CylinderGeometry(28, 28, 19.55, 128, 1, true),
    new THREE.ShaderMaterial({
      uniforms: { sky: { value: horizon } },
      side: THREE.BackSide,
      vertexShader: `
        varying vec2 positionOnBank;
        void main() {
          positionOnBank=vec2(3.*uv.x+.185,uv.y);
          gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
        }`,
      fragmentShader: `
        varying vec2 positionOnBank;
        uniform sampler2D sky;
        void main(){
          vec3 bank=texture2D(sky,positionOnBank,1.3).rgb;
          gl_FragColor=vec4(bank*1.36,1.);
          #include <colorspace_fragment>
        }`,
    }),
  );
  skylineMesh.position.y = 9.76;
  street.add(skylineMesh);
  // Small luminous cores with a wider, low-contrast bloom. Depth testing
  // keeps the headlights out of sight when viewing the car from behind.
  const halo = document.createElement('canvas');
  halo.width = halo.height = 256;
  const pen = halo.getContext('2d');
  const glow = pen.createRadialGradient(128, 128, 0, 128, 128, 128);
  for (const [at, a] of [
    [0, 1],
    [0.039, 0.84],
    [0.09, 0.49],
    [0.18, 0.24],
    [0.33, 0.1],
    [0.62, 0.027],
    [1, 0],
  ])
    glow.addColorStop(at, 'rgba(255,255,255,' + a + ')');
  pen.fillStyle = glow;
  pen.fillRect(0, 0, 256, 256);
  const hazeMap = new THREE.CanvasTexture(halo);
  function bloom(parent, point, tint, w, h, opacity) {
    const sprite = new THREE.Sprite(
      new THREE.SpriteMaterial({
        color: tint,
        map: hazeMap,
        depthWrite: false,
        opacity,
        transparent: true,
        blending: THREE.AdditiveBlending,
      }),
    );
    sprite.scale.set(w, h, 1);
    sprite.position.copy(point);
    sprite.renderOrder = 3;
    parent.add(sprite);
    return sprite;
  }
  const halos = [];
  function attachLamps(lamps) {
    for (const { type, point, emitters = [point] } of lamps) {
      const light = (...params) => {
        for (const origin of emitters) {
          const source = bloom(lights, origin, ...params);
          halos.push({ source, type, opacity: source.material.opacity });
        }
      };
      if (type === 'beam') {
        light(0xadd6ff, 0.89, 0.89, 0.87);
        light(0xd9edff, 1.12, 0.122, 0.43);
      }
      if (type === 'running') light(0x91c9ff, 0.62, 0.22, 0.53);
      if (type === 'tail') light(0xff1d0a, 0.48, 0.34, 0.27);
    }
  }
  const pole = new THREE.MeshBasicMaterial({ color: 0x0c101a });
  const fixtures = [];
  const foot = new THREE.CylinderGeometry(0.11, 0.155, 0.92, 12);
  const lamp = new THREE.BoxGeometry(0.215, 0.095, 0.575);
  const bulb = new THREE.PlaneGeometry(0.196, 0.51);
  for (const s of [-1, 1]) {
    const bar = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0, 0, s * 7.26),
      new THREE.Vector3(0, 4.7, s * 7.26),
      new THREE.Vector3(0, 5.18, s * 7.11),
      new THREE.Vector3(0, 5.46, s * 6.66),
      new THREE.Vector3(0, 5.46, s * 4.7),
    ]);
    const mast = new THREE.TubeGeometry(bar, 34, 0.058, 10);
    for (let j = -2; j <= 2; j++) {
      const block = new THREE.Group();
      block.position.x = j * 10 - 3 * s;
      const warm = s > 0 ? j % 2 === 0 : j % 2 !== 0;
      const tint = warm ? 0xffa14b : 0x81b6ff;
      const base = new THREE.Mesh(foot, pole);
      base.position.set(0, 0.46, s * 7.26);
      const cap = new THREE.Mesh(lamp, pole);
      cap.position.set(0, 5.46, s * 4.71);
      const panel = new THREE.Mesh(
        bulb,
        new THREE.MeshBasicMaterial({ color: warm ? 0xfff1d4 : 0xd6f5ff }),
      );
      panel.position.set(0, 5.41, s * 4.71);
      panel.rotation.x = PI / 2;
      block.add(base, new THREE.Mesh(mast, pole), cap, panel);
      bloom(block, panel.position, tint, 4.8, 4.8, 0.77);
      bloom(block, panel.position, 0xfff4df, 0.87, 0.4, 1);
      fixtures.push({ block, foot: new THREE.Vector3(block.position.x, 0, 7.26 * s) });
      street.add(block);
    }
  }
  // Kerbs recede into the sidelight at the edges of the carriageway.
  const kerb = new THREE.BoxGeometry(48, 0.125, 0.29);
  const post = new THREE.CylinderGeometry(0.044, 0.078, 2.76, 12);
  const lantern = new THREE.CylinderGeometry(0.168, 0.105, 0.32, 12);
  const top = new THREE.ConeGeometry(0.236, 0.129, 12);
  const warmWhite = new THREE.MeshBasicMaterial({ color: 0xffe4be });
  const rail = new THREE.BoxGeometry(46, 0.058, 0.076);
  const railing = new THREE.InstancedMesh(new THREE.BoxGeometry(0.065, 0.91, 0.065), pole, 46);
  let count = 0;
  for (const s of [-1, 1]) {
    const edge = new THREE.Mesh(kerb, new THREE.MeshBasicMaterial({ color: 0x333444 }));
    edge.position.set(0, 0.046, 6.45 * s);
    street.add(edge);
    for (let i = -2; i <= 1; i++) {
      const x = i * 9 + 4.5;
      const lamp = new THREE.Group();
      const stem = new THREE.Mesh(post, pole),
        bulb = new THREE.Mesh(lantern, warmWhite),
        cap = new THREE.Mesh(top, pole);
      stem.position.y = 1.38;
      bulb.position.y = 2.87;
      cap.position.y = 3.09;
      lamp.position.set(x, 0, 11.8 * s);
      lamp.add(stem, bulb, cap);
      bloom(lamp, bulb.position, 0xffad56, 4.5, 4.5, 0.61);
      bloom(lamp, bulb.position, 0xffdea2, 1.35, 1.35, 0.95);
      fixtures.push({ block: lamp, foot: lamp.position.clone() });
      street.add(lamp);
    }
    for (const y of [0.36, 0.92]) {
      const beam = new THREE.Mesh(rail, pole);
      beam.position.set(0, y, 12.4 * s);
      street.add(beam);
    }
    for (let x = -22; x <= 22; x += 2)
      railing.setMatrixAt(count++, new THREE.Matrix4().makeTranslation(x, 0.46, s * 12.4));
  }
  street.add(railing);

  const streetLight = new THREE.SpotLight(0xffcb87, 24, 13, 1.04, 0.85, 2);
  streetLight.position.set(-3, 5.4, 4.7);
  streetLight.target.position.set(-1, 0.52, 0);
  lights.add(streetLight, streetLight.target);
  const pool = new THREE.SpotLight(0x72acff, 25, 13, 1.03, 0.89, 2);
  pool.position.set(3, 5.4, -4.7);
  pool.target.position.set(0.85, 0.6, 0);
  lights.add(pool, pool.target);

  function update(viewCamera) {
    // Avoid a pole crossing the subject when orbiting from beyond the kerb.
    const eye = viewCamera.position;
    for (const { source, type, opacity } of halos) {
      const toward = eye.clone().sub(source.position).normalize();
      const side = toward.z * Math.sign(source.position.z);
      const facing =
        type === 'tail'
          ? 0.75 * toward.x + 0.66 * side
          : -0.85 * toward.x + 0.31 * side + 0.3 * toward.y;
      source.material.opacity = opacity * THREE.MathUtils.smoothstep(facing, 0.02, 0.63);
    }
    for (const { block, foot } of fixtures) {
      const projection = foot.dot(eye);
      block.visible =
        projection < foot.lengthSq() * 0.76 ||
        Math.abs(foot.x * eye.z - foot.z * eye.x) > eye.length() * 3.05;
    }
  }
  function drawPhoto(view, scale) {
    const side = view === 'side';
    const axis = side
      ? new THREE.Vector3(0.295, 0.116, 1)
      : new THREE.Vector3(view === 'front' ? -1 : 1, 0.13, 0);
    photoCamera.aspect = canvas.clientWidth / canvas.clientHeight;
    const distance = (side ? 4.63 : 2.94) / (scale * photoCamera.aspect * 0.518);
    photoCamera.position.set(0, 0.66, 0).addScaledVector(axis.normalize(), distance);
    photoCamera.lookAt(0, 0.66, 0);
    const z = zoomPhoto.scale,
      shift = zoomPhoto.offset;
    const w = canvas.clientWidth,
      h = canvas.clientHeight;
    photoCamera.setViewOffset(
      w * z,
      h * z,
      (w * (z - 1 - shift.x)) / 2,
      (h * (z - 1 + shift.y)) / 2,
      w,
      h,
    );
    update(photoCamera);
    renderer.render(street, photoCamera);
  }
  return { lights, world: street, update, drawPhoto, attachLamps };
}
