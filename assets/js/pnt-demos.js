/* Interactive 3D demos for the LuPNT page and the Lunar PNT Primer.
   Data: assets/data/constellations.json, simulated with LuPNT.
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
  /* Moon map (longitude -180 to 180, latitude 90 to -90). Resolves to null if it cannot be loaded. */
  var moonJob;
  function loadMoon() {
    moonJob = moonJob || new Promise(function (resolve) {
      var im = new Image();
      im.onload = function () {
        var c = el('canvas'), g = c.getContext('2d');
        c.width = im.naturalWidth; c.height = im.naturalHeight; g.drawImage(im, 0, 0);
        var d = g.getImageData(0, 0, c.width, c.height).data, v = new Uint8Array(c.width * c.height);
        for (var i = 0; i < v.length; i++) v[i] = d[4 * i];
        resolve({ w: c.width, h: c.height, v: v });
      };
      im.onerror = function () { resolve(null); };
      im.src = '/assets/data/moon_relief.jpg';
    });
    return moonJob;
  }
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

  /* ---------- start each demo when it comes near the screen ---------- */
  function fail(root) {
    root.textContent = 'The interactive plot could not be loaded. Please check your connection and reload the page.';
  }
  function start(root) {
    if (root.dataset.demo === 'positioning') { loadMoon().then(function (map) { positioningDemo(root, map); }); return; }
    var jobs = [loadPlotly(), loadMoon()];
    if (root.dataset.src) jobs.push(fetch(root.dataset.src).then(function (r) { if (!r.ok) throw new Error(r.status); return r.json(); }));
    Promise.all(jobs).then(function (r) {
      return constellationDemo(root, r[2], r[1]);
    }).catch(function (e) { if (window.console) console.error(e); fail(root); });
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
