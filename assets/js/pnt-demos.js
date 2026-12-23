/* Interactive 3D demos for the LuPNT page and the Lunar PNT Primer.
   Data: assets/data/*.json, simulated with LuPNT.
   Earth: assets/data/earth_blue_marble.jpg, from NASA's Blue Marble.
   Moon: assets/data/moon_relief.jpg, shaded relief made from the LOLA elevation map in NASA's CGI Moon Kit. */
(function () {
  'use strict';

  var PLOTLY = 'https://cdn.jsdelivr.net/npm/plotly.js-gl3d-dist-min@2.35.2/plotly-gl3d.min.js';
  var PLOTLY_SRI = 'sha384-2iqtxZG7QVTVIK1aD3fKbwQfCo/3iDyYom8ASNY8N8jdnpWBRncRnKFPZU95loka';
  var BLUE = '#257de0', ORANGE = '#f47230', AQUA = '#00b894', YELLOW = '#f2a600';
  var INK = '#0b0b0b', MUTED = '#5f5f5f', GRID = '#e7e7e7', IDLE = '#6f7785', SPACE = '#05070d', WHITE = '#ffffff';
  var FONT = { family: 'Helvetica, Arial, sans-serif', size: 12, color: MUTED };
  var REDUCED = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
  var CONFIG = { displayModeBar: false, responsive: true, scrollZoom: false };

  /* ---------- helpers ---------- */
  var loading;
  function loadPlotly() {
    loading = loading || new Promise(function (resolve, reject) {
      var s = document.createElement('script');
      s.src = PLOTLY; s.integrity = PLOTLY_SRI; s.crossOrigin = 'anonymous';
      s.onload = resolve; s.onerror = reject;
      document.head.appendChild(s);
    });
    return loading;
  }
  function el(tag, cls, text) {
    var e = document.createElement(tag);
    if (cls) e.className = cls;
    if (text) e.textContent = text;
    return e;
  }
  function button(text, onclick) {
    var b = el('button', 'pnt-demo__btn', text);
    b.type = 'button';
    b.addEventListener('click', onclick);
    return b;
  }
  /* Global map (longitude -180 to 180, latitude 90 to -90). Resolves to null if it cannot be loaded. */
  var mapJobs = {};
  function loadMap(src, rgb) {
    mapJobs[src] = mapJobs[src] || new Promise(function (resolve) {
      var im = new Image();
      im.onload = function () {
        var c = el('canvas'), g = c.getContext('2d'), n = rgb ? 3 : 1;
        c.width = im.naturalWidth; c.height = im.naturalHeight; g.drawImage(im, 0, 0);
        var d = g.getImageData(0, 0, c.width, c.height).data, v = new Uint8Array(c.width * c.height * n);
        for (var i = 0; i < c.width * c.height; i++) for (var h = 0; h < n; h++) v[n * i + h] = d[4 * i + h];
        resolve({ w: c.width, h: c.height, v: v, rgb: !!rgb });
      };
      im.onerror = function () { resolve(null); };
      im.src = src;
    });
    return mapJobs[src];
  }
  function loadMoon() { return loadMap('/assets/data/moon_relief.jpg'); }
  function loadEarth() { return loadMap('/assets/data/earth_blue_marble.jpg', true); }
  /* Decorative stars in fixed directions, the same on every visit */
  var STARS = (function () {
    var seed = 7, out = [];
    function rnd() { seed = (seed * 16807) % 2147483647; return seed / 2147483647; }
    for (var i = 0; i < 1800; i++) {
      var z = 2 * rnd() - 1, a = 2 * Math.PI * rnd(), q = Math.sqrt(1 - z * z), m = Math.pow(rnd(), 5);
      out.push({ d: [q * Math.cos(a), q * Math.sin(a), z], size: 0.5 + 1.1 * m, alpha: 0.3 + 0.7 * m, color: ['#ffffff', '#cfe0ff', '#ffe9cf'][Math.floor(3 * rnd())] });
    }
    return out;
  })();
  function drawStars(g, W, H, right, up, toward) {
    var f = H / 2 / Math.tan(Math.PI / 6);
    g.fillStyle = SPACE; g.fillRect(0, 0, W, H);
    STARS.forEach(function (s) {
      var w = -(s.d[0] * toward[0] + s.d[1] * toward[1] + s.d[2] * toward[2]);
      if (w < 0.15) return;
      var x = W / 2 + f * (s.d[0] * right[0] + s.d[1] * right[1] + s.d[2] * right[2]) / w;
      var y = H / 2 - f * (s.d[0] * up[0] + s.d[1] * up[1] + s.d[2] * up[2]) / w;
      if (x < 0 || y < 0 || x > W || y > H) return;
      g.globalAlpha = s.alpha; g.fillStyle = s.color;
      g.beginPath(); g.arc(x, y, s.size, 0, 2 * Math.PI); g.fill();
    });
    g.globalAlpha = 1;
  }
  /* Starfield behind a Plotly 3D scene that follows its camera */
  function starfield(plot) {
    var cv = el('canvas', 'pnt-demo__stars'), g = cv.getContext('2d'), cam = plot.layout.scene.camera;
    plot.parentNode.insertBefore(cv, plot);
    function paint() {
      var r = window.devicePixelRatio || 1, W = plot.clientWidth, H = plot.clientHeight;
      cv.width = Math.round(W * r); cv.height = Math.round(H * r); g.setTransform(r, 0, 0, r, 0, 0);
      var c = cam.center || { x: 0, y: 0, z: 0 }, u = cam.up || { x: 0, y: 0, z: 1 };
      var toward = unit([cam.eye.x - c.x, cam.eye.y - c.y, cam.eye.z - c.z]);
      var right = unit(cross([u.x, u.y, u.z], toward));
      drawStars(g, W, H, right, cross(toward, right), toward);
    }
    function moved(e) { if (e && e['scene.camera']) { cam = e['scene.camera']; paint(); } }
    plot.on('plotly_relayouting', moved); plot.on('plotly_relayout', moved);
    window.addEventListener('resize', paint);
    paint();
  }
  /* Surface grid of a sphere */
  function sphere(c, r, nu, nv) {
    var x = [], y = [], z = [];
    for (var i = 0; i <= nv; i++) {
      var th = Math.PI * i / nv, a = [], b = [], d = [];
      for (var j = 0; j <= nu; j++) {
        var ph = 2 * Math.PI * j / nu;
        a.push(c[0] + r * Math.sin(th) * Math.cos(ph));
        b.push(c[1] + r * Math.sin(th) * Math.sin(ph));
        d.push(c[2] + r * Math.cos(th));
      }
      x.push(a); y.push(b); z.push(d);
    }
    return { x: x, y: y, z: z };
  }
  function surface(s, color, opacity) {
    return {
      type: 'surface', x: s.x, y: s.y, z: s.z, opacity: opacity, showscale: false, hoverinfo: 'skip',
      colorscale: [[0, color], [1, color]], contours: { x: { highlight: false }, y: { highlight: false }, z: { highlight: false } },
      lighting: { ambient: 0.65, diffuse: 0.6, specular: 0.05, roughness: 0.9 }
    };
  }
  function scene(range, eye, center) {
    var ax = function (r) {
      return { range: r, visible: false, showspikes: false };
    };
    var sx = range.x[1] - range.x[0], sy = range.y[1] - range.y[0], sz = range.z[1] - range.z[0];
    var m = Math.max(sx, sy, sz);
    return {
      xaxis: ax(range.x), yaxis: ax(range.y), zaxis: ax(range.z),
      aspectmode: 'manual', aspectratio: { x: sx / m, y: sy / m, z: sz / m },
      bgcolor: 'rgba(0,0,0,0)', camera: { eye: eye, center: center || { x: 0, y: 0, z: 0 }, up: { x: 0, y: 0, z: 1 } }, uirevision: 'keep', dragmode: 'orbit'
    };
  }
  function layout3d(sc) {
    return { scene: sc, margin: { l: 0, r: 0, t: 0, b: 0 }, showlegend: false, font: FONT, paper_bgcolor: 'rgba(0,0,0,0)', uirevision: 'keep' };
  }
  /* Pause redraws while a plot is being rotated, so the drag is not interrupted */
  function trackDrag(node, state) {
    node.addEventListener('pointerdown', function () { state.dragging = true; });
    window.addEventListener('pointerup', function () { state.dragging = false; });
    window.addEventListener('pointercancel', function () { state.dragging = false; });
  }
  /* Run tick(dt seconds) while visible and playing */
  function runner(root, state, tick, minStep) {
    var last = 0, busy = false;
    new IntersectionObserver(function (en) { state.visible = en[en.length - 1].isIntersecting; }, { threshold: 0.1 }).observe(root);
    (function loop(now) {
      requestAnimationFrame(loop);
      if (busy) return;
      var dt = (now - last) / 1000;
      if (dt < (minStep || 0)) return;
      last = now;
      if (!state.playing || !state.visible || state.dragging) return;
      busy = true;
      Promise.resolve(tick(Math.min(dt, 0.25))).then(function () { busy = false; }, function () { busy = false; });
    })(0);
  }

  /* ---------- Constellation + GDOP ---------- */
  function constellationDemo(root, data, map) {
    var N = data.steps, state = { k: 0, playing: !REDUCED, user: 'pole' };
    var CONS = [
      { id: 'elfo', name: 'South-favoring ELFOs', color: BLUE },
      { id: 'global', name: 'Global circular orbits', color: ORANGE }
    ];
    var USERS = [{ id: 'pole', name: 'South Pole' }, { id: 'equator', name: 'Equator' }];

    var bar = el('div', 'pnt-demo__bar');
    var play = button('Pause', function () { state.playing = !state.playing; label(); });
    function label() { play.textContent = state.playing ? 'Pause' : 'Play'; }
    label();
    var slider = el('input', 'pnt-demo__slider');
    slider.type = 'range'; slider.min = 0; slider.max = N; slider.step = 1; slider.value = 0;
    slider.setAttribute('aria-label', 'Time of day');
    slider.addEventListener('input', function () { state.playing = false; label(); state.k = +slider.value; draw(); });
    var clock = el('span', 'pnt-demo__clock');
    bar.appendChild(play); bar.appendChild(slider); bar.appendChild(clock);

    var pick = el('div', 'pnt-demo__bar');
    pick.appendChild(el('span', 'pnt-demo__label', 'Show satellites in view from:'));
    USERS.forEach(function (u) {
      u.btn = button(u.name, function () { state.user = u.id; mark(); draw(); });
      pick.appendChild(u.btn);
    });
    function mark() { USERS.forEach(function (u) { u.btn.setAttribute('aria-pressed', String(u.id === state.user)); }); }
    mark();

    var top = el('div', 'pnt-demo__grid'), low = el('div', 'pnt-demo__grid');
    CONS.forEach(function (c) {
      var p = el('div', 'pnt-demo__panel');
      var h = el('div', 'pnt-demo__title'), dot = el('span', 'pnt-demo__dot');
      dot.style.background = c.color; h.appendChild(dot); h.appendChild(document.createTextNode(c.name));
      c.read = el('div', 'pnt-demo__read'); c.plot = el('div', 'pnt-demo__scene');
      var sky = el('div', 'pnt-demo__sky'); sky.appendChild(c.plot);
      p.appendChild(h); p.appendChild(c.read); p.appendChild(sky); top.appendChild(p);
    });
    USERS.forEach(function (u) {
      var p = el('div', 'pnt-demo__panel');
      p.appendChild(el('div', 'pnt-demo__title', 'GDOP at the ' + u.name + ' (dashed: limit of 6)'));
      u.plot = el('div', 'pnt-demo__chart'); p.appendChild(u.plot); low.appendChild(p);
    });
    root.textContent = '';
    [pick, top, bar, low].forEach(function (n) { root.appendChild(n); });

    function satellites(c, k) {
      var out = [];
      data.cons[c.id].planes.forEach(function (path) {
        for (var j = 0; j < 4; j++) out.push(path[(k + j * N / 4) % N]);
      });
      return out;
    }
    function frame(c, k) {
      var u = data.users[state.user][k], r = Math.hypot(u[0], u[1], u[2]);
      var s = { x: [], y: [], z: [], color: [], lx: [], ly: [], lz: [], u: u };
      satellites(c, k).forEach(function (p) {
        var d = [p[0] - u[0], p[1] - u[1], p[2] - u[2]];
        var sinEl = (d[0] * u[0] + d[1] * u[1] + d[2] * u[2]) / (r * Math.hypot(d[0], d[1], d[2]));
        var seen = sinEl > Math.sin(5 * Math.PI / 180);
        s.x.push(p[0]); s.y.push(p[1]); s.z.push(p[2]); s.color.push(seen ? c.color : IDLE);
        if (seen) { s.lx.push(u[0], p[0], null); s.ly.push(u[1], p[1], null); s.lz.push(u[2], p[2], null); }
      });
      return s;
    }

    /* The scene does not rotate, so the map turns with the Moon (about 13 degrees per day) in 3 degree steps */
    var NU = 120, NV = 60, moonStep = 0;
    function turn(k) { var u = data.users.equator[k]; return Math.round(Math.atan2(u[1], u[0]) * NU / (2 * Math.PI)); }
    function moonColors(step) {
      var out = [];
      for (var i = 0; i <= NV; i++) {
        var row = [], y = Math.min(map.h - 1, Math.floor(i / NV * map.h));
        for (var j = 0; j <= NU; j++) {
          var x = Math.floor((((j - step) / NU + 0.5) % 1 + 1) % 1 * map.w);
          row.push(map.v[y * map.w + x]);
        }
        out.push(row);
      }
      return out;
    }
    function moonTrace() {
      var tr = surface(sphere([0, 0, 0], data.moon, NU, NV), '#a9a9ad', 1);
      if (map) {
        tr.surfacecolor = moonColors(0); tr.cmin = 0; tr.cmax = 255; tr.colorscale = [[0, '#000000'], [1, '#ffffff']];
        tr.lighting = { ambient: 0.9, diffuse: 0.25, specular: 0, roughness: 1 };
      }
      return tr;
    }
    var jobs = [], range = { x: [-13, 13], y: [-13, 13], z: [-17, 10.5] };
    CONS.forEach(function (c) {
      var f = frame(c, 0), traces = [moonTrace()];
      traces.push({ type: 'scatter3d', mode: 'lines', x: f.lx, y: f.ly, z: f.lz, line: { color: WHITE, width: 1.5 }, opacity: 0.4, hoverinfo: 'skip' });
      traces.push({ type: 'scatter3d', mode: 'markers', x: f.x, y: f.y, z: f.z, marker: { size: 6, color: f.color, line: { color: '#fff', width: 1 } }, hoverinfo: 'skip' });
      traces.push({ type: 'scatter3d', mode: 'markers', x: [f.u[0]], y: [f.u[1]], z: [f.u[2]], marker: { size: 6, color: WHITE, symbol: 'diamond', line: { color: INK, width: 1 } }, hoverinfo: 'skip' });
      data.cons[c.id].planes.forEach(function (path) {
        var q = path.concat([path[0]]);
        traces.push({
          type: 'scatter3d', mode: 'lines', x: q.map(function (p) { return p[0]; }), y: q.map(function (p) { return p[1]; }), z: q.map(function (p) { return p[2]; }),
          line: { color: c.color, width: 3 }, opacity: 0.85, hoverinfo: 'skip'
        });
      });
      trackDrag(c.plot, state);
      jobs.push(Plotly.newPlot(c.plot, traces, layout3d(scene(range, { x: 0.98, y: 0.86, z: 0.14 }, { x: 0, y: 0, z: -0.06 })), CONFIG));
    });
    var hours = [];
    for (var i = 0; i <= N; i++) hours.push(i * data.period_h / N);
    USERS.forEach(function (u) {
      var tr = CONS.map(function (c) {
        return { type: 'scatter', mode: 'lines', name: c.name, x: hours, y: data.cons[c.id][u.id], line: { color: c.color, width: 2 }, connectgaps: false, hovertemplate: '%{y:.1f}' };
      });
      tr.push({ type: 'scatter', mode: 'lines', x: [0, 0], y: [0, 15], line: { color: INK, width: 1 }, hoverinfo: 'skip' });
      jobs.push(Plotly.newPlot(u.plot, tr, {
        margin: { l: 38, r: 10, t: 8, b: 36 }, showlegend: false, font: FONT, hovermode: 'x unified', dragmode: false,
        paper_bgcolor: 'rgba(0,0,0,0)', plot_bgcolor: 'rgba(0,0,0,0)',
        xaxis: { title: { text: 'Hours', standoff: 6 }, range: [0, 24], tickvals: [0, 6, 12, 18, 24], ticktext: ['0', '6', '12', '18', '24'], gridcolor: GRID, zeroline: false, hoverformat: '.1f', fixedrange: true },
        yaxis: { range: [0, 15], tickvals: [0, 3, 6, 9, 12, 15], gridcolor: GRID, zeroline: false, fixedrange: true },
        shapes: [{ type: 'line', x0: 0, x1: 24, y0: 6, y1: 6, line: { color: MUTED, width: 1, dash: 'dash' } }]
      }, CONFIG));
    });

    function draw() {
      var k = Math.floor(state.k), h = k * data.period_h / N;
      slider.value = k;
      clock.textContent = 'Hour ' + h.toFixed(1);
      var p = [], step = turn(k), colors = map && step !== moonStep ? moonColors(step) : null;
      CONS.forEach(function (c) {
        var f = frame(c, k), g = data.cons[c.id][state.user][k], n = data.cons[c.id][state.user + '_n'][k];
        c.read.textContent = n + ' in view, GDOP ' + (g === null ? 'not available' : g.toFixed(1));
        p.push(Plotly.restyle(c.plot, { x: [f.lx, f.x, [f.u[0]]], y: [f.ly, f.y, [f.u[1]]], z: [f.lz, f.z, [f.u[2]]], 'marker.color': [undefined, f.color, WHITE] }, [1, 2, 3]));
        if (map && step !== moonStep) p.push(Plotly.restyle(c.plot, { surfacecolor: [colors] }, [0]));
      });
      moonStep = step;
      USERS.forEach(function (u) { p.push(Plotly.restyle(u.plot, { x: [[h, h]] }, [2])); });
      return Promise.all(p);
    }
    return Promise.all(jobs).then(function () { CONS.forEach(function (c) { starfield(c.plot); }); return draw(); }).then(function () {
      runner(root, state, function (dt) { state.k = (state.k + dt * N / 24) % (N + 1); return draw(); }, 0.045);
    });
  }

  /* ---------- Positioning with four spheres ---------- */
  function sub(a, b) { return [a[0] - b[0], a[1] - b[1], a[2] - b[2]]; }
  function add(a, b, s) { return [a[0] + s * b[0], a[1] + s * b[1], a[2] + s * b[2]]; }
  function dot(a, b) { return a[0] * b[0] + a[1] * b[1] + a[2] * b[2]; }
  function cross(a, b) { return [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]]; }
  function norm(a) { return Math.sqrt(dot(a, a)); }
  function unit(a) { var n = norm(a); return [a[0] / n, a[1] / n, a[2] / n]; }
  /* The two points where three spheres meet */
  function trilaterate(s, r) {
    var ex = unit(sub(s[1], s[0])), d = norm(sub(s[1], s[0])), v = sub(s[2], s[0]), i = dot(ex, v);
    var ey = unit(add(v, ex, -i)), ez = cross(ex, ey), j = dot(ey, v);
    var x = (r[0] * r[0] - r[1] * r[1] + d * d) / (2 * d);
    var y = (r[0] * r[0] - r[2] * r[2] + i * i + j * j) / (2 * j) - i * x / j;
    var h = Math.sqrt(Math.max(0, r[0] * r[0] - x * x - y * y));
    var p = add(add(s[0], ex, x), ey, y);
    return [add(p, ez, h), add(p, ez, -h)];
  }
  function intersectionCircle(a, ra, b, rb) {
    var ax = unit(sub(b, a)), d = norm(sub(b, a)), x = (ra * ra - rb * rb + d * d) / (2 * d);
    var rho = Math.sqrt(Math.max(0, ra * ra - x * x)), c = add(a, ax, x);
    var u = unit(cross(ax, Math.abs(ax[2]) < 0.9 ? [0, 0, 1] : [1, 0, 0])), w = cross(ax, u), o = { x: [], y: [], z: [] };
    for (var i = 0; i <= 90; i++) {
      var t = 2 * Math.PI * i / 90, p = add(add(c, u, rho * Math.cos(t)), w, rho * Math.sin(t));
      o.x.push(p[0]); o.y.push(p[1]); o.z.push(p[2]);
    }
    return o;
  }

  function positioningDemo(root, map) {
    var COLORS = [BLUE, ORANGE, AQUA, YELLOW];
    var USER = [0.35, -0.45, Math.sqrt(1 - 0.35 * 0.35 - 0.45 * 0.45)];
    var SATS = [[2.3, -1.3, 1.9], [-1.5, -1.9, 2.2], [0.1, 1.5, 2.7], [0.5, -2.9, 1.5]];
    var R = SATS.map(function (s) { return norm(sub(s, USER)); });
    var B0 = 0.45; /* clock error x speed of light, exaggerated */
    var TEXT = [
      'One satellite: the measured distance places you somewhere on a sphere around it.',
      'Two satellites: you must be on both spheres, so you are somewhere on the circle where they cross.',
      'Three satellites: the circles cross at only two points. One is on the surface, and the other is far out in space.',
      'Four satellites: your clock is not perfect, so all distances are wrong by the same amount and the spheres do not meet at one point. Only the right clock correction makes all four meet, and that point is your position.'
    ];
    var DUR = [4, 5, 6, 10], GROW = 1.4, FIX0 = 3, FIX = 4;
    var CENTER = [0.3, -0.9, 1.7], EXTENT = 0;
    SATS.forEach(function (s, i) { EXTENT = Math.max(EXTENT, norm(sub(s, CENTER)) + R[i]); });
    var state = { step: 0, t: REDUCED ? 99 : 0, playing: !REDUCED, az: -0.9, el: 0.35 };

    var bar = el('div', 'pnt-demo__bar');
    var play = button('Pause', function () {
      state.playing = !state.playing;
      if (state.playing && state.t >= DUR[state.step]) { state.step = state.step === 3 ? 0 : state.step + 1; state.t = 0; }
      state.single = false; sync(); draw();
    });
    bar.appendChild(play);
    var steps = ['1 satellite', '2 satellites', '3 satellites', '4 satellites + clock'].map(function (name, i) {
      var b = button(name, function () {
        state.step = i; state.t = REDUCED ? 99 : 0; state.single = true; state.playing = !REDUCED; sync(); draw();
      });
      bar.appendChild(b); return b;
    });
    var caption = el('p', 'pnt-demo__caption'); caption.setAttribute('aria-live', 'polite');
    var cv = el('canvas', 'pnt-demo__canvas'), g = cv.getContext('2d');
    cv.tabIndex = 0; cv.setAttribute('role', 'img');
    cv.setAttribute('aria-label', '3D view of the Moon, the satellites, and spheres around them. Use the arrow keys to rotate.');
    root.textContent = '';
    [bar, caption, cv].forEach(function (n) { root.appendChild(n); });
    function sync() {
      play.textContent = state.playing ? 'Pause' : 'Play';
      steps.forEach(function (b, i) { b.setAttribute('aria-pressed', String(i === state.step)); });
      if (caption.textContent !== TEXT[state.step]) caption.textContent = TEXT[state.step];
    }
    function ease(v) { v = Math.max(0, Math.min(1, v)); return v * v * (3 - 2 * v); }

    /* Orthographic camera: a sphere is always drawn as a true circle */
    var W = 0, H = 0, view;
    function size() {
      var r = window.devicePixelRatio || 1; W = cv.clientWidth; H = cv.clientHeight;
      cv.width = Math.round(W * r); cv.height = Math.round(H * r); g.setTransform(r, 0, 0, r, 0, 0);
    }
    function setView(focus) {
      var ca = Math.cos(state.az), sa = Math.sin(state.az), ce = Math.cos(state.el), se = Math.sin(state.el);
      view = {
        right: [-sa, ca, 0], up: [-se * ca, -se * sa, ce], toward: [ce * ca, ce * sa, se],
        c: add(CENTER, sub(USER, CENTER), 0.6 * focus), k: Math.min(W, H) / 2 / EXTENT * 1.18 * (1 + 0.25 * focus)
      };
    }
    function px(p) {
      var d = sub(p, view.c);
      return [W / 2 + view.k * dot(d, view.right), H / 2 - view.k * dot(d, view.up)];
    }
    function rgba(hex, a) {
      var n = parseInt(hex.slice(1), 16);
      return 'rgba(' + (n >> 16) + ',' + ((n >> 8) & 255) + ',' + (n & 255) + ',' + a + ')';
    }
    /* Closed 3D curve; the half behind the sphere center c is drawn fainter */
    function curve(o, c, color, width, front, back) {
      var i, a, b, m, p = o.x.map(function (_, j) { return [o.x[j], o.y[j], o.z[j]]; });
      [false, true].forEach(function (near) {
        g.beginPath();
        for (i = 1; i < p.length; i++) {
          m = dot(sub(p[i], c), view.toward) >= 0;
          if (m !== near) continue;
          a = px(p[i - 1]); b = px(p[i]); g.moveTo(a[0], a[1]); g.lineTo(b[0], b[1]);
        }
        g.strokeStyle = color; g.globalAlpha = near ? front : back; g.lineWidth = width; g.lineCap = 'round'; g.stroke();
      });
      g.globalAlpha = 1;
    }
    function ring(c, r, u, w) {
      var o = { x: [], y: [], z: [] };
      for (var i = 0; i <= 60; i++) {
        var t = 2 * Math.PI * i / 60, p = add(add(c, u, r * Math.cos(t)), w, r * Math.sin(t));
        o.x.push(p[0]); o.y.push(p[1]); o.z.push(p[2]);
      }
      return o;
    }
    function ball(c, r, color, fill, line) {
      var p = px(c), q = r * view.k, grad = g.createRadialGradient(p[0] - q * 0.35, p[1] - q * 0.35, q * 0.05, p[0], p[1], q);
      grad.addColorStop(0, rgba(color, fill * 0.35)); grad.addColorStop(1, rgba(color, fill));
      g.beginPath(); g.arc(p[0], p[1], q, 0, 2 * Math.PI); g.fillStyle = grad; g.fill();
      g.strokeStyle = color; g.globalAlpha = 0.8; g.lineWidth = 1.5; g.stroke(); g.globalAlpha = 1;
      if (line) {
        curve(ring(c, r, [1, 0, 0], [0, 1, 0]), c, color, 1, 0.5, 0.18);
        curve(ring(c, r, [1, 0, 0], [0, 0, 1]), c, color, 1, 0.5, 0.18);
        curve(ring(c, r, [0, 1, 0], [0, 0, 1]), c, color, 1, 0.5, 0.18);
      }
    }
    var off = el('canvas'), og = off.getContext('2d'), img;
    function moon() {
      var p = px([0, 0, 0]), q = view.k, R3 = view.right, U = view.up, T = view.toward;
      var n = Math.ceil(2 * q * Math.min(1.5, window.devicePixelRatio || 1));
      if (off.width !== n || !img) { off.width = off.height = n; img = og.createImageData(n, n); }
      var d = img.data, o = 0;
      for (var j = 0; j < n; j++) for (var i = 0; i < n; i++, o += 4) {
        var u = (2 * i + 1) / n - 1, v = 1 - (2 * j + 1) / n, s = u * u + v * v;
        if (s >= 1) { d[o + 3] = 0; continue; }
        var w = Math.sqrt(1 - s), c = 169;
        if (map) {
          var lon = Math.atan2(R3[1] * u + U[1] * v + T[1] * w, R3[0] * u + U[0] * v + T[0] * w);
          var lat = Math.asin(Math.max(-1, Math.min(1, R3[2] * u + U[2] * v + T[2] * w)));
          var x = Math.min(map.w - 1, Math.floor((lon / (2 * Math.PI) + 0.5) * map.w));
          c = map.v[Math.min(map.h - 1, Math.floor((0.5 - lat / Math.PI) * map.h)) * map.w + x];
        }
        c *= 0.35 + 0.85 * Math.max(0, -0.4 * u + 0.4 * v + 0.82 * w);
        d[o] = d[o + 1] = d[o + 2] = c; d[o + 3] = 255 * Math.min(1, (1 - Math.sqrt(s)) * n / 2);
      }
      og.putImageData(img, 0, 0);
      g.drawImage(off, p[0] - q, p[1] - q, 2 * q, 2 * q);
    }
    function text(s, x, y, bold) {
      g.font = (bold ? 'bold ' : '') + '14px Helvetica, Arial, sans-serif';
      var w = g.measureText(s).width / 2 + 4;
      x = Math.max(w, Math.min(W - w, x));
      g.textAlign = 'center'; g.lineWidth = 4; g.lineJoin = 'round'; g.strokeStyle = 'rgba(5,7,13,0.85)'; g.strokeText(s, x, y);
      g.fillStyle = WHITE; g.fillText(s, x, y);
    }
    function point(p, r, fill, stroke) {
      var q = px(p); g.beginPath(); g.arc(q[0], q[1], r, 0, 2 * Math.PI);
      g.fillStyle = fill; g.fill(); g.lineWidth = 2; g.strokeStyle = stroke; g.stroke(); return q;
    }

    function draw() {
      var n = state.step, grow = ease(state.t / GROW), fix = n === 3 ? ease((state.t - FIX0) / FIX) : 0;
      var b = n === 3 ? B0 * grow * (1 - fix) : 0, done = grow >= 1, i, j;
      setView(fix);
      var r = R.map(function (v, k) { return k > n ? 0 : (v + b) * (k === n ? grow : 1); });
      drawStars(g, W, H, view.right, view.up, view.toward);
      moon();
      SATS.map(function (s, k) { return k; }).slice(0, n + 1)
        .sort(function (a, c) { return dot(SATS[a], view.toward) - dot(SATS[c], view.toward); })
        .forEach(function (k) { if (r[k] > 0.01) ball(SATS[k], r[k], COLORS[k], n === 3 ? 0.2 : 0.26, true); });
      for (i = 0; i <= n; i++) for (j = i + 1; j <= n; j++) {
        if (j === n && !done) continue;
        curve(intersectionCircle(SATS[i], r[i], SATS[j], r[j]), SATS[i], WHITE, j === 3 ? 1.5 : 2.5, 0.95, 0.35);
      }
      for (i = 0; i <= n; i++) {
        var q = point(SATS[i], 7, COLORS[i], '#fff');
        text('Satellite ' + (i + 1), q[0], q[1] - 13);
      }
      if (n === 2 && done) {
        var two = trilaterate(SATS, r).sort(function (a, c) { return norm(a) - norm(c); });
        var a = point(two[0], 7, SPACE, WHITE), c = point(two[1], 7, SPACE, WHITE);
        text('On the surface', a[0], a[1] + 24, true); text('In space', c[0], c[1] - 14, true);
      }
      if (n === 3 && done) {
        if (fix >= 1) { var u = point(USER, 9, WHITE, INK); text('You are here', u[0], u[1] + 28, true); }
        else {
          var est = trilaterate(SATS, r).sort(function (x, y) { return norm(sub(x, USER)) - norm(sub(y, USER)); })[0];
          var e = point(est, 7, SPACE, WHITE); text('Spheres 1\u20133 meet here, but not 4', e[0], e[1] + 26, true);
        }
      }
    }

    /* Rotate by dragging or with the arrow keys */
    var last = null;
    cv.addEventListener('pointerdown', function (e) { last = [e.clientX, e.clientY]; cv.setPointerCapture(e.pointerId); });
    cv.addEventListener('pointermove', function (e) {
      if (!last) return;
      turn((last[0] - e.clientX) * 0.01, (e.clientY - last[1]) * 0.01); last = [e.clientX, e.clientY];
    });
    ['pointerup', 'pointercancel'].forEach(function (n) { cv.addEventListener(n, function () { last = null; }); });
    cv.addEventListener('keydown', function (e) {
      var d = { ArrowLeft: [0.1, 0], ArrowRight: [-0.1, 0], ArrowUp: [0, 0.1], ArrowDown: [0, -0.1] }[e.key];
      if (d) { e.preventDefault(); turn(d[0], d[1]); }
    });
    function turn(a, b) { state.az += a; state.el = Math.max(-1.4, Math.min(1.4, state.el + b)); draw(); }
    window.addEventListener('resize', function () { size(); draw(); });

    size(); sync(); draw();
    runner(root, state, function (dt) {
      state.t += dt;
      if (!last) state.az += 0.12 * dt;
      if (state.t > DUR[state.step]) {
        if (state.single || state.step === 3) { state.t = DUR[state.step]; state.playing = false; sync(); }
        else { state.step++; state.t = 0; sync(); }
      }
      draw();
    });
  }

  /* ---------- Shared canvas tools for the primer figures ---------- */
  var RED = '#ff6b6b';
  function lerp(a, b, f) { return a + (b - a) * f; }
  function mix(p, q, f) { return [lerp(p[0], q[0], f), lerp(p[1], q[1], f), lerp(p[2], q[2], f)]; }
  function smooth(v) { v = Math.max(0, Math.min(1, v)); return v * v * (3 - 2 * v); }
  function at(list, x) {
    var i = Math.max(0, Math.min(list.length - 1, Math.floor(x))), j = Math.min(list.length - 1, i + 1), f = Math.max(0, Math.min(1, x - i));
    return typeof list[i] === 'number' ? lerp(list[i], list[j], f) : mix(list[i], list[j], f);
  }
  function fit(cv) {
    var r = window.devicePixelRatio || 1, W = cv.clientWidth, H = cv.clientHeight, g = cv.getContext('2d');
    if (cv.width !== Math.round(W * r) || cv.height !== Math.round(H * r)) { cv.width = Math.round(W * r); cv.height = Math.round(H * r); }
    g.setTransform(r, 0, 0, r, 0, 0);
    return g;
  }
  /* 3D view on a canvas, orthographic. cam = {az, el} can be shared between views. */
  function view3d(cls, label, cam, redraw) {
    var cv = el('canvas', 'pnt-demo__canvas ' + cls), last = null, globes = {}, V = { cv: cv, cam: cam, bodies: [] };
    cv.tabIndex = 0; cv.setAttribute('role', 'img'); cv.setAttribute('aria-label', label + ' Use the arrow keys to rotate.');
    function turn(a, b) { cam.az += a; cam.el = Math.max(-1.5, Math.min(1.5, cam.el + b)); redraw(); }
    cv.addEventListener('pointerdown', function (e) { last = [e.clientX, e.clientY]; cv.setPointerCapture(e.pointerId); });
    cv.addEventListener('pointermove', function (e) {
      if (!last) return;
      turn((last[0] - e.clientX) * 0.01, (e.clientY - last[1]) * 0.01); last = [e.clientX, e.clientY];
    });
    ['pointerup', 'pointercancel'].forEach(function (n) { cv.addEventListener(n, function () { last = null; }); });
    cv.addEventListener('keydown', function (e) {
      var d = { ArrowLeft: [0.1, 0], ArrowRight: [-0.1, 0], ArrowUp: [0, 0.1], ArrowDown: [0, -0.1] }[e.key];
      if (d) { e.preventDefault(); turn(d[0], d[1]); }
    });
    V.dragging = function () { return !!last; };
    /* halfW and halfH: half of the width and height to fit, in scene units */
    V.begin = function (center, halfW, halfH) {
      var ca = Math.cos(cam.az), sa = Math.sin(cam.az), ce = Math.cos(cam.el), se = Math.sin(cam.el);
      V.g = fit(cv); V.W = cv.clientWidth; V.H = cv.clientHeight; V.c = center;
      V.k = Math.min(V.W / 2 / halfW, V.H / 2 / halfH);
      V.right = [-sa, ca, 0]; V.up = [-se * ca, -se * sa, ce]; V.toward = [ce * ca, ce * sa, se]; V.bodies = [];
      drawStars(V.g, V.W, V.H, V.right, V.up, V.toward);
    };
    V.px = function (p) { var d = sub(p, V.c); return [V.W / 2 + V.k * dot(d, V.right), V.H / 2 - V.k * dot(d, V.up)]; };
    V.hidden = function (p) {
      return V.bodies.some(function (b) {
        var d = sub(p, b.c), w = dot(d, V.toward), q = b.r * b.r - (dot(d, d) - w * w);
        return q > 0 && w < 0.98 * Math.sqrt(q);
      });
    };
    V.line = function (pts, color, width, alpha, dash) {
      var g = V.g, pen = false;
      g.beginPath();
      for (var i = 0; i < pts.length; i++) {
        if (!pts[i] || V.hidden(pts[i])) { pen = false; continue; }
        var q = V.px(pts[i]);
        if (pen) g.lineTo(q[0], q[1]); else g.moveTo(q[0], q[1]);
        pen = true;
      }
      g.strokeStyle = color; g.lineWidth = width; g.globalAlpha = alpha === undefined ? 1 : alpha; g.lineJoin = g.lineCap = 'round';
      g.setLineDash(dash || []); g.stroke(); g.setLineDash([]); g.globalAlpha = 1;
    };
    /* Straight segment, cut into pieces so that a body can hide part of it */
    V.link = function (a, b, color, width, alpha, dash) {
      var p = [];
      for (var i = 0; i <= 160; i++) p.push(mix(a, b, i / 160));
      V.line(p, color, width, alpha, dash);
    };
    V.dot = function (p, r, fill, alpha, stroke) {
      if (V.hidden(p)) return;
      var q = V.px(p), g = V.g;
      g.globalAlpha = alpha === undefined ? 1 : alpha; g.beginPath(); g.arc(q[0], q[1], r, 0, 2 * Math.PI); g.fillStyle = fill; g.fill();
      if (stroke) { g.lineWidth = 1.5; g.strokeStyle = stroke; g.stroke(); }
      g.globalAlpha = 1;
    };
    V.textAt = function (s, x, y, bold) {
      var g = V.g;
      g.font = (bold ? 'bold ' : '') + '13px Helvetica, Arial, sans-serif';
      var w = g.measureText(s).width / 2 + 5;
      x = Math.max(w, Math.min(V.W - w, x)); y = Math.max(16, Math.min(V.H - 6, y));
      g.textAlign = 'center'; g.lineWidth = 4; g.lineJoin = 'round'; g.strokeStyle = 'rgba(5,7,13,0.85)'; g.strokeText(s, x, y);
      g.fillStyle = WHITE; g.fillText(s, x, y);
    };
    V.text = function (s, p, dy, bold) { var q = V.px(p); V.textAt(s, q[0], q[1] + dy, bold); };
    /* Textured globe. axes: scene directions of longitude 0, longitude 90 E and the north pole. */
    V.globe = function (key, c, r, map, axes) {
      V.bodies.push({ c: c, r: r });
      var o = globes[key] = globes[key] || { cv: el('canvas') }, q = r * V.k, p = V.px(c);
      var n = Math.max(2, Math.ceil(2 * q * Math.min(1.5, window.devicePixelRatio || 1)));
      if (o.cv.width !== n || !o.img) { o.cv.width = o.cv.height = n; o.img = o.cv.getContext('2d').createImageData(n, n); }
      var X = axes ? axes[0] : [1, 0, 0], Y = axes ? axes[1] : [0, 1, 0], Z = axes ? axes[2] : [0, 0, 1], m = [];
      [X, Y, Z].forEach(function (a) { m.push(dot(a, V.right), dot(a, V.up), dot(a, V.toward)); });
      var d = o.img.data, k = 0, ch = map && map.rgb ? 3 : 1;
      for (var j = 0; j < n; j++) for (var i = 0; i < n; i++, k += 4) {
        var u = (2 * i + 1) / n - 1, v = 1 - (2 * j + 1) / n, s = u * u + v * v;
        if (s >= 1) { d[k + 3] = 0; continue; }
        var w = Math.sqrt(1 - s), light = 0.35 + 0.85 * Math.max(0, -0.4 * u + 0.4 * v + 0.82 * w), a = 0;
        if (map) {
          var lon = Math.atan2(m[3] * u + m[4] * v + m[5] * w, m[0] * u + m[1] * v + m[2] * w);
          var lat = Math.asin(Math.max(-1, Math.min(1, m[6] * u + m[7] * v + m[8] * w)));
          a = ch * (Math.min(map.h - 1, Math.floor((0.5 - lat / Math.PI) * map.h)) * map.w + Math.min(map.w - 1, Math.floor((lon / (2 * Math.PI) + 0.5) * map.w)));
        }
        for (var h = 0; h < 3; h++) d[k + h] = light * (map ? map.v[a + (ch === 3 ? h : 0)] : 169);
        d[k + 3] = 255 * Math.min(1, (1 - Math.sqrt(s)) * n / 2);
      }
      o.cv.getContext('2d').putImageData(o.img, 0, 0);
      V.g.drawImage(o.cv, p[0] - q, p[1] - q, 2 * q, 2 * q);
    };
    return V;
  }
  /* Line chart on a canvas with a time cursor. Point or drag on it to move in time.
     o: x [min, max], y [min, max], log, xticks, yticks [[value, label]], xlabel, limit, series [{x, y, color, dash}] */
  function lineChart(o, label, onScrub) {
    var cv = el('canvas', 'pnt-demo__chart'), L = o.left || 52, B = 38, T = 8, RR = 12, down = false;
    cv.setAttribute('role', 'img'); cv.setAttribute('aria-label', label);
    function fy(v) { return o.log ? Math.log(v) : v; }
    function scrub(e) {
      var b = cv.getBoundingClientRect(), f = (e.clientX - b.left - L) / (b.width - L - RR);
      onScrub(lerp(o.x[0], o.x[1], Math.max(0, Math.min(1, f))));
    }
    cv.addEventListener('pointerdown', function (e) { down = true; cv.setPointerCapture(e.pointerId); scrub(e); });
    cv.addEventListener('pointermove', function (e) { if (down) scrub(e); });
    ['pointerup', 'pointercancel'].forEach(function (n) { cv.addEventListener(n, function () { down = false; }); });
    function draw(cursor) {
      var g = fit(cv), W = cv.clientWidth, H = cv.clientHeight;
      function X(v) { return L + (v - o.x[0]) / (o.x[1] - o.x[0]) * (W - L - RR); }
      function Y(v) { return H - B - (fy(v) - fy(o.y[0])) / (fy(o.y[1]) - fy(o.y[0])) * (H - B - T); }
      g.clearRect(0, 0, W, H); g.font = '12px Helvetica, Arial, sans-serif'; g.fillStyle = MUTED; g.lineWidth = 1; g.strokeStyle = GRID;
      g.textAlign = 'right';
      o.yticks.forEach(function (t) { var y = Y(t[0]); g.beginPath(); g.moveTo(L, y); g.lineTo(W - RR, y); g.stroke(); g.fillText(t[1], L - 6, y + 4); });
      g.textAlign = 'center';
      o.xticks.forEach(function (t) { var x = X(t); g.beginPath(); g.moveTo(x, T); g.lineTo(x, H - B); g.stroke(); g.fillText(String(t), x, H - B + 15); });
      g.fillText(o.xlabel, (L + W - RR) / 2, H - 5);
      g.save(); g.beginPath(); g.rect(L, T - 2, W - L - RR + 2, H - B - T + 3); g.clip();
      o.series.forEach(function (s) {
        g.beginPath();
        for (var i = 0; i < s.x.length; i++) g[i ? 'lineTo' : 'moveTo'](X(s.x[i]), Y(o.log ? Math.max(s.y[i], o.y[0]) : s.y[i]));
        g.strokeStyle = s.color; g.lineWidth = 2; g.lineJoin = 'round'; g.setLineDash(s.dash || []); g.stroke(); g.setLineDash([]);
      });
      g.beginPath(); g.moveTo(X(cursor), T); g.lineTo(X(cursor), H - B); g.strokeStyle = INK; g.lineWidth = 1; g.stroke();
      g.restore();
      return { g: g, X: X, Y: Y };
    }
    return { node: cv, draw: draw };
  }
  function legend(items) {
    var d = el('div', 'pnt-demo__legend');
    items.forEach(function (i) {
      var s = el('span'), k = el('span', i[2] ? 'pnt-demo__key pnt-demo__key--dash' : 'pnt-demo__key');
      k.style.borderColor = i[0]; s.appendChild(k); s.appendChild(document.createTextNode(i[1])); d.appendChild(s);
    });
    return d;
  }
  function panel(title, nodes) {
    var p = el('div', 'pnt-demo__panel');
    if (title) p.appendChild(el('div', 'pnt-demo__title', title));
    nodes.forEach(function (n) { p.appendChild(n); });
    return p;
  }
  function grid(nodes) { var d = el('div', 'pnt-demo__grid'); nodes.forEach(function (n) { d.appendChild(n); }); return d; }
  function show(root, nodes) { root.textContent = ''; nodes.forEach(function (n) { root.appendChild(n); }); }
  /* Play button, slider and clock for state.t in [0, max]; rate is in units per second */
  function player(root, state, max, rate, step, format, draw) {
    var bar = el('div', 'pnt-demo__bar'), slider = el('input', 'pnt-demo__slider'), clock = el('span', 'pnt-demo__clock'), rest = 0;
    var play = button('', function () { state.playing = !state.playing; if (state.playing && state.t >= max) state.t = 0; label(); });
    function label() { play.textContent = state.playing ? 'Pause' : 'Play'; }
    slider.type = 'range'; slider.min = 0; slider.max = max; slider.step = step; slider.setAttribute('aria-label', 'Time');
    slider.addEventListener('input', function () { P.go(+slider.value); });
    bar.appendChild(play); bar.appendChild(slider); bar.appendChild(clock);
    var P = {
      bar: bar,
      label: label,
      go: function (t) { state.playing = false; label(); state.t = t; P.draw(); },
      draw: function () { slider.value = state.t; clock.textContent = format(state.t); draw(state.t); },
      start: function () {
        label(); P.draw();
        window.addEventListener('resize', P.draw);
        runner(root, state, function (dt) {
          if (state.t >= max) { rest += dt; if (rest > 2) { rest = 0; state.t = 0; } } else state.t = Math.min(max, state.t + dt * rate);
          P.draw();
        });
      }
    };
    return P;
  }
  function km(v) { return Math.round(v).toString().replace(/\B(?=(\d{3})+$)/g, ','); }

  /* ---------- How orbits change over 200 days ---------- */
  function frozenDemo(root, data, maps) {
    var R = 1.7374, MAX = 200, cam = { az: 0.5, el: 0.12 }, state = { t: 0, playing: !REDUCED };
    var O = [
      { d: data.frozen, name: 'Frozen orbit (51.7\u00b0 inclination)', color: BLUE },
      { d: data.other, name: 'Not frozen (75\u00b0 inclination)', color: ORANGE }
    ];
    function elements(d, t) {
      var n = d.t.length, i = Math.min(n - 2, Math.floor(t)), f = Math.min(1, (t - d.t[i]) / (d.t[i + 1] - d.t[i])), o = {};
      ['a', 'e', 'i', 'raan', 'argp'].forEach(function (k) { o[k] = lerp(d[k][i], d[k][i + 1], f); });
      return o;
    }
    function point(o, E) {
      var x = o.a * (Math.cos(E) - o.e), y = o.a * Math.sqrt(1 - o.e * o.e) * Math.sin(E), cw = Math.cos(o.argp), sw = Math.sin(o.argp);
      var u = x * cw - y * sw, v = x * sw + y * cw, ci = Math.cos(o.i), co = Math.cos(o.raan), so = Math.sin(o.raan);
      return [u * co - v * ci * so, u * so + v * ci * co, v * Math.sin(o.i)];
    }
    function path(o, n) { var p = []; for (var i = 0; i <= n; i++) p.push(point(o, 2 * Math.PI * i / n)); return p; }
    O.forEach(function (o) {
      o.end = o.d.t[o.d.t.length - 1];
      o.alt = o.d.t.map(function (_, i) { return 1000 * (o.d.a[i] * (1 - o.d.e[i]) - R); });
      o.past = [];
      for (var t = 0; t < o.end; t += 8) o.past.push({ t: t, p: path(elements(o.d, t), 72) });
      o.view = view3d('pnt-demo__canvas--panel', 'The ' + o.name + ' around the Moon, changing over time.', cam, function () { P.draw(); });
      o.read = el('div', 'pnt-demo__read');
      o.head = el('div', 'pnt-demo__title'); var dt = el('span', 'pnt-demo__dot'); dt.style.background = o.color;
      o.head.appendChild(dt); o.head.appendChild(document.createTextNode(o.name));
    });
    var chart = lineChart({
      x: [0, MAX], y: [0, 3000], left: 58, xticks: [0, 50, 100, 150, 200], yticks: [[0, 'Surface'], [1000, '1,000'], [2000, '2,000'], [3000, '3,000']], xlabel: 'Days',
      series: O.map(function (o) { return { x: o.d.t, y: o.alt, color: o.color }; })
    }, 'Height of the lowest point of both orbits over 200 days. The frozen orbit stays between about 2,000 and 2,700 km. The other orbit reaches the surface after 62 days.', function (t) { P.go(t); });
    var P = player(root, state, MAX, 11, 0.5, function (t) { return 'Day ' + Math.floor(t); }, function (t) {
      O.forEach(function (o) {
        var V = o.view, hit = t >= o.end, now = elements(o.d, Math.min(t, o.end)), low = point(now, 0);
        V.begin([0, 0, -5], 13, 13);
        V.globe('moon', [0, 0, 0], R, maps.moon);
        o.past.forEach(function (q) { if (q.t < t) V.line(q.p, o.color, 1, 0.22); });
        V.line(path(now, 120), hit ? RED : o.color, 2.5);
        V.dot(low, 5, hit ? RED : WHITE, 1, INK);
        V.text(hit ? 'Impact' : 'Lowest point', low, -12, hit);
        o.read.textContent = hit ? 'Hit the Moon on day ' + Math.floor(o.end) : 'Lowest point: ' + km(Math.max(0, 1000 * (now.a * (1 - now.e) - R))) + ' km high';
      });
      chart.draw(t);
    });
    show(root, [grid(O.map(function (o) { return panel('', [o.head, o.read, o.view.cv]); })), P.bar, panel('Height of the lowest point above the surface [km]', [chart.node])]);
    P.start();
  }

  /* ---------- Inertial and Moon-fixed (PA) reference frames ---------- */
  function framesDemo(root, data, maps) {
    var tabs = el('div', 'pnt-demo__bar'), boxes = [el('div'), el('div')], states = [{ t: 0, playing: !REDUCED }, { t: 0, playing: false }], players = [];
    var AXES = [['X', [1, 0, 0]], ['Y', [0, 1, 0]], ['Z', [0, 0, 1]]], COLORS = [ORANGE, AQUA, BLUE];
    var buttons = ['One month: the frame turns', '19 years: the pole circles'].map(function (name, i) {
      var b = button(name, function () { choose(i); }); tabs.appendChild(b); return b;
    });
    function choose(i) {
      boxes.forEach(function (b, k) { b.hidden = k !== i; states[k].playing = k === i && !REDUCED; });
      buttons.forEach(function (b, k) { b.setAttribute('aria-pressed', String(k === i)); });
      if (players[i]) players[i].draw(); else { players[i] = [month, years][i](boxes[i], states[i]); players[i].start(); }
      players[i].label();
    }
    /* Label placed outward from the end of an axis, and left out while the end is behind the Moon */
    function tag(V, s, p, bold) {
      if (V.hidden(p)) return;
      var o = V.px([0, 0, 0]), q = V.px(p), dx = q[0] - o[0], dy = q[1] - o[1], n = Math.hypot(dx, dy) || 1;
      V.textAt(s, q[0] + dx / n * (14 + 3 * s.length), q[1] + dy / n * 16 + 4, bold);
    }
    function inertial(V, len) {
      AXES.forEach(function (a) { V.link([0, 0, 0], add([0, 0, 0], a[1], len), WHITE, 1.5, 0.75, [5, 5]); tag(V, a[0] + ' inertial', add([0, 0, 0], a[1], len)); });
    }
    function circle(u, v, radius, center) {
      var p = [];
      for (var i = 0; i <= 90; i++) p.push(add(add(center || [0, 0, 0], u, radius * Math.cos(Math.PI * i / 45)), v, radius * Math.sin(Math.PI * i / 45)));
      return p;
    }
    function month(box, state) {
      var cam = { az: 0.6, el: 0.6 }, MAX = 30, days = data.lon.map(function (_, i) { return i * data.step_d; }), read = el('div', 'pnt-demo__read');
      var V = view3d('pnt-demo__canvas--wide', 'The Moon with its principal axis frame turning against the inertial axes.', cam, function () { P.draw(); });
      var turn = lineChart({ x: [0, MAX], y: [0, 450], left: 46, xticks: [0, 5, 10, 15, 20, 25, 30], yticks: [[0, '0\u00b0'], [90, '90\u00b0'], [180, '180\u00b0'], [270, '270\u00b0'], [360, '360\u00b0'], [450, '450\u00b0']], xlabel: 'Days', series: [{ x: days, y: data.turned, color: BLUE }] },
        'Angle turned by the principal axis frame. It grows steadily and passes 360 degrees after 27.3 days.', function (t) { P.go(t); });
      var sky = lineChart({ x: [0, MAX], y: [-10, 10], left: 46, xticks: [0, 5, 10, 15, 20, 25, 30], yticks: [[-10, '\u221210\u00b0'], [-5, '\u22125\u00b0'], [0, '0\u00b0'], [5, '5\u00b0'], [10, '10\u00b0']], xlabel: 'Days', series: [{ x: days, y: data.lon, color: ORANGE }, { x: days, y: data.lat, color: BLUE, dash: [5, 4] }] },
        'Direction of the Earth in the principal axis frame. Longitude and latitude both swing by about 7 degrees over the month.', function (t) { P.go(t); });
      var P = player(box, state, MAX, 1.5, 0.05, function (t) { return 'Day ' + t.toFixed(1); }, function (t) {
        var k = t / data.step_d, x = unit(at(data.x, k)), z = unit(at(data.z, k)), y = cross(z, x), e = unit(at(data.earth, k)), pa = [x, y, z];
        V.begin([0, 0, 0], 3.7, 2.75);
        V.globe('moon', [0, 0, 0], 1, maps.moon, pa);
        V.line(circle(x, y, 1.9), WHITE, 1, 0.25);
        inertial(V, 2.4);
        V.link([0, 0, 0], add([0, 0, 0], e, 3.1), YELLOW, 1.5, 0.9, [2, 5]); tag(V, 'To the Earth', add([0, 0, 0], e, 3.1));
        pa.forEach(function (a, i) {
          var tip = add([0, 0, 0], a, 1.9);
          V.link([0, 0, 0], tip, COLORS[i], 3.5, 1); V.dot(tip, 5, COLORS[i], 1, WHITE); tag(V, AXES[i][0] + ' PA', tip, true);
        });
        read.textContent = 'Turned by ' + Math.round(at(data.turned, k)) + '\u00b0 since the start. The Earth is ' + (Math.acos(Math.min(1, dot(e, x))) * 180 / Math.PI).toFixed(1) + '\u00b0 away from the PA X axis';
        turn.draw(t); sky.draw(t);
      });
      show(box, [read, V.cv, P.bar, grid([panel('Angle turned by the PA frame', [turn.node]), panel('Direction of the Earth in the PA frame', [legend([[ORANGE, 'Longitude'], [BLUE, 'Latitude', true]]), sky.node])])]);
      return P;
    }
    function years(box, state) {
      var cam = { az: 0.6, el: 0.45 }, MAX = 18.9, E = data.ecl, BIG = 10, read = el('div', 'pnt-demo__read'), when = data.ra.map(function (_, i) { return data.year0 + i * data.step_y; });
      var side = unit(cross([1, 0, 0], E)), poles = data.pole.map(function (p) { return unit(add(E, add(p, E, -dot(p, E)), BIG)); });
      var V = view3d('pnt-demo__canvas--wide', 'The pole of the Moon slowly circling in the inertial frame.', cam, function () { P.draw(); });
      function chart(y, range, ticks, color, label) {
        return lineChart({ x: [data.year0, data.year0 + 19], y: range, left: 46, xticks: [2026, 2030, 2034, 2038, 2042], yticks: ticks.map(function (v) { return [v, v + '\u00b0']; }), xlabel: 'Year', series: [{ x: when, y: y, color: color }] }, label, function (t) { P.go(Math.min(MAX, t - data.year0)); });
      }
      var ra = chart(data.ra, [264, 276], [264, 268, 272, 276], BLUE, 'Right ascension of the pole, swinging between 266 and 274 degrees.');
      var dec = chart(data.dec, [64, 69], [64, 65, 66, 67, 68, 69], BLUE, 'Declination of the pole, swinging between 65 and 68 degrees.');
      var P = player(box, state, MAX, 1.2, 0.05, function (t) { return 'Year ' + Math.floor(data.year0 + t); }, function (t) {
        var k = t / data.step_y, z = unit(at(poles, k)), x = unit(add([1, 0, 0], z, -z[0])), tip = add([0, 0, 0], z, 2);
        V.begin([0, 0, 0.55], 3, 2.1);
        V.globe('moon', [0, 0, 0], 1, maps.moon, [x, cross(z, x), z]);
        V.line(circle(x, cross(z, x), 1.02), BLUE, 1.5, 0.7);
        inertial(V, 2.05);
        V.link([0, 0, 0], add([0, 0, 0], E, 2.35), YELLOW, 1.5, 0.9, [2, 5]); tag(V, 'Ecliptic pole', add([0, 0, 0], E, 2.35));
        V.line(circle([1, 0, 0], side, 2 * Math.sin(Math.atan(BIG * Math.tan(1.543 * Math.PI / 180))), add([0, 0, 0], E, 2 * Math.cos(Math.atan(BIG * Math.tan(1.543 * Math.PI / 180))))), WHITE, 1, 0.35, [3, 5]);
        V.line(poles.slice(0, Math.floor(k) + 1).map(function (p) { return add([0, 0, 0], p, 2); }).concat([tip]), BLUE, 2.5, 0.95);
        V.link([0, 0, 0], tip, BLUE, 3.5, 1); V.dot(tip, 5, BLUE, 1, WHITE); V.text('Z PA', tip, 22, true);
        read.textContent = 'Pole direction: right ascension ' + at(data.ra, k).toFixed(1) + '\u00b0, declination ' + at(data.dec, k).toFixed(1) + '\u00b0. The tilt from the ecliptic pole is drawn 10 times larger, and the monthly rotation is not shown';
        ra.draw(data.year0 + t); dec.draw(data.year0 + t);
      });
      show(box, [read, V.cv, P.bar, grid([panel('Right ascension of the pole', [ra.node]), panel('Declination of the pole', [dec.node])])]);
      return P;
    }
    show(root, [tabs].concat(boxes));
    choose(0);
  }

  /* ---------- Plasmasphere density around the Earth ---------- */
  function plasmaDemo(root, data, maps) {
    var N = data.n, L = data.half, FRAMES = data.noon.length, KMAX = FRAMES - 1, MAX = 2 * KMAX, state = { t: 0, playing: !REDUCED }, cam = { az: -1.05, el: 0.38 };
    var V = view3d('pnt-demo__canvas--wide', 'Electron density of the plasmasphere around the Earth, on a noon to midnight slice and an equatorial slice.', cam, function () { P.draw(); });
    var read = el('div', 'pnt-demo__read'), planes = [0, 1].map(function () { var c = el('canvas'); c.width = c.height = N; return { cv: c, img: c.getContext('2d').createImageData(N, N) }; });
    var RAMP = [[8, 20, 48], [20, 66, 140], [37, 125, 224], [128, 190, 250], [240, 248, 255]], colors = [];
    for (var i = 0; i < 256; i++) {
      var v = Math.max(0, (i - 1) / 254 * 7 - 1) / 6 * 4, j = Math.min(3, Math.floor(v)), c = mix(RAMP[j], RAMP[j + 1], Math.min(1, v - j));
      colors.push([c[0], c[1], c[2], i ? 255 * Math.min(0.92, 0.1 + 0.3 * v) : 0]);
    }
    function paint(k) {
      var a = Math.min(FRAMES - 1, Math.floor(k)), b = Math.min(FRAMES - 1, a + 1), f = k - a, src = maps.plasma, w = src.w;
      planes.forEach(function (p, s) {
        var d = p.img.data, q = 0;
        for (var y = 0; y < N; y++) for (var x = 0; x < N; x++, q += 4) {
          var o = (s * N + y) * w + x, u = src.v[o + a * N], c = colors[u ? Math.round(lerp(u, src.v[o + b * N], f)) : 0];
          d[q] = c[0]; d[q + 1] = c[1]; d[q + 2] = c[2]; d[q + 3] = c[3];
        }
        p.cv.getContext('2d').putImageData(p.img, 0, 0);
      });
    }
    /* Half of a slice: s = 0 equatorial, 1 noon to midnight; side = 1 for the half nearer to the viewer. An orthographic view of a plane is an affine map. */
    function half(s, side) {
      var a = -Math.atan2(V.toward[s ? 2 : 1], V.toward[0]) - side * Math.PI / 2, g = V.g, o = V.px([0, 0, 0]), e = V.px([1, 0, 0]), n = V.px(s ? [0, 0, 1] : [0, 1, 0]), m = 2 * L / N;
      g.save();
      g.transform((e[0] - o[0]) * m, (e[1] - o[1]) * m, -(n[0] - o[0]) * m, -(n[1] - o[1]) * m, o[0], o[1]);
      g.beginPath(); g.arc(0, 0, N / 2, a, a + Math.PI); g.clip();
      g.drawImage(planes[s].cv, -N / 2, -N / 2);
      g.restore();
    }
    var X = data.r, delay = 'Extra distance measured on a GPS L1 signal';
    var profile = { x: [1, 7], y: [0.1, 1e6], log: true, left: 62, xticks: [1, 2, 3, 4, 5, 6, 7], yticks: [[1, '1'], [100, '100'], [1e4, '10,000'], [1e6, '1,000,000']], xlabel: 'Distance from the center of the Earth [Earth radii]', series: [{ x: X, y: [], color: ORANGE }, { x: X, y: [], color: BLUE, dash: [5, 4] }] };
    var range = { x: [0, 10000], y: [0.01, 100], log: true, left: 52, xticks: [0, 2500, 5000, 7500], yticks: [[0.01, '1 cm'], [0.1, '10 cm'], [1, '1 m'], [10, '10 m'], [100, '100 m']], xlabel: 'Lowest altitude of the signal path [km]', series: [{ x: data.alt, y: [], color: ORANGE }, { x: data.alt, y: [], color: BLUE, dash: [5, 4] }] };
    function none() {}
    var c1 = lineChart(profile, 'Electron density against distance above the equator. It falls quickly with distance, and drops sharply at the edge of the plasmasphere.', none);
    var c2 = lineChart(range, delay + ' against the lowest altitude of its path. It falls from tens of meters to centimeters as the path moves away from the Earth.', none);
    function blend(list, k) { var a = Math.min(FRAMES - 1, Math.floor(k)), b = Math.min(FRAMES - 1, a + 1); return list[a].map(function (v, i) { return Math.exp(lerp(Math.log(v), Math.log(list[b][i]), k - a)); }); }
    function level(t) { return t <= KMAX ? t : MAX - t; }
    var P = player(root, state, MAX, 3, 0.1, function (t) { return 'Kp ' + (data.kp0 + data.dkp * level(t)).toFixed(1); }, function (t) {
      var k = level(t), kp = data.kp0 + data.dkp * k;
      paint(k);
      V.begin([0, 0, 0], 8.6, 5.4);
      half(0, -1); half(1, -1);
      V.globe('earth', [0, 0, 0], 1, maps.earth, data.earth);
      half(0, 1); half(1, 1);
      var ring = [], path = [];
      for (var i = 0; i <= 120; i++) ring.push([4.17 * Math.cos(Math.PI * i / 60), 4.17 * Math.sin(Math.PI * i / 60), 0]);
      V.line(ring, WHITE, 1.2, 0.6, [4, 5]);
      var b = 1.6, y0 = -Math.sqrt(4.17 * 4.17 - b * b);
      V.link([-b, y0, 0], [-b, 8.5, 0], YELLOW, 2, 0.95); V.dot([-b, y0, 0], 5, YELLOW, 1, INK);
      V.text('GPS satellite', [-b, y0, 0], 20, true); V.text('To the Moon', [-b, 8.5, 0], -10);
      V.text('Sun side', [6.6, 0, 0], 4, true); V.text('Night side', [-6.6, 0, 0], 4, true);
      profile.series[0].y = blend(data.noon, k); profile.series[1].y = blend(data.midnight, k);
      range.series[0].y = blend(data.delay_noon, k); range.series[1].y = blend(data.delay_midnight, k);
      read.textContent = 'Geomagnetic activity: Kp ' + kp.toFixed(1) + (kp < 4 ? ' (quiet)' : kp < 5 ? ' (active)' : kp < 8 ? ' (geomagnetic storm)' : ' (severe storm)');
      c1.draw(NaN); c2.draw(NaN);
    });
    var scale = el('div', 'pnt-demo__scale'), strip = el('span', 'pnt-demo__strip');
    strip.style.background = 'linear-gradient(to right,' + RAMP.map(function (c) { return 'rgb(' + c.join(',') + ')'; }).join(',') + ')';
    scale.appendChild(document.createTextNode('1')); scale.appendChild(strip); scale.appendChild(document.createTextNode('1,000,000 electrons per cm\u00b3 (logarithmic)'));
    function keys() { return legend([[ORANGE, 'Sun side'], [BLUE, 'Night side', true]]); }
    show(root, [read, scale, V.cv, P.bar, grid([panel('Electron density above the equator [per cm\u00b3]', [keys(), c1.node]), panel(delay, [keys(), c2.node])])]);
    P.start();
  }

  /* ---------- Orbit determination with GPS and Galileo, drawn to scale ---------- */
  function orbitDemo(root, data, maps) {
    var RE = 6.378, RM = 1.7374, NG = data.n_gps, MAX = (data.links.length - 1) * data.step_h;
    var state = { t: 0, playing: !REDUCED, view: 0 }, cam = { az: -1.35, el: 0.3 };
    var V = view3d('pnt-demo__canvas--wide', 'GPS and Galileo satellites around the Earth, with signals reaching a satellite in lunar orbit, drawn to scale.', cam, function () { P.draw(); });
    var read = el('div', 'pnt-demo__read'), views = el('div', 'pnt-demo__bar'), hours = data.pos.map(function (_, i) { return i * data.fine_h; });
    var tabs = ['Earth and Moon', 'Earth', 'Moon'].map(function (name, i) {
      var b = button(name, function () { state.view = i; mark(); P.draw(); }); views.appendChild(b); return b;
    });
    function mark() { tabs.forEach(function (b, i) { b.setAttribute('aria-pressed', String(i === state.view)); }); }
    function chart(error, bound, y, yticks, label) {
      return lineChart({
        x: [0, 13], y: y, log: true, left: 58, xticks: [0, 2, 4, 6, 8, 10, 12], yticks: yticks, xlabel: 'Hours of tracking',
        series: [{ x: hours, y: bound, color: BLUE, dash: [5, 4] }, { x: hours, y: error, color: ORANGE }]
      }, label, function (t) { P.go(Math.min(MAX, t)); });
    }
    var pos = chart(data.pos, data.pos3, [1, 1000], [[1, '1 m'], [10, '10 m'], [100, '100 m'], [1000, '1 km']], 'Position error of the filter over 13 hours, with its own 3-sigma uncertainty.');
    var clk = chart(data.clk, data.clk3, [1, 1000], [[1, '1 ns'], [10, '10 ns'], [100, '100 ns'], [1000, '1 \u00b5s']], 'Timing error of the filter over 13 hours, with its own 3-sigma uncertainty.');
    var mid = data.moon[Math.floor(data.moon.length / 2)];
    var P = player(root, state, MAX, 0.6, 0.02, function (t) { return 'Hour ' + t.toFixed(1); }, function (t) {
      var k = t / data.step_h, ids = data.links[Math.min(data.links.length - 1, Math.round(k))], moon = at(data.moon, k), here = add(moon, at(data.rx, k), 1), x0 = unit(at(data.earth0, k));
      if (state.view === 1) V.begin([0, 0, 0], 33, 33);
      else if (state.view === 2) V.begin(add(moon, [0, 0, -4], 1), 13, 13);
      else V.begin([mid[0] / 2 - 8, 0, 0], mid[0] / 2 + 26, 45);
      V.globe('earth', [0, 0, 0], RE, maps.earth, [x0, cross(data.pole, x0), data.pole]);
      V.globe('moon', moon, RM, maps.moon);
      data.gnss.forEach(function (p, s) { V.line(p.filter(function (_, j) { return j % 3 === 0; }), s < NG ? BLUE : AQUA, 1, state.view ? 0.16 : 0.1); });
      V.line(data.rx.map(function (p) { return add(moon, p, 1); }), WHITE, state.view === 2 ? 1.5 : 1, 0.7);
      data.gnss.forEach(function (p, s) {
        var q = at(p, k), on = ids.indexOf(s) >= 0;
        if (on) V.link(q, here, YELLOW, 1.2, 0.8);
        V.dot(q, on ? (state.view ? 4.5 : 3) : (state.view ? 2.5 : 1.3), s < NG ? BLUE : AQUA, on ? 1 : 0.6, on ? WHITE : null);
      });
      V.dot(here, state.view === 2 ? 6 : 3, WHITE, 1, INK);
      function name(s, p, dy) { var q = V.px(p); if (q[0] > 0 && q[0] < V.W && q[1] > 0 && q[1] < V.H) V.text(s, p, dy, true); }
      name('Earth', [0, 0, 0], RE * V.k + 16); name('Moon', moon, state.view === 2 ? RM * V.k + 16 : -14);
      name('Lunar satellite', here, state.view === 2 ? -13 : 20);
      var bar = state.view ? 10 : 100, y = V.H - 14;
      V.g.strokeStyle = WHITE; V.g.lineWidth = 2; V.g.beginPath(); V.g.moveTo(14, y); V.g.lineTo(14 + bar * V.k, y); V.g.stroke();
      V.textAt(km(bar * 1000) + ' km', 14 + bar * V.k / 2, y - 7);

      var f = t / data.fine_h, gps = ids.filter(function (s) { return s < NG; }).length;
      read.textContent = 'Tracking ' + gps + ' GPS and ' + (ids.length - gps) + ' Galileo satellites. Position error: ' + Math.round(at(data.pos, f)) + ' m. Timing error: ' + Math.round(at(data.clk, f)) + ' ns';
      pos.draw(t); clk.draw(t);
    });
    function keys() { return legend([[ORANGE, 'Actual error'], [BLUE, 'Uncertainty (3-sigma)', true]]); }
    show(root, [
      views, legend([[BLUE, 'GPS satellite'], [AQUA, 'Galileo satellite'], [YELLOW, 'Signal being tracked']]), read, V.cv, P.bar,
      grid([panel('Position error', [keys(), pos.node]), panel('Timing error', [keys(), clk.node])])
    ]);
    mark(); P.start();
  }

  /* ---------- Ephemeris and almanac ---------- */
  function ephemerisDemo(root, data, maps) {
    var H = data.step_h, ARC = 6 / H, MAX = 24, state = { t: 0, playing: !REDUCED }, cam = { az: -1.1, el: 0.4 };
    var V = view3d('pnt-demo__canvas--panel', 'A lunar satellite moving along its orbit, with the part covered by the current ephemeris message.', cam, function () { P.draw(); });
    var hours = data.truth.map(function (_, i) { return i * H; }), read = el('div', 'pnt-demo__read');
    var chart = lineChart({
      x: [0, 24], y: [0.01, 1e6], log: true, left: 62, xticks: [0, 6, 12, 18, 24], xlabel: 'Hours',
      yticks: [[0.01, '1 cm'], [1, '1 m'], [100, '100 m'], [1e4, '10 km'], [1e6, '1,000 km']],
      series: [{ x: hours, y: data.alm_m, color: AQUA }, { x: hours, y: data.stale_m, color: ORANGE, dash: [5, 4] }, { x: hours, y: data.fresh_m, color: BLUE }]
    }, 'Position error over 24 hours. Ephemeris messages renewed every 6 hours stay near or below 1 m. The first ephemeris used beyond 6 hours grows past 1,000 km. The almanac stays at several kilometers.', function (t) { P.go(t); });
    chart.node.classList.add('pnt-demo__chart--tall');
    function dist(m) { return m < 1 ? Math.max(1, Math.round(100 * m)) + ' cm' : m < 1000 ? m.toFixed(m < 10 ? 1 : 0) + ' m' : m < 1e7 ? km(m / 1000) + ' km' : 'over 10,000 km'; }
    var ring = data.truth.slice(0, Math.ceil(13.4 / H));
    var P = player(root, state, MAX, 1, 0.05, function (t) { return 'Hour ' + t.toFixed(1); }, function (t) {
      var k = t / H, i = Math.round(k), arc = Math.min(3, Math.floor(t / 6)), here = at(data.truth, k);
      V.begin([0, 0, -3], 9.3, 9.3);
      V.globe('moon', [0, 0, 0], 1.7374, maps.moon);
      V.line(ring, AQUA, 1.5, 0.8);
      V.line(data.truth.slice(arc * ARC, (arc + 1) * ARC + 1), BLUE, 6, 0.95);
      if (t > 6) {
        V.line(data.stale.slice(ARC, i + 1), ORANGE, 2, 0.9, [5, 4]);
        if (data.stale[i] && data.stale_m[i] > 2e5) { V.dot(data.stale[i], 5, ORANGE, 1, WHITE); if (norm(sub(V.px(data.stale[i]).concat(0), V.px(here).concat(0))) > 60) V.text('Expired ephemeris', data.stale[i], 22); }
      }
      V.dot(here, 6, WHITE, 1, INK); V.text('Satellite', here, -13, true);
      read.textContent = 'Message ' + (arc + 1) + ' of 4 (hours ' + 6 * arc + '\u2013' + 6 * (arc + 1) + '). Error: ephemeris ' + dist(data.fresh_m[i]) + ', almanac ' + dist(data.alm_m[i]) + (t > 6 ? ', expired ephemeris ' + dist(data.stale_m[i]) : '');
      chart.draw(t);
    });
    show(root, [legend([[BLUE, 'Ephemeris, renewed every 6 hours'], [AQUA, 'Almanac'], [ORANGE, 'First ephemeris, used after it expired', true]]), read,
      grid([panel('Orbit', [V.cv]), panel('Position error', [chart.node])]), P.bar]);
    P.start();
  }

  /* ---------- Clock fault detection with rigid graphs ---------- */
  /* Eigenvalues and eigenvectors of a symmetric matrix (Jacobi), largest magnitude first */
  function eig(A) {
    var n = A.length, a = A.map(function (r) { return r.slice(); }), v = A.map(function (_, i) { return A.map(function (_, j) { return i === j ? 1 : 0; }); });
    for (var sweep = 0; sweep < 40; sweep++) for (var p = 0; p < n; p++) for (var q = p + 1; q < n; q++) {
      if (a[p][q] === 0) continue;
      var th = (a[q][q] - a[p][p]) / (2 * a[p][q]), t = (th < 0 ? -1 : 1) / (Math.abs(th) + Math.sqrt(th * th + 1)), c = 1 / Math.sqrt(t * t + 1), s = t * c, i, x, y;
      for (i = 0; i < n; i++) { x = a[i][p]; y = a[i][q]; a[i][p] = c * x - s * y; a[i][q] = s * x + c * y; }
      for (i = 0; i < n; i++) { x = a[p][i]; y = a[q][i]; a[p][i] = c * x - s * y; a[q][i] = s * x + c * y; }
      for (i = 0; i < n; i++) { x = v[i][p]; y = v[i][q]; v[i][p] = c * x - s * y; v[i][q] = s * x + c * y; }
    }
    return a.map(function (r, i) { return { value: r[i], vector: v.map(function (w) { return w[i]; }) }; })
      .sort(function (x, y) { return Math.abs(y.value) - Math.abs(x.value); });
  }
  /* Test of five satellites with ranges r [m] and range noise of 1 m, divided by its limit (0.1% false alarms).
     It uses the 4th singular value of the geometric-centered Euclidean distance matrix (Iiyama et al., NAVIGATION, 2026). */
  function rangeTest(r) {
    var n = 5, m = [], all = 0, G = [], i, j, a, b, s2 = 0;
    for (i = 0; i < n; i++) { m[i] = 0; for (j = 0; j < n; j++) m[i] += r[i][j] * r[i][j] / n; all += m[i] / n; }
    for (i = 0; i < n; i++) { G[i] = []; for (j = 0; j < n; j++) G[i][j] = -0.5 * (r[i][j] * r[i][j] - m[i] - m[j] + all); }
    var e = eig(G), u = [e[3].vector, e[4].vector].map(function (w) { var c = (w[0] + w[1] + w[2] + w[3] + w[4]) / n; return w.map(function (x) { return x - c; }); });
    for (a = 0; a < 2; a++) for (b = 0; b < 2; b++) for (i = 0; i < n; i++) for (j = i + 1; j < n; j++) s2 += Math.pow(r[i][j] * (u[a][i] * u[b][j] + u[a][j] * u[b][i]), 2);
    return e[3].value * e[3].value / s2 / 10.83;
  }
  function rigidityDemo(root, _, maps) {
    var SATS = [[-4.283, -5.132, -3.403], [2.508, -8.418, -12.349], [8.863, 0.928, -5.126], [10.057, 3.791, -11.711], [2.872, 9.235, -7.777], [-7.636, 3.748, -11.131]];
    var JUMP = 150, SWING = 5, HINGE = [0, 4]; /* a 1 microsecond jump shifts a two-way averaged range by c/2 x 1 us = 150 m */
    var TEXT = [
      'Too few links: satellite 6 measures its distance to only two others. It can swing around them without changing any measured distance, so a wrong distance could go unnoticed.',
      'Enough links: every satellite measures its distance to all others. The shape is now rigid, and it stays rigid even if one satellite is left out.',
      '', ''
    ];
    var DUR = [6, 4.5, 6, 11], state = { step: 0, t: 0, fault: 1, playing: !REDUCED }, cam = { az: 0.7, el: 0.15 }, seed = 11, noise = [], i, j;
    function rnd() { seed = (seed * 16807) % 2147483647; return seed / 2147483647; }
    for (i = 0; i < 6; i++) { noise.push([]); for (j = 0; j < 6; j++) noise[i][j] = j < i ? noise[j][i] : j === i ? 0 : Math.sqrt(-2 * Math.log(rnd())) * Math.cos(2 * Math.PI * rnd()); }
    function test(out, jump) {
      var ids = [0, 1, 2, 3, 4, 5].filter(function (x) { return x !== out; });
      return rangeTest(ids.map(function (a) { return ids.map(function (b) { return a === b ? 0 : 1e6 * norm(sub(SATS[a], SATS[b])) + noise[a][b] + (a === state.fault || b === state.fault ? jump : 0); }); }));
    }
    if (REDUCED) state.t = 99;

    var bar = el('div', 'pnt-demo__bar'), pick = el('div', 'pnt-demo__bar'), caption = el('p', 'pnt-demo__caption'), bars = el('canvas', 'pnt-demo__chart');
    caption.setAttribute('aria-live', 'polite'); bars.setAttribute('role', 'img');
    var play = button('', function () {
      state.playing = !state.playing;
      if (state.playing && state.t >= DUR[state.step]) { state.step = (state.step + 1) % 4; state.t = 0; }
      state.single = false; sync(); draw();
    });
    bar.appendChild(play);
    var steps = ['Too few links', 'Rigid', 'Clock jump', 'Find the satellite'].map(function (name, k) {
      var b = button(name, function () { go(k); }); bar.appendChild(b); return b;
    });
    function go(k) { state.step = k; state.t = REDUCED ? 99 : 0; state.single = true; state.playing = !REDUCED; sync(); draw(); }
    pick.appendChild(el('span', 'pnt-demo__label', 'Satellite with the faulty clock:'));
    var faults = SATS.map(function (_, k) {
      var b = button(String(k + 1), function () { state.fault = k; go(Math.max(2, state.step)); });
      b.setAttribute('aria-label', 'Satellite ' + (k + 1)); pick.appendChild(b); return b;
    });
    function sync() {
      play.textContent = state.playing ? 'Pause' : 'Play';
      var f = state.fault + 1;
      TEXT[2] = 'The clock of satellite ' + f + ' jumps by one microsecond. All its measured distances (red) are now wrong by the same amount, and they no longer meet at one point. No arrangement of the satellites fits.';
      TEXT[3] = 'Leave out one satellite at a time and test whether the other five fit together. The test passes only without satellite ' + f + ', so its clock is the faulty one.';
      steps.forEach(function (b, k) { b.setAttribute('aria-pressed', String(k === state.step)); });
      faults.forEach(function (b, k) { b.setAttribute('aria-pressed', String(k === state.fault)); });
      if (caption.textContent !== TEXT[state.step]) caption.textContent = TEXT[state.step];
    }
    var V = view3d('pnt-demo__canvas--wide', 'Six satellites in lunar orbit connected by inter-satellite links.', cam, function () { draw(); });

    function drawBars(jump, shown) {
      var g = fit(bars), W = bars.clientWidth, H = bars.clientHeight, L = 52, B = 38, T = 22, top = 4, slot = (W - L - 12) / 6;
      function Y(v) { return H - B - Math.min(v, top) / top * (H - B - T); }
      g.clearRect(0, 0, W, H); g.font = '12px Helvetica, Arial, sans-serif'; g.textAlign = 'center'; g.fillStyle = MUTED;
      g.fillText('Satellite left out', L + 3 * slot, H - 5);
      var label = [];
      for (var k = 0; k < 6; k++) {
        var x = L + (k + 0.5) * slot, w = Math.min(46, slot * 0.6), v = test(k, jump), f = Math.max(0, Math.min(1, shown - k));
        g.fillStyle = MUTED; g.fillText(String(k + 1), x, H - B + 15);
        if (f <= 0) continue;
        var pass = v < 1, y = Y(Math.max(0.04, v) * f);
        g.fillStyle = pass ? AQUA : RED; g.fillRect(x - w / 2, y, w, H - B - y);
        if (f >= 1) { g.fillStyle = INK; g.fillText(pass ? 'Fits' : v.toFixed(v < 10 ? 1 : 0) + '\u00d7', x, y - 6); }
        label.push('without satellite ' + (k + 1) + ', ' + (pass ? 'fits' : 'does not fit'));
      }
      g.strokeStyle = '#c2c2c2'; g.lineWidth = 1; g.beginPath(); g.moveTo(L, H - B + 0.5); g.lineTo(W - 12, H - B + 0.5); g.stroke();
      g.setLineDash([5, 4]); g.strokeStyle = INK; g.beginPath(); g.moveTo(L, Y(1)); g.lineTo(W - 12, Y(1)); g.stroke(); g.setLineDash([]);
      g.fillStyle = MUTED; g.textAlign = 'right'; g.fillText('Limit', L - 6, Y(1) + 4);
      bars.setAttribute('aria-label', 'Test result: ' + (label.join('; ') || 'not started') + '.');
    }
    function draw() {
      var s = state.step, t = state.t, P = SATS.slice(), jump = s === 2 ? smooth((t - 0.8) / 2) : s === 3 ? 1 : 0;
      var out = s === 3 ? Math.min(6, Math.floor(t / 1.4)) : -1, done = out === 6;
      if (done) out = state.fault;
      if (s === 0) {
        /* Rotate satellite 6 about the line through the two satellites it is linked to */
        var a = SATS[HINGE[0]], ax = unit(sub(SATS[HINGE[1]], a)), d = sub(SATS[SWING], a), h = REDUCED ? 0.6 : 0.9 * Math.sin(1.3 * t);
        P[SWING] = add(add(add(a, d, Math.cos(h)), cross(ax, d), Math.sin(h)), ax, dot(ax, d) * (1 - Math.cos(h)));
      }
      V.begin([1.5, 0, -6.2], 15, 11.5);
      V.globe('moon', [0, 0, 0], 1.7374, maps.moon);
      if (s === 0) {
        var b0 = SATS[HINGE[0]], x1 = unit(sub(SATS[HINGE[1]], b0)), d1 = sub(SATS[SWING], b0), ring = [];
        for (var q = 0; q <= 60; q++) { var z = -0.9 + 1.8 * q / 60; ring.push(add(add(add(b0, d1, Math.cos(z)), cross(x1, d1), Math.sin(z)), x1, dot(x1, d1) * (1 - Math.cos(z)))); }
        V.line(ring, YELLOW, 2, 0.8, [4, 5]);
      }
      for (var i = 0; i < 6; i++) for (var j = i + 1; j < 6; j++) {
        var extra = j === SWING && HINGE.indexOf(i) < 0, alpha = 0.8;
        if (s === 0 && extra) continue;
        if (s === 1 && extra) alpha = 0.8 * smooth((t - 0.3 - 0.4 * i) / 0.8);
        if (i === out || j === out) alpha = 0.12;
        var bad = jump > 0 && (i === state.fault || j === state.fault), from = j === state.fault ? P[i] : P[j], to = j === state.fault ? P[j] : P[i];
        if (!bad) { V.link(P[i], P[j], BLUE, 2.5, alpha); continue; }
        /* The error is exaggerated about 20,000 times */
        var end = add(to, unit(sub(to, from)), 3 * jump);
        V.link(from, end, RED, 2.5, alpha); V.dot(end, 3.5, RED, alpha);
      }
      P.forEach(function (p, k) {
        var red = jump > 0 && k === state.fault && (s === 2 || done), gone = k === out && !done;
        V.dot(p, 8, s === 0 && k === SWING ? YELLOW : red ? RED : WHITE, gone ? 0.3 : 1, INK);
        V.text(gone ? k + 1 + ' left out' : done && k === state.fault ? 'Satellite ' + (k + 1) + ': faulty clock' : String(k + 1), p, -14, true);
      });
      drawBars(jump * JUMP, s === 3 ? (done ? 6 : Math.floor(t / 1.4) + smooth((t % 1.4) / 0.7)) : 0);
    }
    show(root, [bar, pick, caption, V.cv, panel('Do the remaining five satellites fit together? (test value, compared with its limit)', [bars])]);
    sync(); draw();
    window.addEventListener('resize', draw);
    runner(root, state, function (dt) {
      state.t += dt;
      if (!V.dragging()) cam.az += 0.1 * dt;
      if (state.t > DUR[state.step]) {
        if (state.single || state.step === 3) { state.t = DUR[state.step]; state.playing = false; sync(); }
        else { state.step++; state.t = 0; sync(); }
      }
      draw();
    });
  }

  /* ---------- Transfers to the Moon. Unit: 1,000 km, Sun-Earth rotating frame, Sun on the left ---------- */
  function transferDemo(root, data) {
    var COLOR = [ORANGE, AQUA, YELLOW], HALF = [470, 470, 1050], cam = { az: -Math.PI / 2, el: 1.2 }, read = el('div', 'pnt-demo__read');
    var CENTER = data.map(function (d, k) { if (k < 2) return [0, 0, 0]; var lo = [0, 0], hi = [0, 0]; d.sat.forEach(function (p) { for (var i = 0; i < 2; i++) { lo[i] = Math.min(lo[i], p[i]); hi[i] = Math.max(hi[i], p[i]); } }); return [(lo[0] + hi[0]) / 2, (lo[1] + hi[1]) / 2, 0]; });
    var circle = []; for (var i = 0; i <= 120; i++) circle.push([384.4 * Math.cos(i * Math.PI / 60), 384.4 * Math.sin(i * Math.PI / 60), 0]);
    function at(d, day) { var k = 1; while (k < d.t.length - 1 && d.t[k] < day) k++; var f = Math.max(0, Math.min(1, (day - d.t[k - 1]) / (d.t[k] - d.t[k - 1]))); return { k: k, sat: mix(d.sat[k - 1], d.sat[k], f), moon: mix(d.moon[k - 1], d.moon[k], f) }; }
    var V = view3d('pnt-demo__canvas--wide', 'The path of a satellite from the Earth to the Moon, seen from above the Earth\'s orbit.', cam, function () { S.draw(); });
    var S = stepper(root, {
      names: ['Direct', 'Low-C3', 'Low-energy'], dur: [6, 11, 12],
      text: [
        'The satellite flies straight to the Moon. This is the fastest option, but it needs the most braking at arrival.',
        'The satellite circles the Earth several times before it meets the Moon. It needs the least launch energy.',
        'The satellite flies far beyond the Moon\'s orbit. The Sun\'s gravity changes its path, so it returns to meet the Moon at low speed and needs little braking.'
      ],
      draw: function (s, t) {
        var d = data[s], last = d.t[d.t.length - 1], day = last * Math.min(1, t / (S.dur[s] - 1)), n = at(d, day), done = day >= last;
        V.begin(CENTER[s], HALF[s], HALF[s] * 0.96);
        V.line(circle, WHITE, 1, 0.35);
        V.line(d.sat, COLOR[s], 1, 0.3, [4, 5]);
        V.line(d.sat.slice(0, n.k).concat([n.sat]), COLOR[s], 2.5, 1);
        V.dot([0, 0, 0], 7, BLUE, 1, WHITE); V.text('Earth', [0, 0, 0], 22);
        V.dot(n.moon, 6, '#c9ccd2', 1, INK); V.text(done ? 'Moon: braking' : 'Moon', n.moon, 22);
        if (!done) V.dot(n.sat, 5, WHITE, 1, INK);
        V.textAt('\u2190 Sun', 14, 22);
        read.textContent = 'Day ' + day.toFixed(day < 10 ? 1 : 0) + ' of ' + (s ? Math.round(last) : last.toFixed(1)) + '. Distance from the Earth: ' + (Math.round(norm(n.sat)) * 1000).toLocaleString('en-US') + ' km. Braking \u0394V: ' + (done ? d.dv + ' m/s.' : 'not yet.');
      }
    });
    var table = el('div', 'pnt-demo__sum'); table.style.gridTemplateColumns = 'repeat(4, auto)'; table.style.gap = '0.35em 1.2em';
    [['', 'Flight time', 'Braking \u0394V', 'C3']].concat(data.map(function (d, k) { return [['Direct', 'Low-C3', 'Low-energy'][k], (k ? Math.round(d.days) : d.days) + ' days', d.dv + ' m/s', d.c3.toFixed(1).replace('-', '\u2212') + ' km\u00b2/s\u00b2']; })).forEach(function (row, i) {
      row.forEach(function (c, j) { var x = el('span', i && j ? '' : 'pnt-demo__title', c); x.style.textAlign = j ? 'right' : 'left'; table.appendChild(x); });
    });
    S.dur = [6, 11, 12];
    show(root, S.nodes.concat([V.cv, read, panel('These three examples', [table])]));
    S.start();
  }

  /* ---------- How GPS works on Earth ---------- */
  /* Figure told in steps. o: names, dur [s], text, draw(step, t) */
  function stepper(root, o) {
    var state = { step: 0, t: REDUCED ? 99 : 0, playing: !REDUCED }, bar = el('div', 'pnt-demo__bar'), caption = el('p', 'pnt-demo__caption'), last = o.names.length - 1;
    caption.setAttribute('aria-live', 'polite');
    var play = button('', function () {
      state.playing = !state.playing;
      if (state.playing && state.t >= o.dur[state.step]) { state.step = state.step === last ? 0 : state.step + 1; state.t = 0; }
      state.single = false; S.sync(); S.draw();
    });
    bar.appendChild(play);
    var tabs = o.names.map(function (n, k) { var b = button(n, function () { S.go(k); }); bar.appendChild(b); return b; });
    var S = {
      state: state, nodes: [bar, caption],
      go: function (k) { state.step = k; state.t = REDUCED ? 99 : 0; state.single = true; state.playing = !REDUCED; S.sync(); S.draw(); },
      pause: function () { state.playing = false; S.sync(); },
      sync: function () {
        play.textContent = state.playing ? 'Pause' : 'Play';
        tabs.forEach(function (b, k) { b.setAttribute('aria-pressed', String(k === state.step)); });
        if (caption.textContent !== o.text[state.step]) caption.textContent = o.text[state.step];
      },
      draw: function () { o.draw(state.step, Math.min(state.t, o.dur[state.step])); },
      start: function () {
        S.sync(); S.draw();
        window.addEventListener('resize', S.draw);
        runner(root, state, function (dt) {
          state.t += dt;
          if (state.t > o.dur[state.step]) {
            if (state.single || state.step === last) { state.t = o.dur[state.step]; state.playing = false; } else { state.step++; state.t = 0; }
            S.sync();
          }
          S.draw();
        });
      }
    };
    return S;
  }
  function gaussian(seed) {
    function rnd() { seed = (seed * 16807) % 2147483647; return seed / 2147483647; }
    return function () { return Math.sqrt(-2 * Math.log(rnd())) * Math.cos(2 * Math.PI * rnd()); };
  }

  /* Point on a GPS orbit (55 degrees), from the node, the angle along the orbit, and the radius */
  function gpsOrbit(node, u, r) {
    var INC = 55 * Math.PI / 180;
    var a = Math.cos(u), b = Math.sin(u), q = b * Math.cos(INC);
    return [r * (a * Math.cos(node) - q * Math.sin(node)), r * (a * Math.sin(node) + q * Math.cos(node)), r * b * Math.sin(INC)];
  }

  /* Step 1: launch, orbit raising, and filling the 24 slots. Unit: Earth radii. */
  function gpsDeployDemo(root, _, maps) {
    var D = Math.PI / 180, R = 4.17, LOW = 1.063, INC = 55 * D, DUR = [7, 7.5, 10], TURN = 2.4, cam = { az: -2.05, el: 0.4 };
    var CAPE = [28.5 * D, -80.6 * D], U0 = Math.asin(Math.sin(CAPE[0]) / Math.sin(INC)), NODE = CAPE[1] - Math.atan2(Math.cos(INC) * Math.sin(U0), Math.cos(U0)), UP = U0 + 0.6;
    /* Angle from the low point and radius at mean anomaly M, for a low point q and a high point R */
    function kepler(M, q) {
      var a = (q + R) / 2, e = (R - q) / (R + q), E = M, i;
      for (i = 0; i < 12; i++) E -= (E - e * Math.sin(E) - M) / (1 - e * Math.cos(E));
      return [2 * Math.atan2(Math.sqrt(1 + e) * Math.sin(E / 2), Math.sqrt(1 - e) * Math.cos(E / 2)), a * (1 - e * Math.cos(E))];
    }
    function path(q, from, to) { var p = [], i, M, k; for (i = 0; i <= 120; i++) { M = from + (to - from) * i / 120; k = kepler(M, q); p.push(gpsOrbit(NODE, UP + k[0], k[1])); } return p; }
    function ring(node) { var p = [], i; for (i = 0; i <= 120; i++) p.push(gpsOrbit(node, i * Math.PI / 60, R)); return p; }
    function slot(n, u) { var k = [0, 2, 4, 1, 3, 5][n % 6]; return gpsOrbit(NODE + k * Math.PI / 3, u + Math.floor(n / 6) * Math.PI / 2 + k * Math.PI / 12, R); }

    /* Share of the Earth that sees at least four of the first n satellites */
    var share = (function () {
      var N = 500, T = 12, hit = [], n, j, i;
      for (n = 0; n <= 24; n++) hit.push(0);
      for (j = 0; j < T; j++) {
        var sats = []; for (n = 0; n < 24; n++) sats.push(slot(n, 2 * Math.PI * j / T));
        for (i = 0; i < N; i++) {
          var z = 1 - (2 * i + 1) / N, s = Math.sqrt(1 - z * z), a = i * 2.399963, p = [s * Math.cos(a), s * Math.sin(a), z], seen = 0;
          for (n = 0; n < 24; n++) { var d = sub(sats[n], p); if (dot(d, p) / norm(d) > Math.sin(5 * D)) seen++; if (seen > 3) hit[n + 1]++; }
        }
      }
      return hit.map(function (h) { return 100 * h / (N * T); });
    })();
    var SO = { x: [0, 24], y: [0, 105], left: 44, xticks: [0, 4, 8, 12, 16, 20, 24], yticks: [[0, '0%'], [25, '25%'], [50, '50%'], [75, '75%'], [100, '100%']], xlabel: 'Satellites in their slots', series: [{ x: [], y: [], color: BLUE }] };
    var chart = lineChart(SO, 'Share of the Earth that sees at least four satellites, rising with the number of satellites.', function (x) { S.state.step = 2; S.state.t = 9 * (Math.max(1, Math.min(24, Math.round(x))) - 1) / 23; S.pause(); S.draw(); });
    var read = el('div', 'pnt-demo__read');

    var V = view3d('pnt-demo__canvas--wide', 'The Earth with a GPS satellite moving from launch to its orbit, and the constellation filling up.', cam, function () { S.draw(); });
    var S = stepper(root, {
      names: ['1. Launch', '2. Raise the orbit', '3. Fill the slots'], dur: DUR,
      text: [
        'A rocket takes off from Florida and releases the satellite in an elliptical transfer orbit (yellow). The satellite then coasts up to the altitude of the GPS orbit.',
        'Each time the satellite passes the high point, it fires its engine. The low point rises until the orbit is a circle (blue).',
        'More launches fill the 24 slots in six planes. Drag across the chart to add or remove satellites.'
      ],
      draw: function (s, t) {
        var n = s < 2 ? 0 : 1 + Math.round(23 * Math.min(1, t / 9)), z = s ? 1 : smooth((t - 1) / 2.5), sat, k, i;
        var cape = gpsOrbit(NODE, U0, 1), c = [cape[0] * (1 - z), cape[1] * (1 - z), cape[2] * (1 - z)];
        V.begin(c, lerp(1.4, 4.9, z), lerp(1.1, 4.4, z));
        V.globe('earth', [0, 0, 0], 1, maps.earth);
        if (s === 0) {
          var up = Math.min(1, t / 2), rise = [];
          for (i = 0; i <= 30; i++) { k = up * i / 30; rise.push(gpsOrbit(NODE, lerp(U0, UP, k), lerp(1.003, LOW, smooth(k)))); }
          V.line(rise, ORANGE, 2.5, 1);
          sat = rise[30];
          if (t > 2) { var M = Math.PI * Math.min(1, (t - 2) / 4.5); V.line(path(LOW, 0, 2 * Math.PI), YELLOW, 1.2, 0.35, [5, 5]); V.line(path(LOW, 0, M), YELLOW, 2.5, 1); k = kepler(M, LOW); sat = gpsOrbit(NODE, UP + k[0], k[1]); }
          V.dot([cape[0] * 1.01, cape[1] * 1.01, cape[2] * 1.01], 5, ORANGE, 1, INK);
          if (t < 2.5) V.text('Launch site', cape, 20);
        } else if (s === 1) {
          /* Three burns, one at each pass of the high point */
          var q = LOW; for (i = 0; i < 3; i++) q += (R - 0.001 - LOW) / 3 * smooth((t - TURN * i) / 0.5);
          k = kepler(Math.PI + 2 * Math.PI * t / TURN, q); sat = gpsOrbit(NODE, UP + k[0], k[1]);
          V.line(path(LOW, 0, 2 * Math.PI), YELLOW, 1.2, 0.35, [5, 5]);
          V.line(path(q, 0, 2 * Math.PI), t > 2 * TURN + 0.5 ? BLUE : YELLOW, 2.5, 1);
          if (t % TURN < 0.5 && t < 3 * TURN - 0.1) { V.dot(sat, 14, ORANGE, 0.6); V.text('Engine on', sat, -20, true); }
        } else {
          for (k = 0; k < 6; k++) V.line(ring(NODE + k * Math.PI / 3), k ? WHITE : BLUE, k ? 1 : 2, k ? 0.25 : 0.9);
          var u = UP + Math.PI + 2 * Math.PI * DUR[1] / TURN + 0.06 * t;
          for (i = 0; i < 24; i++) V.dot(slot(i, u), i < n ? 5.5 : 3, i < n ? BLUE : IDLE, i < n ? 1 : 0.5, i < n ? WHITE : null);
        }
        if (sat) { V.dot(sat, 7, WHITE, 1, INK); if (s === 0 && t > 3) V.text('GPS satellite', sat, 22, true); }
        SO.series[0].x = share.slice(0, n + 1).map(function (_, i) { return i; }); SO.series[0].y = share.slice(0, n + 1);
        var h = chart.draw(NaN); h.g.fillStyle = BLUE; h.g.beginPath(); h.g.arc(h.X(n), h.Y(share[n]), 5, 0, 2 * Math.PI); h.g.fill();
        read.textContent = n ? n + (n === 1 ? ' satellite: ' : ' satellites: ') + (share[n] > 99.95 ? '100' : share[n].toFixed(share[n] > 99 ? 1 : 0)) + '% of the Earth sees at least four.' : 'No satellites in service yet.';
      }
    });
    show(root, S.nodes.concat([V.cv, panel('Share of the Earth that sees at least four satellites', [read, chart.node])]));
    S.start();
  }

  /* Step 2: monitoring stations, estimation, prediction, upload. Unit: Earth radii. */
  function gpsGroundDemo(root, _, maps) {
    var D = Math.PI / 180, R = 4.17, INC = 55 * D, orbit = gpsOrbit;
    function site(lat, lon) { return [Math.cos(lat * D) * Math.cos(lon * D), Math.cos(lat * D) * Math.sin(lon * D), Math.sin(lat * D)]; }
    /* Approximate locations of the 16 sites on the map at gps.gov. The first is the master control station. */
    var SITES = [[38.8, -104.5], [28.5, -80.6], [-7.9, -14.4], [-7.3, 72.4], [8.7, 167.7], [21.6, -158.2], [64.8, -147.7], [-0.2, -78.5], [38.9, -77.1], [-34.9, -56.2], [51.5, -1.3], [-25.7, 28.2], [26.2, 50.6], [37.1, 127], [-34.7, 138.6], [-41.3, 174.8]].map(function (s) { return site(s[0], s[1]); });
    var DUR = [6, 7, 7, 8], cam = { az: -2.05, el: 0.4 };
    var U0 = Math.asin(Math.sin(12 * D) / Math.sin(INC)), NODE = -62 * D - Math.atan2(Math.cos(INC) * Math.sin(U0), Math.cos(U0));
    function ring(node, r) { var p = []; for (var i = 0; i <= 120; i++) p.push(orbit(node, i * Math.PI / 60, r)); return p; }
    function pulses(a, b, t, color) { for (var k = 0; k < 3; k++) { var f = (0.45 * t + k / 3) % 1; V.dot(mix(a, b, f), 3, color); } }
    var V = view3d('pnt-demo__canvas--wide', 'The Earth with the GPS monitoring stations, and GPS satellites in orbit.', cam, function () { S.draw(); });
    var S = stepper(root, {
      names: ['1. Measure', '2. Estimate', '3. Predict', '4. Upload and broadcast'], dur: DUR,
      text: [
        'All monitoring stations that can see the satellite track its signal and measure the distance to it. The network covers the whole Earth, so every satellite is always watched.',
        'The stations send their measurements to the master control station. Its Kalman filter corrects the estimated orbit (yellow) until it matches the true one (blue). The error is strongly exaggerated.',
        'The filter result is extended into the future. The prediction becomes less certain with time, as the wider band shows.',
        'A ground antenna uploads the predicted orbit and clock. The satellite then broadcasts them to all users on Earth.'
      ],
      draw: function (s, t) {
        var u = U0 + 0.008 * (t + DUR.slice(0, s).reduce(function (a, b) { return a + b; }, 0)), sat = orbit(NODE, u, R), k, i;
        V.begin([sat[0] * 0.3, sat[1] * 0.3, sat[2] * 0.3 + 0.2], 3.5 + (s === 2 ? 1.4 * smooth(t) : 0), 2.5 + (s === 2 ? 1.7 * smooth(t) : 0));
        V.globe('earth', [0, 0, 0], 1, maps.earth);
        for (k = 0; k < 6; k++) {
          V.line(ring(NODE + k * Math.PI / 3, R), WHITE, 1, 0.13);
          for (i = 0; i < 4; i++) if (k || i) V.dot(orbit(NODE + k * Math.PI / 3, u + i * Math.PI / 2 + k * Math.PI / 12, R), 3.5, IDLE);
        }
        V.line(ring(NODE, R), BLUE, 2, 0.9);
        var seen = SITES.filter(function (p) { var d = sub(sat, p); return dot(d, p) / norm(d) > Math.sin(5 * D); });
        if (s === 0) seen.forEach(function (p, n) { V.link(sat, p, AQUA, 1.5, 0.75 * smooth(t / 0.8 - 0.2 * n)); if (t > 1.5) pulses(sat, p, t + 0.4 * n, AQUA); });
        if (s === 1) {
          SITES.slice(1).forEach(function (p, n) {
            var arc = [];
            for (var q = 0; q <= 30; q++) { var m = unit(mix(p, SITES[0], q / 30)), h = 1.01 + 0.25 * Math.sin(Math.PI * q / 30) * norm(sub(p, SITES[0])) / 2; arc.push([m[0] * h, m[1] * h, m[2] * h]); }
            V.line(arc, AQUA, 1.2, 0.6);
            V.dot(arc[Math.floor(30 * ((0.4 * t + 0.13 * n) % 1))], 3, AQUA);
          });
          var e = Math.exp(-0.75 * Math.max(0, t - 1)) * (t < DUR[1] ? 1 : 0), re = R * (1 + 0.1 * e);
          V.line(ring(NODE + 0.1 * e, re), YELLOW, 2, 0.95, [6, 5]);
          V.dot(orbit(NODE + 0.1 * e, u + 0.16 * e, re), 7, YELLOW, 0.95, INK);
        }
        if (s === 2) {
          var f = 1.1 * smooth(t / 5), mid = [], lo = [], hi = [];
          for (i = 0; i <= 60; i++) { var a = f * i / 60, w = 0.4 * Math.pow(a, 1.5); mid.push(orbit(NODE, u + a, R)); lo.push(orbit(NODE, u + a, R - w)); hi.push(orbit(NODE, u + a, R + w)); }
          V.line(mid, YELLOW, 2.5, 1, [6, 5]); V.line(lo, YELLOW, 1.5, 0.7); V.line(hi, YELLOW, 1.5, 0.7);
          if (f > 0.2) { V.dot(mid[60], 7, YELLOW, 0.95, INK); V.text('Prediction', mid[60], -14); }
        }
        if (s === 3) {
          V.link(SITES[1], sat, YELLOW, 2, 0.9); if (t < 4 || !S.state.playing) pulses(SITES[1], sat, t, YELLOW);
          if (t > 3) [[45, -100], [35, -5], [10, -45], [-15, -65], [-30, -50], [15, -100]].forEach(function (p, n) {
            var g = site(p[0], p[1]); V.link(sat, g, BLUE, 1.2, 0.6 * smooth(t - 3)); pulses(sat, g, t + 0.2 * n, BLUE);
          });
        }
        SITES.forEach(function (p, n) { V.dot([p[0] * 1.01, p[1] * 1.01, p[2] * 1.01], n ? 3.5 : 6, n ? AQUA : ORANGE, 1, INK); });
        V.dot(sat, 8, WHITE, 1, INK); V.text('GPS satellite', sat, 24, true);
      }
    });
    function key(color, text) { var s = el('span'), d = el('span', 'pnt-demo__dot'); d.style.background = color; s.appendChild(d); s.appendChild(document.createTextNode(text)); return s; }
    var keys = el('div', 'pnt-demo__legend'); keys.appendChild(key(ORANGE, 'Master control station')); keys.appendChild(key(AQUA, 'Monitoring stations'));
    show(root, S.nodes.concat([keys, V.cv]));
    S.start();
  }

  /* C/A code of satellite 1 (IS-GPS-200), as +1 and -1 */
  function goldCode() {
    var a = [], b = [], out = [], i;
    for (i = 0; i < 10; i++) { a.push(1); b.push(1); }
    for (i = 0; i < 1023; i++) {
      out.push(a[9] ^ b[1] ^ b[5] ? 1 : -1);
      a.unshift(a[2] ^ a[9]); a.pop();
      b.unshift(b[1] ^ b[2] ^ b[5] ^ b[7] ^ b[8] ^ b[9]); b.pop();
    }
    return out;
  }

  /* Step 3: message, code, and carrier. Not to scale: 3 carrier waves per chip and 8 chips per bit. */
  function gpsSignalDemo(root) {
    var code = goldCode(), BITS = [1, -1, -1, 1, -1, 1, 1, -1, 1, 1, -1, -1], cv = el('canvas', 'pnt-demo__chart pnt-demo__chart--tall'), state = { t: 0, playing: !REDUCED };
    cv.setAttribute('role', 'img'); cv.setAttribute('aria-label', 'Four waves: the navigation message, the ranging code, their product, and the transmitted carrier, which flips where the product changes sign.');
    function bit(x) { return BITS[Math.floor(x / 8) % 12]; }
    function chip(x) { return code[Math.floor(x) % 96]; }
    var ROWS = [
      ['Navigation message', YELLOW, bit, 0], ['Ranging code', AQUA, chip, 0], ['Message \u00d7 code', ORANGE, function (x) { return bit(x) * chip(x); }, 0],
      ['Transmitted signal: carrier \u00d7 message \u00d7 code', BLUE, function (x) { return bit(x) * chip(x) * Math.sin(6 * Math.PI * x); }, 1]
    ];
    var play = button('', function () { state.playing = !state.playing; draw(); }), bar = el('div', 'pnt-demo__bar');
    function draw() {
      play.textContent = state.playing ? 'Pause' : 'Play';
      var g = fit(cv), W = cv.clientWidth, H = cv.clientHeight, span = Math.max(8, Math.min(17, W / 42)), h = H / 4, n = Math.ceil(W * 2), i;
      g.clearRect(0, 0, W, H); g.font = 'bold 12px Helvetica, Arial, sans-serif'; g.textAlign = 'left'; g.lineJoin = 'round';
      ROWS.forEach(function (r, k) {
        var y = h * k + h * 0.62, a = h * 0.24;
        g.strokeStyle = GRID; g.lineWidth = 1; g.beginPath(); g.moveTo(0, y); g.lineTo(W, y); g.stroke();
        g.beginPath();
        for (i = 0; i <= n; i++) g[i ? 'lineTo' : 'moveTo'](W * i / n, y - a * r[2](state.t + span * i / n));
        g.strokeStyle = r[1]; g.lineWidth = 2; g.stroke();
        g.fillStyle = INK; g.fillText(r[0], 0, h * k + 14);
      });
    }
    bar.appendChild(play);
    show(root, [bar, cv]); draw();
    window.addEventListener('resize', draw);
    runner(root, state, function (dt) { state.t = (state.t + 1.6 * dt) % 96; draw(); });
  }

  /* Step 4: correlation with the real code, tracking, and the pseudorange */
  function gpsTrackingDemo(root) {
    var code = goldCode(), N = 2046, DELAY = 361.5, NOISE = 8, rnd = gaussian(5), rx = [], one = [], corr = [], lag = [], shift = 0, i, k, C = 299792.458;
    function wrap(n) { return ((n % N) + N) % N; }
    /* Two samples per chip. Noise 8 times stronger than the signal is typical outdoors; the correlation adds up 4 ms. */
    for (i = 0; i < N; i++) { var c0 = code[wrap(i - 2 * DELAY) >> 1]; one.push(c0 + NOISE * rnd()); rx.push(c0 + NOISE / 2 * rnd()); }
    for (k = 0; k <= N; k++) { var sum = 0; for (i = 0; i < N; i++) sum += rx[i] * code[wrap(i - k) >> 1]; lag.push(k / 2); corr.push(sum / N); }

    var waves = el('canvas', 'pnt-demo__chart'), read = el('div', 'pnt-demo__read'); waves.setAttribute('role', 'img');
    waves.setAttribute('aria-label', 'The received signal looks like noise. Below it is the code copy made by the receiver.');
    var SO = { x: [0, 1023], y: [-0.4, 1.2], left: 40, xticks: [0, 200, 400, 600, 800, 1000], yticks: [[0, '0'], [0.5, '0.5'], [1, '1']], xlabel: 'Shift of the copy [chips]', series: [{ x: [], y: [], color: BLUE }] };
    var search = lineChart(SO, 'Correlation against code shift, with one sharp peak.', scrub);
    var peak = lineChart({ x: [-1.5, 1.5], y: [0, 1.15], left: 40, xticks: [-1.5, -1, -0.5, 0, 0.5, 1, 1.5], yticks: [[0, '0'], [0.5, '0.5'], [1, '1']], xlabel: 'Shift from the true code [chips]', series: [{ x: [-1.5, -1, 0, 1, 1.5], y: [0, 0, 1, 0, 0], color: '#a9b0bb' }] }, 'Correlation peak with the early, prompt, and late copies.', function () {});
    var loopRead = el('div', 'pnt-demo__read');
    function scrub(x) { S.state.step = 0; S.state.manual = Math.round(2 * x) / 2; S.pause(); S.draw(); }

    function drawWaves() {
      var g = fit(waves), W = waves.clientWidth, H = waves.clientHeight, span = 40, y1 = H * 0.4, y2 = H * 0.86;
      g.clearRect(0, 0, W, H); g.lineWidth = 1.5; g.lineJoin = 'round';
      function wave(f, y, color) { g.beginPath(); for (var i = 0; i <= 2 * span; i++) { var x = W * i / (2 * span), v = y - f(i); g[i ? 'lineTo' : 'moveTo'](x, v); g.lineTo(x + W / (2 * span), v); } g.strokeStyle = color; g.stroke(); }
      wave(function (i) { return Math.max(-24, Math.min(24, one[i])) * H * 0.011; }, y1, '#a9b0bb');
      wave(function (i) { return code[wrap(i - 2 * DELAY) >> 1] * H * 0.011; }, y1, ORANGE);
      wave(function (i) { return code[wrap(i - Math.round(2 * shift)) >> 1] * H * 0.07; }, y2, Math.abs(shift - DELAY) < 0.3 ? AQUA : BLUE);
      g.font = 'bold 12px Helvetica, Arial, sans-serif'; g.textAlign = 'left'; g.fillStyle = INK;
      g.fillText('Received: noise (gray) hides the code (orange)', 0, 12); g.fillText('Copy made by the receiver', 0, H * 0.7);
    }

    /* Example for the last step: a satellite 22,512.345 km away, received at 100 s */
    var DIST = 22512.345, T_RX = 100, sent = T_RX - DIST / C, rest = sent - 96, bits = Math.floor(rest / 0.02 + 1e-9), codes = Math.floor((rest - bits * 0.02) / 0.001 + 1e-9), tau = rest - bits * 0.02 - codes * 0.001;
    var table = el('div', 'pnt-demo__sum'), rows = [
      ['Time stamp in the message', '96.000 000 0 s'], [bits + ' whole bits \u00d7 20 ms', '+ ' + sec(bits * 0.02)], [codes + ' whole codes \u00d7 1 ms', '+ ' + sec(codes * 0.001)],
      ['Code shift (' + (tau * 1.023e6).toFixed(1) + ' chips)', '+ ' + sec(tau)], ['Time sent', '= ' + sec(sent)], ['Time received (receiver clock)', ''], ['Pseudorange = c \u00d7 difference', ''], ['True distance', km(DIST)]
    ].map(function (r, n) { var a = el('span', n === 4 || n === 6 ? 'pnt-demo__title' : '', r[0]), b = el('span', n === 4 || n === 6 ? 'pnt-demo__title' : '', r[1]); table.appendChild(a); table.appendChild(b); return [a, b]; });
    function sec(v) { var s = v.toFixed(7), d = s.indexOf('.'); return s.slice(0, d + 4) + ' ' + s.slice(d + 4, d + 7) + ' ' + s.slice(d + 7) + ' s'; }
    function km(v) { return v.toFixed(3).replace(/\B(?=(\d{3})+\.)/, ',') + ' km'; }
    var err = el('input', 'pnt-demo__slider'), errBar = el('div', 'pnt-demo__bar'), errText = el('span', 'pnt-demo__clock');
    err.type = 'range'; err.min = -100; err.max = 100; err.step = 1; err.value = 0; err.setAttribute('aria-label', 'Receiver clock error in microseconds');
    err.addEventListener('input', function () { S.state.step = 2; S.state.t = 99; S.pause(); S.draw(); });
    errBar.appendChild(el('span', 'pnt-demo__label', 'Receiver clock error:')); errBar.appendChild(err); errBar.appendChild(errText);

    var boxes = [
      [read, waves, panel('Correlation (1 = perfect match)', [search.node])],
      [panel('Correlation (1 = perfect match)', [peak.node]), loopRead],
      [table, errBar]
    ].map(function (n) { var b = el('div'); n.forEach(function (x) { b.appendChild(x); }); return b; });
    var S = stepper(root, {
      names: ['1. Search', '2. Track', '3. Pseudorange'], dur: [9, 12, 7],
      text: [
        'The receiver shifts its copy of the code and compares it with the received signal. The result is close to zero, except where the two line up. Drag across the chart to try it yourself.',
        'The satellite keeps moving, so the peak moves too. The receiver compares an early and a late copy. When they are equal, the middle copy sits exactly on the peak.',
        'The receiver adds up the parts of the transmit time, and subtracts it from its own clock. Move the slider: a clock error changes the pseudorange, although the satellite has not moved.'
      ],
      draw: function (s, t) {
        boxes.forEach(function (b, n) { b.style.display = n === s ? '' : 'none'; });
        if (s === 0) {
          if (S.state.playing) S.state.manual = undefined;
          /* The sweep covers all shifts, then returns to the peak */
          var end = t > 7, x = S.state.manual !== undefined ? S.state.manual : end ? DELAY : Math.round(2 * 1023 * t / 7) / 2, n = end || S.state.manual !== undefined ? N : 2 * x;
          shift = x; SO.series[0].x = lag.slice(0, n + 1); SO.series[0].y = corr.slice(0, n + 1);
          drawWaves();
          var h = search.draw(NaN), yv = corr[Math.round(2 * x)];
          h.g.fillStyle = Math.abs(x - DELAY) < 0.3 ? AQUA : INK; h.g.beginPath(); h.g.arc(h.X(x), h.Y(yv), 5, 0, 2 * Math.PI); h.g.fill();
          read.textContent = 'Shift: ' + x.toFixed(1) + ' chips. Correlation: ' + corr[Math.round(2 * x)].toFixed(2) + (Math.abs(x - DELAY) < 0.3 ? '. The codes line up.' : '');
        } else if (s === 1) {
          var cyc = Math.floor(t / 4), e = (cyc % 2 ? -0.42 : 0.42) * Math.exp(-1.3 * Math.max(0, t - 4 * cyc - 0.8)) * smooth((t - 4 * cyc) / 0.6), v = function (d) { return Math.max(0, 1 - Math.abs(d)); }, p = peak.draw(NaN);
          if (REDUCED) e = 0;
          [[-0.5, ORANGE, 'Early'], [0, AQUA, 'Prompt'], [0.5, BLUE, 'Late']].forEach(function (c) {
            var X = p.X(e + c[0]), Y = p.Y(v(e + c[0]));
            p.g.strokeStyle = c[1]; p.g.lineWidth = 2; p.g.beginPath(); p.g.moveTo(X, p.Y(0)); p.g.lineTo(X, Y); p.g.stroke();
            p.g.beginPath(); p.g.arc(X, Y, 6, 0, 2 * Math.PI); p.g.fillStyle = c[1]; p.g.fill();
            p.g.fillStyle = INK; p.g.font = 'bold 12px Helvetica, Arial, sans-serif'; p.g.textAlign = 'center'; p.g.fillText(c[2], X, Y - 11);
          });
          loopRead.textContent = 'Early ' + v(e - 0.5).toFixed(2) + ', late ' + v(e + 0.5).toFixed(2) + ': ' + (Math.abs(e) < 0.03 ? 'equal, so the copy is aligned.' : e > 0 ? 'early is larger, so the copy must move earlier.' : 'late is larger, so the copy must move later.');
        } else {
          var us = +err.value, got = T_RX + us * 1e-6;
          errText.textContent = (us > 0 ? '+' : '') + us + ' \u00b5s';
          rows[5][1].textContent = sec(got); rows[6][1].textContent = km(C * (got - sent));
          rows.forEach(function (r, n) { var o = smooth(1.5 * (t - 0.7 * n)); r[0].style.opacity = r[1].style.opacity = o; });
        }
      }
    });
    show(root, S.nodes.concat(boxes));
    S.start();
  }

  /* Step 5: receiver autonomous integrity monitoring. Least squares with a growing error on satellite 2; noise 1 m. */
  function gpsFaultDemo(root) {
    var D = Math.PI / 180, SKY = [[30, 20], [150, 35], [270, 30], [60, 75], [210, 60], [330, 45], [100, 15]], BAD = 1, LIMIT = { 1: 10.83, 3: 16.27 }; /* chi-square, 0.1% false alarms */
    var G = SKY.map(function (s) { var a = s[0] * D, e = s[1] * D; return [-Math.cos(e) * Math.sin(a), -Math.cos(e) * Math.cos(a), -Math.sin(e), 1]; });
    var rnd = gaussian(3), noise = SKY.map(rnd), count = 7, state = { t: 0, playing: !REDUCED };
    function inverse(A) {
      var n = A.length, M = A.map(function (r, i) { return r.concat(r.map(function (_, j) { return i === j ? 1 : 0; })); }), i, j, k;
      for (i = 0; i < n; i++) {
        for (k = i, j = i; j < n; j++) if (Math.abs(M[j][i]) > Math.abs(M[k][i])) k = j;
        var tmp = M[i]; M[i] = M[k]; M[k] = tmp; var p = M[i][i];
        for (j = 0; j < 2 * n; j++) M[i][j] /= p;
        for (k = 0; k < n; k++) if (k !== i) { var f = M[k][i]; for (j = 0; j < 2 * n; j++) M[k][j] -= f * M[i][j]; }
      }
      return M.map(function (r) { return r.slice(n); });
    }
    function solve(ids, bias) {
      var y = ids.map(function (i) { return noise[i] + (i === BAD ? bias : 0); }), H = ids.map(function (i) { return G[i]; }), A = [0, 1, 2, 3].map(function (a) { return [0, 1, 2, 3].map(function (b) { return H.reduce(function (s, h) { return s + h[a] * h[b]; }, 0); }); });
      var Q = inverse(A), hy = [0, 1, 2, 3].map(function (a) { return H.reduce(function (s, h, i) { return s + h[a] * y[i]; }, 0); }), x = Q.map(function (q) { return q.reduce(function (s, v, i) { return s + v * hy[i]; }, 0); });
      var res = H.map(function (h, i) { return y[i] - h.reduce(function (s, v, j) { return s + v * x[j]; }, 0); });
      var lev = H.map(function (h) { return 1 - h.reduce(function (s, v, a) { return s + v * Q[a].reduce(function (z, q, b) { return z + q * h[b]; }, 0); }, 0); });
      return { x: x, res: res, sse: res.reduce(function (s, v) { return s + v * v; }, 0), w: res.map(function (v, i) { return Math.abs(v) / Math.sqrt(Math.max(1e-9, lev[i])); }) };
    }
    var pick = el('div', 'pnt-demo__bar'), read = el('p', 'pnt-demo__caption'), bars = el('canvas', 'pnt-demo__chart'), map = el('canvas', 'pnt-demo__chart');
    bars.setAttribute('role', 'img'); map.setAttribute('role', 'img');
    pick.appendChild(el('span', 'pnt-demo__label', 'Satellites in view:'));
    var counts = [4, 5, 7].map(function (n) { var b = button(String(n), function () { count = n; P.draw(); }); pick.appendChild(b); return b; });
    var P = player(root, state, 50, 7, 0.5, function (t) { return 'Error ' + t.toFixed(0) + ' m'; }, function (t) {
      var ids = SKY.map(function (_, i) { return i; }).slice(0, count), a = solve(ids, t), dof = count - 4, found = dof > 0 && a.sse > LIMIT[dof], worst = a.w.indexOf(Math.max.apply(null, a.w));
      var fixed = found && dof > 1 ? solve(ids.filter(function (i) { return i !== worst; }), t) : null, off = Math.hypot(a.x[0], a.x[1]);
      counts.forEach(function (b) { b.setAttribute('aria-pressed', String(+b.textContent === count)); });
      read.textContent = !dof ? 'With four satellites, there is always a solution that fits perfectly. All residuals are zero, so the receiver cannot notice the error. Its position is off by ' + off.toFixed(0) + ' m.'
        : !found ? 'The residuals are still within normal noise, so no fault is reported. The position is off by ' + off.toFixed(0) + ' m.'
        : fixed ? 'Fault detected. Satellite ' + (worst + 1) + ' fits worst, so the receiver leaves it out. The position error drops from ' + off.toFixed(0) + ' m to ' + Math.hypot(fixed.x[0], fixed.x[1]).toFixed(0) + ' m.'
        : 'Fault detected: the measurements do not agree. But with only five satellites, the receiver cannot tell which one is wrong. It can only warn the user.';
      /* residuals */
      var g = fit(bars), W = bars.clientWidth, H = bars.clientHeight, LFT = 40, slot = (W - LFT - 8) / 7, top = 40, base = H - 38;
      function Y(v) { return base - Math.min(top, v) / top * (base - 20); }
      g.clearRect(0, 0, W, H); g.font = '12px Helvetica, Arial, sans-serif'; g.lineWidth = 1; g.strokeStyle = GRID;
      [0, 10, 20, 30, 40].forEach(function (v) { g.beginPath(); g.moveTo(LFT, Y(v)); g.lineTo(W - 8, Y(v)); g.stroke(); g.fillStyle = MUTED; g.textAlign = 'right'; g.fillText(String(v), LFT - 6, Y(v) + 4); });
      g.textAlign = 'center'; g.fillText('Satellite', LFT + 3.5 * slot, H - 5);
      SKY.forEach(function (_, i) {
        var x = LFT + (i + 0.5) * slot, on = i < count; g.fillStyle = on ? INK : '#c2c2c2'; g.fillText(String(i + 1), x, base + 15); if (!on) return;
        var v = Math.abs(a.res[i]), w = Math.min(34, slot * 0.6), h = Math.max(1.5, base - Y(v)); g.fillStyle = fixed && i === worst ? RED : BLUE; g.fillRect(x - w / 2, base - h, w, h);
        g.fillStyle = INK; g.fillText(v < 0.05 ? '0' : v.toFixed(1), x, base - h - 5);
      });
      bars.setAttribute('aria-label', 'Residuals in meters: ' + a.res.map(function (v) { return Math.abs(v).toFixed(1); }).join(', '));
      /* horizontal position */
      g = fit(map); W = map.clientWidth; H = map.clientHeight; var cx = W / 2, cy = H / 2, k = (H / 2 - 8) / 60;
      g.clearRect(0, 0, W, H); g.font = '12px Helvetica, Arial, sans-serif'; g.strokeStyle = '#d5d8dd'; g.fillStyle = MUTED; g.textAlign = 'left';
      [20, 40, 60].forEach(function (r) { g.beginPath(); g.arc(cx, cy, r * k, 0, 2 * Math.PI); g.stroke(); g.fillText(r === 60 ? '60 m' : String(r), cx + r * k + 3, cy - 3); });
      function mark(x, color, text) { var X = cx + k * x[0], Yy = cy - k * x[1]; g.fillStyle = color; g.beginPath(); g.arc(X, Yy, 6, 0, 2 * Math.PI); g.fill(); g.strokeStyle = INK; g.lineWidth = 1; g.stroke(); return [X, Yy]; }
      g.strokeStyle = INK; g.beginPath(); g.moveTo(cx - 7, cy); g.lineTo(cx + 7, cy); g.moveTo(cx, cy - 7); g.lineTo(cx, cy + 7); g.stroke();
      mark(a.x, found ? RED : ORANGE); if (fixed) mark(fixed.x, AQUA);
      map.setAttribute('aria-label', 'Horizontal position error: ' + off.toFixed(0) + ' m.');
    });
    function key(color, text) { var s = el('span'), d = el('span', 'pnt-demo__dot'); d.style.background = color; s.appendChild(d); s.appendChild(document.createTextNode(text)); return s; }
    var keys = el('div', 'pnt-demo__legend'); keys.appendChild(key(ORANGE, 'All satellites')); keys.appendChild(key(RED, 'Fault detected')); keys.appendChild(key(AQUA, 'Without the faulty one'));
    show(root, [pick, read, el('div', 'pnt-demo__label', 'Range error of satellite 2:'), P.bar, grid([panel('Residuals: how badly each satellite fits [m]', [bars]), panel('Computed position (+ is the true position)', [keys, map])])]);
    P.start();
  }

  /* ---------- start each demo when it comes near the screen ---------- */
  function fail(root) {
    root.textContent = 'The interactive plot could not be loaded. Please check your connection and reload the page.';
  }
  function load(root) {
    return root.dataset.src ? fetch(root.dataset.src).then(function (r) { if (!r.ok) throw new Error(r.status); return r.json(); }) : Promise.resolve(null);
  }
  function start(root) {
    var FIGURES = { frozen: frozenDemo, transfer: transferDemo, orbit: orbitDemo, ephemeris: ephemerisDemo, rigidity: rigidityDemo, frames: framesDemo, plasma: plasmaDemo, 'gps-deploy': gpsDeployDemo, 'gps-ground': gpsGroundDemo, 'gps-signal': gpsSignalDemo, 'gps-tracking': gpsTrackingDemo, 'gps-fault': gpsFaultDemo }, demo = root.dataset.demo, job;
    if (demo === 'positioning') job = loadMoon().then(function (map) { positioningDemo(root, map); });
    else if (demo === 'constellation') job = Promise.all([loadPlotly(), load(root), loadMoon()]).then(function (r) { return constellationDemo(root, r[1], r[2]); });
    else job = Promise.all([load(root), /^(gps|transfer)/.test(demo) ? null : loadMoon(), demo === 'orbit' || demo === 'plasma' || demo === 'gps-ground' || demo === 'gps-deploy' ? loadEarth() : null, demo === 'plasma' ? loadMap('/assets/data/plasmasphere.png') : null]).then(function (r) { return FIGURES[demo](root, r[0], { moon: r[1], earth: r[2], plasma: r[3] }); });
    job.catch(function (e) { if (window.console) console.error(e); fail(root); });
  }
  function init() {
    Array.prototype.forEach.call(document.querySelectorAll('.pnt-demo[data-demo]'), function (root) {
      var io = new IntersectionObserver(function (en) {
        if (en.some(function (x) { return x.isIntersecting; })) { io.disconnect(); start(root); }
      }, { rootMargin: '400px' });
      io.observe(root);
    });
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init); else init();
})();
