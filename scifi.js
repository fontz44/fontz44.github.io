/* ============================================================
   首页 3D 非欧几何场景 · Three.js
   庞加莱圆盘 / 莫比乌斯环 / 黎曼球面 / 多色粒子场
   尊重 prefers-reduced-motion；Three.js 已本地打包
   ============================================================ */

(function () {
  'use strict';

  var canvas = document.getElementById('hyperbolic-grid');
  if (!canvas) return;

  if (!window.THREE) {
    canvas.classList.add('webgl-fallback');
    return;
  }

  var THREE = window.THREE;
  var reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var renderer;

  try {
    renderer = new THREE.WebGLRenderer({
      canvas: canvas,
      antialias: true,
      alpha: true,
      powerPreference: 'high-performance'
    });
  } catch (err) {
    canvas.classList.add('webgl-fallback');
    return;
  }

  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.setClearColor(0x000000, 0);
  renderer.outputEncoding = THREE.sRGBEncoding;
  canvas.dataset.renderer = 'three';
  canvas.dataset.frames = '0';
  canvas.dataset.scene = 'poincare-mobius-riemann';

  var scene = new THREE.Scene();
  var camera = new THREE.PerspectiveCamera(42, 1, 0.1, 120);
  camera.position.set(0, 0, 9);

  var root = new THREE.Group();
  scene.add(root);

  var CYAN = 0x06b6d4;
  var BLUE = 0x2563eb;
  var VIOLET = 0x7c3aed;
  var MAGENTA = 0xec4899;
  var AMBER = 0xf59e0b;
  var PALETTE = [CYAN, BLUE, VIOLET, MAGENTA, AMBER];

  var portal = new THREE.Group();
  portal.position.set(0, 0, 0);
  root.add(portal);

  var diskGroup = new THREE.Group();
  diskGroup.rotation.x = -0.08;
  portal.add(diskGroup);

  var DISK_RADIUS = 2.2;

  function makeLine(points, color, opacity, dashed) {
    var geometry = new THREE.BufferGeometry().setFromPoints(points);
    var material;
    if (dashed) {
      material = new THREE.LineDashedMaterial({
        color: color,
        transparent: true,
        opacity: opacity,
        dashSize: 0.08,
        gapSize: 0.13,
        blending: THREE.NormalBlending,
        depthWrite: false
      });
    } else {
      material = new THREE.LineBasicMaterial({
        color: color,
        transparent: true,
        opacity: opacity,
        blending: THREE.NormalBlending,
        depthWrite: false
      });
    }
    var line = new THREE.Line(geometry, material);
    if (dashed) line.computeLineDistances();
    return line;
  }

  function circlePoints(radius, segments) {
    var points = [];
    for (var i = 0; i <= segments; i++) {
      var angle = (i / segments) * Math.PI * 2;
      points.push(new THREE.Vector3(Math.cos(angle) * radius, Math.sin(angle) * radius, 0));
    }
    return points;
  }

  function addDisk() {
    var boundary = makeLine(circlePoints(DISK_RADIUS, 160), CYAN, 0.9, false);
    diskGroup.add(boundary);

    var outerHalo = makeLine(circlePoints(DISK_RADIUS * 1.08, 160), VIOLET, 0.35, true);
    diskGroup.add(outerHalo);

    for (var k = 1; k <= 7; k++) {
      var radius = DISK_RADIUS * Math.tanh(k * 0.42);
      var color = PALETTE[(k - 1) % PALETTE.length];
      diskGroup.add(makeLine(circlePoints(radius, 128), color, 0.48, false));
    }

    var d = 1.3;
    var arcRadius = Math.sqrt(d * d - 1) * DISK_RADIUS;

    for (var a = 0; a < 24; a++) {
      var angle = (a / 24) * Math.PI;
      var centerX = Math.cos(angle) * d * DISK_RADIUS;
      var centerY = Math.sin(angle) * d * DISK_RADIUS;
      var points = [];
      var segments = 160;

      for (var i = 0; i <= segments; i++) {
        var theta = (i / segments) * Math.PI * 2;
        var x = centerX + Math.cos(theta) * arcRadius;
        var y = centerY + Math.sin(theta) * arcRadius;
        if (Math.sqrt(x * x + y * y) <= DISK_RADIUS * 1.002) {
          points.push(new THREE.Vector3(x, y, 0));
        } else if (points.length > 1) {
          diskGroup.add(makeLine(points, PALETTE[a % PALETTE.length], 0.38, false));
          points = [];
        } else {
          points = [];
        }
      }
      if (points.length > 1) {
        diskGroup.add(makeLine(points, PALETTE[a % PALETTE.length], 0.38, false));
      }
    }

    var centerGlow = new THREE.Mesh(
      new THREE.CircleGeometry(0.075, 32),
      new THREE.MeshBasicMaterial({
        color: MAGENTA,
        transparent: true,
        opacity: 0.95,
        blending: THREE.NormalBlending,
        depthWrite: false
      })
    );
    centerGlow.position.z = 0.02;
    diskGroup.add(centerGlow);

    var ringDotsGeometry = new THREE.BufferGeometry();
    var dots = [];
    for (var n = 0; n < 18; n++) {
      var dotAngle = (n / 18) * Math.PI * 2;
      dots.push(
        Math.cos(dotAngle) * DISK_RADIUS * 1.02,
        Math.sin(dotAngle) * DISK_RADIUS * 1.02,
        0
      );
    }
    ringDotsGeometry.setAttribute('position', new THREE.Float32BufferAttribute(dots, 3));
    var ringDots = new THREE.Points(
      ringDotsGeometry,
      new THREE.PointsMaterial({
        color: AMBER,
        size: 0.035,
        transparent: true,
        opacity: 0.8,
        blending: THREE.NormalBlending,
        depthWrite: false
      })
    );
    diskGroup.add(ringDots);
  }

  addDisk();

  function createMobius() {
    var group = new THREE.Group();
    var uSegments = 140;
    var vSegments = 10;
    var radius = 1.35;
    var width = 0.48;
    var vertices = [];
    var indices = [];

    for (var i = 0; i <= uSegments; i++) {
      var u = (i / uSegments) * Math.PI * 2;
      for (var j = 0; j <= vSegments; j++) {
        var v = (j / vSegments - 0.5) * 2 * width;
        var x = (radius + v * Math.cos(u / 2)) * Math.cos(u);
        var y = (radius + v * Math.cos(u / 2)) * Math.sin(u);
        var z = v * Math.sin(u / 2);
        vertices.push(x, y, z);
      }
    }

    for (var row = 0; row < uSegments; row++) {
      for (var col = 0; col < vSegments; col++) {
        var a = row * (vSegments + 1) + col;
        var b = a + vSegments + 1;
        indices.push(a, b, a + 1, b, b + 1, a + 1);
      }
    }

    var geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.Float32BufferAttribute(vertices, 3));
    geometry.setIndex(indices);

    var mesh = new THREE.Mesh(
      geometry,
      new THREE.MeshBasicMaterial({
        color: VIOLET,
        wireframe: true,
        transparent: true,
        opacity: 0.28,
        blending: THREE.NormalBlending,
        depthWrite: false
      })
    );
    group.add(mesh);

    var edgeMaterial = new THREE.LineBasicMaterial({
      color: MAGENTA,
      transparent: true,
      opacity: 0.55,
      blending: THREE.NormalBlending,
      depthWrite: false
    });

    var edgePoints = [];
    for (var e = 0; e <= uSegments; e++) {
      var uu = (e / uSegments) * Math.PI * 2;
      var vv = width;
      edgePoints.push(new THREE.Vector3(
        (radius + vv * Math.cos(uu / 2)) * Math.cos(uu),
        (radius + vv * Math.cos(uu / 2)) * Math.sin(uu),
        vv * Math.sin(uu / 2)
      ));
    }
    group.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints(edgePoints), edgeMaterial));

    group.position.set(-1.15, -1.05, 1.15);
    group.rotation.x = 0.85;
    group.rotation.y = 0.25;
    group.scale.setScalar(0.78);
    portal.add(group);
    return group;
  }

  var mobius = createMobius();

  function createRiemannSphere() {
    var geometry = new THREE.WireframeGeometry(new THREE.SphereGeometry(0.62, 22, 14));
    var material = new THREE.LineBasicMaterial({
      color: CYAN,
      transparent: true,
      opacity: 0.42,
      blending: THREE.NormalBlending,
      depthWrite: false
    });
    var sphere = new THREE.LineSegments(geometry, material);
    sphere.position.set(1.55, 1.35, -0.8);
    portal.add(sphere);
    return sphere;
  }

  var sphere = createRiemannSphere();

  var orbitRingPoints = [];
  for (var o = 0; o <= 220; o++) {
    var oa = (o / 220) * Math.PI * 2;
    orbitRingPoints.push(new THREE.Vector3(Math.cos(oa) * 2.72, Math.sin(oa) * 2.72, -0.2));
  }
  var orbitRing = makeLine(orbitRingPoints, AMBER, 0.45, true);
  portal.add(orbitRing);

  function createParticles() {
    var count = 520;
    var positions = new Float32Array(count * 3);
    var colors = new Float32Array(count * 3);
    var color = new THREE.Color();

    for (var i = 0; i < count; i++) {
      var radius = 1.2 + Math.random() * 5.5;
      var theta = Math.random() * Math.PI * 2;
      var z = (Math.random() - 0.5) * 4.5;
      var spread = Math.sqrt(Math.max(0, 1 - (z * z) / (4.5 * 4.5)));
      positions[i * 3] = Math.cos(theta) * radius * spread;
      positions[i * 3 + 1] = Math.sin(theta) * radius * spread * 0.72;
      positions[i * 3 + 2] = z;

      color.setHex(PALETTE[Math.floor(Math.random() * PALETTE.length)]);
      colors[i * 3] = color.r;
      colors[i * 3 + 1] = color.g;
      colors[i * 3 + 2] = color.b;
    }

    var geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    geometry.setAttribute('color', new THREE.BufferAttribute(colors, 3));

    var material = new THREE.PointsMaterial({
      size: 0.028,
      transparent: true,
      opacity: 0.72,
      vertexColors: true,
      blending: THREE.NormalBlending,
      depthWrite: false
    });

    var points = new THREE.Points(geometry, material);
    points.position.x = 1.2;
    portal.add(points);
    return points;
  }

  var particles = createParticles();

  var pointer = { x: 0, y: 0 };
  var hero = canvas.parentNode;
  var clock = new THREE.Clock();
  var baseScale = 1;
  var frameId = 0;
  var lastDraw = 0;
  var heroVisible = true;

  function resize() {
    var rect = hero.getBoundingClientRect();
    var width = Math.max(1, rect.width);
    var height = Math.max(1, rect.height);
    renderer.setSize(width, height, false);
    camera.aspect = width / height;
    camera.updateProjectionMatrix();

    var aspect = width / height;
    if (aspect < 0.8) {
      root.position.set(0.85, 0.3, 0);
      baseScale = 0.72;
    } else if (aspect < 1.4) {
      root.position.set(1.25, 0.18, 0);
      baseScale = 0.9;
    } else {
      root.position.set(3.15, 0.12, 0);
      baseScale = 1;
    }
    root.scale.setScalar(baseScale);
    renderer.render(scene, camera);
  }

  function animate() {
    if (!heroVisible) {
      frameId = 0;
      return;
    }
    frameId = window.requestAnimationFrame(animate);
    if (document.hidden) return;
    var now = performance.now();
    if (now - lastDraw < 33) return;
    lastDraw = now;

    var time = clock.getElapsedTime();
    diskGroup.rotation.z = time * 0.035;
    diskGroup.rotation.x = -0.08 + Math.sin(time * 0.22) * 0.035;
    mobius.rotation.x = 0.85 + time * 0.16;
    mobius.rotation.y = 0.25 + time * 0.12;
    sphere.rotation.y = time * 0.18;
    sphere.rotation.x = Math.sin(time * 0.3) * 0.2;
    orbitRing.rotation.z = -time * 0.08;
    particles.rotation.y = time * 0.014;
    portal.scale.setScalar(1 + Math.sin(time * 0.8) * 0.012);
    root.rotation.y += (pointer.x * 0.16 - root.rotation.y) * 0.045;
    root.rotation.x += (pointer.y * 0.10 - root.rotation.x) * 0.045;
    renderer.render(scene, camera);
    canvas.dataset.frames = String(Number(canvas.dataset.frames || 0) + 1);
  }

  function start() {
    if (reduceMotion) {
      renderer.render(scene, camera);
      return;
    }
    if (frameId) return;
    lastDraw = 0;
    frameId = window.requestAnimationFrame(animate);
  }

  hero.addEventListener('pointermove', function (event) {
    if (reduceMotion) return;
    var rect = hero.getBoundingClientRect();
    pointer.x = ((event.clientX - rect.left) / rect.width - 0.5) * 2;
    pointer.y = -(((event.clientY - rect.top) / rect.height - 0.5) * 2);
  }, { passive: true });

  hero.addEventListener('pointerleave', function () {
    pointer.x = 0;
    pointer.y = 0;
  });

  document.addEventListener('visibilitychange', function () {
    if (!document.hidden) lastDraw = 0;
  });

  if (window.ResizeObserver) {
    new ResizeObserver(resize).observe(hero);
  } else {
    window.addEventListener('resize', resize);
  }

  resize();
  start();

  if (window.IntersectionObserver) {
    new IntersectionObserver(function (entries) {
      heroVisible = !!(entries[0] && entries[0].isIntersecting);
      if (heroVisible) {
        start();
      } else if (frameId) {
        window.cancelAnimationFrame(frameId);
        frameId = 0;
      }
    }, { threshold: 0.01 }).observe(hero);
  }
})();