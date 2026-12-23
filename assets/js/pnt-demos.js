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

  /* ---------- start each demo when it comes near the screen ---------- */
  function fail(root) {
    root.textContent = 'The interactive plot could not be loaded. Please check your connection and reload the page.';
  }
  function load(root) {
    return root.dataset.src ? fetch(root.dataset.src).then(function (r) { if (!r.ok) throw new Error(r.status); return r.json(); }) : Promise.resolve(null);
  }
  function start(root) {
    var FIGURES = { frozen: frozenDemo, orbit: orbitDemo, ephemeris: ephemerisDemo, rigidity: rigidityDemo, frames: framesDemo, plasma: plasmaDemo }, demo = root.dataset.demo, job;
    if (demo === 'positioning') job = loadMoon().then(function (map) { positioningDemo(root, map); });
    else if (demo === 'constellation') job = Promise.all([loadPlotly(), load(root), loadMoon()]).then(function (r) { return constellationDemo(root, r[1], r[2]); });
    else job = Promise.all([load(root), loadMoon(), demo === 'orbit' || demo === 'plasma' ? loadEarth() : null, demo === 'plasma' ? loadMap('/assets/data/plasmasphere.png') : null]).then(function (r) { return FIGURES[demo](root, r[0], { moon: r[1], earth: r[2], plasma: r[3] }); });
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
