// Pencil-and-watercolour food sketches, drawn as SVG.
// Each dish type is a function that returns layers: { fill, lines, details }.
// window.drawDish(spec) returns an <svg> string; tools/illustrations/render.js turns them into images.
(function () {
  var INK = "#4a2e24";

  function rnd(seed) { // small deterministic random, so every rebuild draws the same picture
    var s = seed % 2147483647; if (s <= 0) s += 2147483646;
    return function () { s = s * 16807 % 2147483647; return (s - 1) / 2147483646; };
  }
  function hashStr(t) { var h = 7; for (var i = 0; i < t.length; i++) h = (h * 31 + t.charCodeAt(i)) % 1000003; return h; }

  // one shape = watercolour fill (slightly offset, like hand colouring) + pencil outline (drawn twice)
  function shape(d, color, opts) {
    opts = opts || {};
    var out = { fill: "", lines: "" };
    if (color) {
      out.fill = '<path d="' + d + '" fill="' + color + '" opacity="' + (opts.alpha || 1) + '"/>';
      if (!opts.flat) out.fill += '<path d="' + d + '" fill="url(#shade)"/><path d="' + d + '" fill="url(#light)"/>';
      if (opts.gloss) out.fill += '<path d="' + d + '" fill="url(#gloss)"/>';
    }
    if (!opts.noLine) {
      out.lines = '<path d="' + d + '" fill="none" stroke="' + (opts.ink || INK) + '" stroke-width="' + (opts.w || 1.9) + '" stroke-linecap="round" stroke-linejoin="round"/>' +
        '<path d="' + d + '" fill="none" stroke="' + (opts.ink || INK) + '" stroke-width="1" opacity="0.35" transform="translate(1.2 0.8)" stroke-linecap="round"/>';
    }
    return out;
  }
  function line(d, w, op) {
    return { fill: "", lines: '<path d="' + d + '" fill="none" stroke="' + INK + '" stroke-width="' + (w || 1.6) + '" opacity="' + (op || 0.9) + '" stroke-linecap="round" stroke-linejoin="round"/>' };
  }
  function blob(cx, cy, r, color, R, wob) { // irregular round blob (garnish, berries, potatoes)
    var n = 9, pts = [];
    for (var i = 0; i < n; i++) {
      var a = i / n * Math.PI * 2, rr = r * (1 + (R() - 0.5) * (wob || 0.35));
      pts.push([cx + Math.cos(a) * rr, cy + Math.sin(a) * rr * 0.8]);
    }
    var d = "M" + pts[0][0].toFixed(1) + " " + pts[0][1].toFixed(1);
    for (var j = 1; j <= n; j++) {
      var p = pts[j % n], q = pts[(j - 1) % n];
      d += " Q" + q[0].toFixed(1) + " " + q[1].toFixed(1) + " " + ((p[0] + q[0]) / 2).toFixed(1) + " " + ((p[1] + q[1]) / 2).toFixed(1);
    }
    return d + "Z";
  }
  function hatch(x1, y1, x2, y2, n, len) { // light shading strokes
    var d = "";
    for (var i = 0; i < n; i++) {
      var t = i / Math.max(1, n - 1), x = x1 + (x2 - x1) * t, y = y1 + (y2 - y1) * t;
      d += "M" + x.toFixed(1) + " " + y.toFixed(1) + " l" + (len * 0.6).toFixed(1) + " " + (-len).toFixed(1) + " ";
    }
    return line(d, 1, 0.45);
  }
  function steam(x, y) {
    return { fill: "", lines: '<path d="M' + x + ' ' + y + ' c-10 -12 10 -20 0 -34 c-8 -10 6 -16 0 -24 M' + (x + 22) + ' ' + (y - 4) + ' c-10 -12 10 -20 0 -32 M' + (x - 22) + ' ' + (y - 2) + ' c-10 -12 10 -20 0 -30" fill="none" stroke="#FFFFFF" stroke-width="5" opacity="0.75" stroke-linecap="round"/>' +
      '<path d="M' + x + ' ' + y + ' c-10 -12 10 -20 0 -34 M' + (x + 22) + ' ' + (y - 4) + ' c-10 -12 10 -20 0 -32 M' + (x - 22) + ' ' + (y - 2) + ' c-10 -12 10 -20 0 -30" fill="none" stroke="' + INK + '" stroke-width="1.1" opacity="0.35" stroke-linecap="round"/>' };
  }
  function sparkles(R, cx, cy, rx, ry, n) { // little white glints that make food look glossy and fresh
    var d = "";
    for (var i = 0; i < n; i++) {
      var x = cx + (R() - 0.5) * 2 * rx, y = cy + (R() - 0.5) * 2 * ry, k = 3 + R() * 4;
      d += '<path d="M' + x.toFixed(1) + ' ' + y.toFixed(1) + ' q' + k + ' -' + (k * 0.6).toFixed(1) + ' ' + (k * 2.2).toFixed(1) + ' 0" fill="none" stroke="#FFFFFF" stroke-width="2.6" stroke-linecap="round" opacity="0.9"/>';
    }
    return { fill: "", lines: d };
  }
  function sprinkle(R, cx, cy, rx, ry, n, colors, size) {
    var out = [];
    for (var i = 0; i < n; i++) {
      var a = R() * Math.PI * 2, rr = Math.sqrt(R());
      out.push(shape(blob(cx + Math.cos(a) * rx * rr, cy + Math.sin(a) * ry * rr, size * (0.7 + R() * 0.6), colors[i % colors.length], R), colors[i % colors.length], { w: 1.3 }));
    }
    return out;
  }

  /* ---------------- blue-and-white porcelain ---------------- */
  var BLUE = "#2F5DA8", PALE = "#D3E2F6", CHINA = "#FBFAF7";
  function flower(L, x, y, r, R, rot) { // five soft petals + centre, painted in blue
    for (var i = 0; i < 5; i++) {
      var a = (rot || 0) + i / 5 * Math.PI * 2, px = x + Math.cos(a) * r * 0.9, py = y + Math.sin(a) * r * 0.62;
      L.push(shape(blob(px, py, r * 0.62, PALE, R, 0.3), PALE, { ink: BLUE, w: 1.2, flat: true }));
    }
    L.push(shape(blob(x, y, r * 0.32, BLUE, R, 0.2), "#7FA3D9", { ink: BLUE, w: 1, flat: true }));
  }
  function vine(L, d) { L.push({ fill: "", lines: '<path d="' + d + '" fill="none" stroke="' + BLUE + '" stroke-width="1.4" opacity="0.8" stroke-linecap="round"/>' }); }

  /* ---------------- dish types ---------------- */
  var D = {};

  D.bowl = function (c, R) { // soups, curries, ramen, rice bowls, salads
    var L = [];
    L.push(shape("M70 150 Q70 250 200 255 Q330 250 330 150 Z", c.vessel || CHINA));
    vine(L, "M96 196 q30 16 60 4 t60 6 t60 -4 t50 -10");
    flower(L, 126, 214, 12, R, 0.3); flower(L, 200, 228, 14, R, 1.1); flower(L, 276, 212, 12, R, 2.2);
    L.push({ fill: "", lines: '<path d="M78 170 Q200 196 322 170" fill="none" stroke="' + BLUE + '" stroke-width="1.2" opacity="0.6"/>' });
    L.push(shape("M70 150 Q70 112 200 110 Q330 112 330 150 Q330 188 200 190 Q70 188 70 150 Z", c.main, { gloss: true }));
    L.push(sparkles(R, 200, 140, 90, 20, 5));
    L.push(hatch(95, 196, 150, 238, 6, 12));
    L.push(shape("M150 252 Q200 266 250 252 L244 268 Q200 278 156 268 Z", c.vessel || CHINA));
    if (c.noodles) L.push(line("M110 140 q22 -12 45 0 t45 0 t45 0 t45 0 M100 154 q24 -12 48 0 t48 0 t48 0 t48 0 M115 168 q22 -10 44 0 t44 0 t44 0 t40 0", 1.8, 0.7));
    sprinkle(R, 200, 148, 100, 28, c.bits || 9, c.garnish || ["#7FB069"], 10).forEach(function (s) { L.push(s); });
    if (c.hot) L.push(steam(200, 112));
    return L;
  };

  D.burger = function (c, R) {
    var L = [];
    L.push(shape("M95 215 Q95 245 200 248 Q305 245 305 215 Z", "#E3A857"));
    L.push(shape("M88 192 Q200 178 312 194 L312 216 Q200 230 88 216 Z", c.main || "#7A3E2A"));
    L.push(shape("M84 190 Q120 176 150 190 Q180 204 210 188 Q245 176 275 190 Q300 200 316 192 L314 204 Q200 214 86 204 Z", "#F2C14E"));
    L.push(shape("M80 182 Q110 168 140 182 Q170 196 200 180 Q235 166 265 182 Q295 194 320 180 L318 192 Q200 204 82 192 Z", "#8CC152"));
    L.push(shape("M90 180 Q92 105 200 100 Q308 105 310 180 Z", "#E8A64B"));
    L.push(hatch(240, 170, 290, 130, 5, 16));
    for (var i = 0; i < 9; i++) L.push(shape(blob(130 + R() * 140, 120 + R() * 40, 3.2, "#FFF4D8", R, 0.2), "#FFF4D8", { w: 1 }));
    return L;
  };

  D.slice = function (c, R) { // cake & cheesecake slices, pie wedges
    var L = [];
    L.push(shape("M60 230 Q200 268 340 230 Q200 200 60 230 Z", CHINA, { ink: BLUE, w: 1.5 }));
    L.push(shape("M110 215 L290 225 L290 160 L110 150 Z", c.main || "#F4D9A0"));
    L.push(shape("M110 150 L290 160 L215 105 Z", c.top || c.main || "#F7E2B5"));
    L.push(shape("M110 150 L290 160 L290 172 L110 162 Z", c.layer || "#E8B04B", { alpha: 0.85 }));
    L.push(shape("M110 205 L290 215 L290 225 L110 215 Z", c.base || "#B9814A"));
    L.push(hatch(125, 205, 270, 213, 8, 30));
    if (c.garnish) sprinkle(R, 215, 128, 30, 8, 4, c.garnish, 8).forEach(function (s) { L.push(s); });
    return L;
  };

  D.mug = function (c, R) { // hot drinks
    var L = [];
    L.push(shape("M110 245 Q200 262 290 245 Q200 232 110 245 Z", CHINA, { ink: BLUE, w: 1.5 }));
    L.push(shape("M265 150 Q315 150 312 185 Q309 220 262 216", null, { w: 2.4 }));
    L.push(shape("M135 120 L265 120 L255 235 Q200 248 145 235 Z", c.vessel || "#D96C4E"));
    L.push(shape("M135 120 Q200 108 265 120 Q200 134 135 120 Z", c.main || "#8B5A3C"));
    if (c.cream) L.push(shape("M138 122 Q132 98 158 96 Q160 74 186 78 Q200 58 218 76 Q246 72 244 96 Q270 98 262 122 Q200 132 138 122 Z", c.cream));
    if (c.garnish) sprinkle(R, 200, 106, 26, 8, 6, c.garnish, 4).forEach(function (s) { L.push(s); });
    L.push(hatch(150, 220, 175, 140, 6, 18));
    L.push(steam(200, 82));
    return L;
  };


  var PLATE = "M50 200 Q50 150 200 146 Q350 150 350 200 Q350 252 200 256 Q50 252 50 200 Z";
  function plate(L, c, R) {
    L.push(shape(PLATE, c.vessel || CHINA));
    L.push({ fill: "", lines: '<path d="M80 200 Q80 168 200 165 Q320 168 320 200 Q320 236 200 238 Q80 236 80 200 Z" fill="none" stroke="' + BLUE + '" stroke-width="1.3" opacity="0.7"/>' });
    if (!R) return;
    [[0.15, 8], [0.9, 8], [1.75, 9], [2.6, 8], [3.5, 9], [4.4, 8], [5.3, 9]].forEach(function (f) {
      var x = 200 + Math.cos(f[0]) * 136, y = 201 + Math.sin(f[0]) * 46;
      if (y < 178 || y > 226 || true) flower(L, x, y, f[1], R, f[0]);
    });
  }

  D.plate = function (c, R) { // steak, chicken, fish, cutlets, eggs, potatoes
    var L = []; plate(L, c, R);
    if (c.main) {
      L.push(shape("M110 205 Q104 168 165 162 Q238 156 256 182 Q266 214 200 222 Q132 230 110 205 Z", c.main, { gloss: true }));
      L.push(sparkles(R, 185, 185, 50, 18, 3));
      if (c.grill) L.push(line("M135 175 l40 40 M165 168 l45 45 M198 166 l40 40", 2, 0.55));
      if (c.crumb) for (var i = 0; i < 14; i++) L.push(line("M" + (125 + R() * 120).toFixed(0) + " " + (172 + R() * 40).toFixed(0) + " l3 2", 2.2, 0.5));
      if (c.sauce) L.push(shape("M150 175 Q190 160 230 180 Q205 196 160 190 Z", c.sauce, { w: 1.4 }));
    }
    if (c.egg) { L.push(shape(blob(c.main ? 280 : 200, 195, c.main ? 34 : 70, "#FFFDF7", R, 0.4), "#FFFDF7")); L.push(shape(blob(c.main ? 280 : 205, 192, c.main ? 12 : 22, "#F5B529", R, 0.1), "#F5B529")); }
    var n = c.sides === undefined ? 4 : c.sides;
    for (var j = 0; j < n; j++) L.push(shape(blob(c.main ? 270 + (j % 2) * 26 : 130 + (j % 4) * 45, c.main ? 178 + j * 14 : 180 + Math.floor(j / 4) * 32, c.main ? 14 : 22, c.side || "#E9C46A", R), c.side || "#E9C46A"));
    sprinkle(R, c.main ? 290 : 200, 222, 30, 8, c.bits === undefined ? 5 : c.bits, c.garnish || ["#7FB069"], 6).forEach(function (s) { L.push(s); });
    return L;
  };

  D.pasta = function (c, R) {
    var L = []; plate(L, c, R);
    L.push(shape(blob(200, 196, 92, c.main, R, 0.15), c.main || "#F2D27A", { gloss: true }));
    L.push(sparkles(R, 200, 190, 70, 30, 6));
    L.push(line("M118 200 q30 -34 72 -12 t76 10 M128 216 q36 -28 74 -8 t64 6 M140 180 q32 -26 64 -6 t56 2 M150 230 q32 -14 64 -2 t46 0 M126 190 q40 20 80 0 t70 4 M160 206 q30 18 60 2", 2, 0.75));
    if (c.sauce) L.push(shape(blob(205, 190, 48, c.sauce, R, 0.35), c.sauce, { w: 1.5 }));
    sprinkle(R, 205, 192, 70, 22, c.bits || 7, c.garnish || ["#7FB069"], 7).forEach(function (s) { L.push(s); });
    return L;
  };

  D.taco = function (c, R) { // two tacos, half-moon shells standing up
    var L = [];
    L.push(shape("M60 248 Q200 264 340 248 Q200 236 60 248 Z", CHINA, { ink: BLUE, w: 1.5 }));
    var fill = c.fillings || ["#8CC152", "#8B4A2B", "#E8574A"];
    [[-14, 150, 0], [12, 252, 1]].forEach(function (t) {
      var cx = t[1], g = [];
      fill.forEach(function (col, k) {
        for (var i = 0; i < 5; i++) L.push(shape(blob(cx - 62 + i * 31, 152 + k * 7 + (R() - 0.5) * 8, 17 - k * 2, col, R), col, { w: 1.3 }));
      });
      L.push(shape("M" + (cx - 92) + " 160 Q" + (cx - 90) + " 248 " + cx + " 250 Q" + (cx + 90) + " 248 " + (cx + 92) + " 160 Q" + cx + " 178 " + (cx - 92) + " 160 Z", c.shell || "#EFC36A"));
      for (var j = 0; j < 7; j++) L.push(line("M" + (cx - 60 + R() * 120).toFixed(0) + " " + (190 + R() * 45).toFixed(0) + " l2 1", 2.4, 0.45));
    });
    return L;
  };

  D.wrap = function (c, R) {
    var L = [];
    L.push(shape("M60 238 Q200 256 340 238 Q200 226 60 238 Z", CHINA, { ink: BLUE, w: 1.5 }));
    L.push(shape("M70 170 Q70 140 100 138 L260 128 L268 228 L100 236 Q72 236 70 200 Z", c.shell || "#F3DEB0"));
    L.push(shape("M268 178 m-42 0 a42 50 0 1 0 84 0 a42 50 0 1 0 -84 0", c.shell || "#F3DEB0"));
    var cols = c.fillings || ["#8CC152", "#F2C14E", "#C0603A"];
    cols.forEach(function (col, k) { L.push(shape(blob(268 + (k - 1) * 12, 178 + (k % 2 ? -12 : 12), 16, col, R), col, { w: 1.3 })); });
    L.push(hatch(100, 225, 220, 220, 9, 20));
    return L;
  };

  D.pizza = function (c, R) {
    var L = [];
    L.push(shape(blob(200, 195, 140, "#E3A857", R, 0.06), c.crust || "#E3A857"));
    L.push(shape(blob(200, 195, 120, c.main, R, 0.1), c.main || "#D9472B"));
    for (var i = 0; i < 6; i++) L.push(shape(blob(140 + R() * 120, 160 + R() * 70, 22, "#FFF3D6", R), c.cheese || "#FFF3D6", { w: 1.2 }));
    sprinkle(R, 200, 195, 100, 70, c.bits || 8, c.garnish || ["#4E8B3A"], 8).forEach(function (s) { L.push(s); });
    L.push(line("M200 195 L330 170 M200 195 L250 300", 1.4, 0.5));
    return L;
  };

  D.loaf = function (c, R) {
    var L = [];
    L.push(shape("M60 240 Q200 258 340 240 Q200 226 60 240 Z", CHINA, { ink: BLUE, w: 1.5 }));
    L.push(shape("M95 232 L100 160 Q105 122 200 120 Q295 122 300 160 L305 232 Z", c.main || "#C98A4B"));
    L.push(line("M140 140 Q200 158 262 138", 1.6, 0.6));
    if (c.glaze) L.push(shape("M104 150 Q110 124 200 122 Q290 124 296 150 L290 168 Q280 160 270 176 Q258 160 246 170 Q232 158 220 178 Q205 160 190 172 Q176 158 160 176 Q146 160 132 172 Q120 160 106 168 Z", c.glaze));
    if (c.bits) sprinkle(R, 200, 185, 85, 35, c.bits, c.garnish || ["#4A2E1E"], 5).forEach(function (s) { L.push(s); });
    L.push(hatch(240, 225, 290, 180, 6, 22));
    return L;
  };

  D.cookies = function (c, R) {
    var L = [];
    [[150, 200, 62], [255, 190, 58], [205, 140, 55]].forEach(function (p) {
      L.push(shape(blob(p[0], p[1], p[2], c.main, R, 0.12), c.main || "#D9A35B"));
      sprinkle(R, p[0], p[1], p[2] * 0.7, p[2] * 0.5, 6, c.garnish || ["#4A2E1E"], 6).forEach(function (s) { L.push(s); });
    });
    return L;
  };

  D.glass = function (c, R) { // iced drinks, smoothies, milk
    var L = [];
    L.push(shape("M120 250 Q200 262 280 250 Q200 240 120 250 Z", CHINA, { ink: BLUE, w: 1.5 }));
    if (c.layer) L.push(shape("M158 200 L242 200 L238 248 L162 248 Z", c.layer, { noLine: true }));
    L.push(shape("M154 100 L246 100 L238 248 L162 248 Z", c.main || "#F6B7C3", { alpha: 0.9 }));
    L.push(shape("M145 70 L255 70 L240 250 L160 250 Z", null, { w: 2.4 }));
    for (var i = 0; i < 3; i++) L.push(shape("M" + (170 + i * 22) + " " + (108 + i * 14) + " l22 -4 l4 20 l-22 4 Z", "#FFFFFF", { w: 1.2, alpha: 0.7 }));
    L.push(line("M222 40 L206 200", 4, 0.8));
    if (c.cream) L.push(shape("M148 74 Q150 46 178 50 Q192 30 214 46 Q246 44 252 74 Z", c.cream));
    L.push(hatch(168, 230, 176, 140, 5, 22));
    return L;
  };

  D.cocktail = function (c, R) {
    var L = [];
    L.push(shape("M140 250 Q200 262 260 250 Q200 240 140 250 Z", CHINA, { ink: BLUE, w: 1.5 }));
    L.push(shape("M120 100 Q260 100 280 100 Q258 168 200 172 Q142 168 120 100 Z", c.main || "#C9E27A", { alpha: 0.9 }));
    L.push(shape("M105 82 L295 82 Q266 175 200 178 Q134 175 105 82 Z", null));
    L.push(line("M200 178 L200 245", 2.4));
    L.push(shape(blob(285, 86, 22, "#9BCB4B", R, 0.1), c.fruit || "#9BCB4B"));
    if (c.rim) L.push(line("M108 84 L292 84", 4, 0.35));
    return L;
  };

  D.cup = function (c, R) { // layered desserts in glasses, puddings, parfaits, chia
    var L = [];
    L.push(shape("M120 250 Q200 262 280 250 Q200 240 120 250 Z", CHINA, { ink: BLUE, w: 1.5 }));
    var cols = c.layers || ["#5A3220", "#F6E8C8", "#5A3220"], h = 140 / cols.length;
    cols.forEach(function (col, k) { var y = 108 + k * h; L.push(shape("M" + (148 + k * 1.5) + " " + y + " L" + (252 - k * 1.5) + " " + y + " L" + (250 - (k + 1) * 1.5) + " " + (y + h) + " L" + (150 + (k + 1) * 1.5) + " " + (y + h) + " Z", col, { noLine: true })); });
    L.push(shape("M140 90 L260 90 L248 250 L152 250 Z", null));
    if (c.top) L.push(shape("M146 108 Q150 80 178 84 Q196 66 218 82 Q246 80 254 108 Z", c.top));
    if (c.garnish) sprinkle(R, 200, 88, 28, 6, 4, c.garnish, 7).forEach(function (s) { L.push(s); });
    return L;
  };

  D.bake = function (c, R) { // casseroles, gratins, lasagna, skillet dishes, paella
    var L = [];
    if (c.skillet) L.push(shape("M318 160 L380 140 L384 152 L322 176 Z", "#4A4542"));
    else { L.push(shape("M48 168 Q40 150 62 150", null)); L.push(shape("M352 168 Q360 150 338 150", null)); }
    L.push(shape("M60 175 Q60 135 200 132 Q340 135 340 175 L330 214 Q200 246 70 214 Z", c.vessel || (c.skillet ? "#4A4542" : CHINA), c.skillet ? {} : { ink: BLUE }));
    if (!c.skillet && !c.vessel) { vine(L, "M92 208 q36 14 72 4 t72 4 t70 -6"); flower(L, 130, 214, 10, R, 0.4); flower(L, 270, 212, 10, R, 1.7); }
    L.push(shape("M76 170 Q76 146 200 143 Q324 146 324 170 Q324 196 200 198 Q76 196 76 170 Z", c.main || "#E8B04B", { gloss: true }));
    L.push(sparkles(R, 200, 165, 100, 20, 5));
    for (var i = 0; i < (c.bits || 10); i++) { var col = (c.garnish || ["#C26A2E"])[i % (c.garnish || ["x"]).length]; L.push(shape(blob(110 + R() * 180, 152 + R() * 34, 9 + R() * 7, col, R), col, { w: 1.2 })); }
    if (c.eggs) for (var e = 0; e < 3; e++) { L.push(shape(blob(140 + e * 60, 168 + (e % 2) * 8, 22, "#FFFDF7", R, 0.3), "#FFFDF7")); L.push(shape(blob(140 + e * 60, 167 + (e % 2) * 8, 8, "#F5B529", R, 0.1), "#F5B529")); }
    L.push(hatch(100, 210, 170, 226, 6, 14));
    return L;
  };

  D.dumplings = function (c, R) {
    var L = [];
    if (c.buns) {
      L.push(shape("M70 190 L330 190 L320 240 L80 240 Z", "#D9B77E"));
      L.push(line("M80 205 L320 205 M84 222 L316 222", 1.2, 0.5));
      [[140, 175], [260, 175], [200, 150]].forEach(function (p) { L.push(shape("M" + (p[0] - 50) + " " + p[1] + " Q" + (p[0] - 48) + " " + (p[1] - 60) + " " + p[0] + " " + (p[1] - 62) + " Q" + (p[0] + 48) + " " + (p[1] - 60) + " " + (p[0] + 50) + " " + p[1] + " Z", c.main || "#FFF8EC")); });
      if (c.inside) L.push(shape(blob(262, 150, 16, c.inside, R, 0.2), c.inside));
      return L;
    }
    plate(L, c, R);
    [[130, 205], [200, 190], [270, 205]].forEach(function (p) {
      L.push(shape("M" + (p[0] - 46) + " " + p[1] + " Q" + p[0] + " " + (p[1] - 70) + " " + (p[0] + 46) + " " + p[1] + " Q" + p[0] + " " + (p[1] + 16) + " " + (p[0] - 46) + " " + p[1] + " Z", c.main || "#F7E7C6"));
      L.push(line("M" + (p[0] - 20) + " " + (p[1] - 28) + " l6 10 M" + p[0] + " " + (p[1] - 34) + " l0 12 M" + (p[0] + 20) + " " + (p[1] - 28) + " l-6 10", 1.3, 0.6));
      if (c.crisp) L.push(shape("M" + (p[0] - 40) + " " + (p[1] + 2) + " Q" + p[0] + " " + (p[1] + 18) + " " + (p[0] + 40) + " " + (p[1] + 2), "#D08A3C", { w: 1.2 }));
    });
    L.push(shape(blob(320, 175, 18, "#5A3220", R, 0.1), "#5A3220"));
    return L;
  };

  D.skewers = function (c, R) {
    var L = [], cols = c.fruits || ["#E8433A", "#F29E38", "#7BB661"];
    [130, 200, 270].forEach(function (x, k) {
      L.push(line("M" + x + " 60 L" + (x - 10) + " 270", 3, 0.8));
      for (var i = 0; i < 4; i++) { var col = cols[(i + k) % cols.length]; L.push(shape(blob(x - 2 - i * 2.2, 90 + i * 40, 20, col, R, 0.15), col)); L.push(line("M" + (x - 10 - i * 2) + " " + (80 + i * 40) + " q4 -5 9 -4", 1.4, 0.6)); }
    });
    return L;
  };

  D.pancakes = function (c, R) {
    var L = []; plate(L, c, R);
    for (var i = 0; i < 4; i++) { var y = 205 - i * 22; L.push(shape("M100 " + y + " Q100 " + (y - 26) + " 200 " + (y - 28) + " Q300 " + (y - 26) + " 300 " + y + " Q300 " + (y + 18) + " 200 " + (y + 20) + " Q100 " + (y + 18) + " 100 " + y + " Z", c.main || "#E7B062")); }
    L.push(sparkles(R, 200, 135, 60, 8, 3));
    L.push(shape("M120 128 Q200 104 280 128 L276 150 Q260 140 252 170 Q244 140 228 150 Q214 140 206 174 Q196 140 180 150 Q166 140 158 166 Q148 140 124 150 Z", c.syrup || "#B5652B", { alpha: 0.9 }));
    L.push(shape("M180 112 L222 108 L226 124 L184 128 Z", c.top || "#FCE9A6"));
    if (c.garnish) sprinkle(R, 200, 112, 60, 8, 5, c.garnish, 8).forEach(function (s) { L.push(s); });
    return L;
  };

  D.toast = function (c, R) {
    var L = [];
    L.push(shape("M60 240 Q200 256 340 240 Q200 228 60 240 Z", CHINA, { ink: BLUE, w: 1.5 }));
    L.push(shape("M110 232 L110 140 Q105 96 160 98 Q200 70 240 98 Q296 96 290 140 L290 232 Z", c.bread || "#D9A15B"));
    L.push(shape("M124 222 L124 145 Q122 112 165 114 Q200 92 236 114 Q278 112 276 145 L276 222 Z", c.main || "#F6EEDC"));
    sprinkle(R, 200, 170, 60, 40, c.bits || 8, c.garnish || ["#7FB069"], 10).forEach(function (s) { L.push(s); });
    if (c.egg) { L.push(shape(blob(200, 168, 46, "#FFFDF7", R, 0.3), "#FFFDF7")); L.push(shape(blob(204, 165, 15, "#F5B529", R, 0.1), "#F5B529")); }
    return L;
  };

  D.dip = function (c, R) {
    var L = [];
    if (c.chips !== null) [[140, -18], [178, -6], [222, 8], [258, 20]].forEach(function (p, i) {
      L.push(shape("M" + (p[0] - 20) + " 182 L" + (p[0] + 4 + p[1] * 0.6) + " " + (108 + (i % 2) * 14) + " L" + (p[0] + 24) + " 182 Z", c.chips || "#EFC36A", { w: 1.6 }));
    });
    L.push(shape("M110 180 Q110 245 200 248 Q290 245 290 180 Z", c.vessel || "#F4F0EA"));
    L.push(shape("M110 180 Q200 156 290 180 Q200 204 110 180 Z", c.main || "#9CCB6B"));
    sprinkle(R, 200, 180, 60, 10, c.bits || 6, c.garnish || ["#E8574A"], 7).forEach(function (s) { L.push(s); });
    if (c.hot) L.push(steam(200, 145));
    return L;
  };

  D.bar = function (c, R) {
    var L = [];
    L.push(shape("M70 140 L250 110 L280 215 L100 245 Z", c.main || "#5A3220"));
    L.push(line("M130 130 L160 235 M190 120 L220 225 M85 192 L265 162", 1.6, 0.7));
    L.push(shape("M250 110 L300 102 L330 205 L280 215 Z", c.main || "#5A3220"));
    L.push(shape("M250 112 L262 110 L292 212 L280 214 Z", c.inside || "#9CC45B", { w: 1.4 }));
    sprinkle(R, 300, 160, 18, 40, 5, [c.inside || "#9CC45B"], 5).forEach(function (s) { L.push(s); });
    return L;
  };

  D.sushi = function (c, R) {
    var L = []; L.push(shape("M50 230 L350 230 L340 250 L60 250 Z", "#B98552"));
    [110, 200, 290].forEach(function (x) {
      L.push(shape(blob(x, 180, 44, "#FAF8F2", R, 0.06), c.rice || "#FAF8F2"));
      L.push(shape(blob(x, 180, 24, c.wrap || "#2E3B2E", R, 0.06), c.wrap || "#2E3B2E", { w: 1.4 }));
      (c.fillings || ["#F08A5D", "#9CCB6B"]).forEach(function (col, k) { L.push(shape(blob(x - 6 + k * 12, 180, 9, col, R, 0.2), col, { w: 1 })); });
    });
    return L;
  };

  D.gavel = function (c, R) { // The Court's Ruling
    var L = [];
    L.push(shape("M120 230 Q200 250 280 230 L280 214 Q200 234 120 214 Z", "#9A6B42"));
    L.push(shape("M120 214 Q200 196 280 214 Q200 234 120 214 Z", "#B9834F"));
    L.push(shape("M150 150 L300 70 L310 84 L160 166 Z", "#B9834F"));
    L.push(shape("M110 120 L170 92 L196 146 L136 174 Z", "#8A5A34"));
    L.push(line("M118 136 L178 108 M128 156 L188 128", 1.6, 0.6));
    L.push(line("M215 200 l-14 -14 M232 196 l2 -18 M250 202 l14 -12", 1.8, 0.6));
    return L;
  };

  D.jar = function (c, R) { // ginger bug, preserves
    var L = [];
    L.push(shape("M135 95 L265 95 L270 240 Q200 256 130 240 Z", c.main || "#F2D7A0", { alpha: 0.85 }));
    L.push(shape("M128 70 L272 70 L272 96 L128 96 Z", c.lid || "#D9B77E"));
    for (var i = 0; i < 10; i++) L.push(shape(blob(160 + R() * 80, 150 + R() * 80, 4, "#FFFFFF", R, 0.2), "#FFFFFF", { w: 0.9 }));
    L.push(shape(blob(300, 225, 26, "#D9A35B", R, 0.5), "#D9A35B"));
    L.push(hatch(145, 230, 150, 130, 5, 22));
    return L;
  };

  window.SKETCH = { D: D, shape: shape, line: line, blob: blob, hatch: hatch, steam: steam, sprinkle: sprinkle };

  window.drawDish = function (spec) {
    var R = rnd(hashStr(spec.slug || spec.type));
    var c = Object.assign({}, spec.colors || {});

    var layers = (D[spec.type] || D.bowl)(c, R);
    var body = layers.map(function (l) {
      return (l.fill ? '<g filter="url(#wash)" transform="translate(3 2)">' + l.fill + '</g>' : "") +
             (l.lines ? '<g filter="url(#pencil)">' + l.lines + '</g>' : "");
    }).join("");
    var seed = hashStr(spec.slug || "x") % 97;
    return '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 300" width="800" height="600">' +
      '<defs>' +
      '<linearGradient id="shade" x1="0" y1="0" x2="0" y2="1"><stop offset="0.35" stop-color="#3a1408" stop-opacity="0"/><stop offset="1" stop-color="#5a1e04" stop-opacity="0.42"/></linearGradient>' +
      '<radialGradient id="light" cx="0.32" cy="0.25" r="0.6"><stop offset="0" stop-color="#FFE9B8" stop-opacity="0.6"/><stop offset="1" stop-color="#FFF6DD" stop-opacity="0"/></radialGradient>' +
      '<radialGradient id="gloss" cx="0.38" cy="0.3" r="0.22"><stop offset="0" stop-color="#FFFFFF" stop-opacity="0.9"/><stop offset="1" stop-color="#FFFFFF" stop-opacity="0"/></radialGradient>' +
      '<filter id="soft"><feGaussianBlur stdDeviation="9"/></filter>' +
      '<filter id="wash" x="-10%" y="-10%" width="120%" height="120%">' +
      '<feTurbulence type="fractalNoise" baseFrequency="0.018" numOctaves="3" seed="' + seed + '" result="n"/>' +
      '<feDisplacementMap in="SourceGraphic" in2="n" scale="9" xChannelSelector="R" yChannelSelector="G" result="d"/>' +
      '<feTurbulence type="fractalNoise" baseFrequency="0.7" numOctaves="2" seed="' + (seed + 3) + '" result="g"/>' +
      '<feColorMatrix in="g" type="matrix" values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0 0 0 -0.3 1.08" result="ga"/>' +
      '<feComposite in="d" in2="ga" operator="in" result="t"/>' +
      '<feGaussianBlur in="t" stdDeviation="0.5"/>' +
      '</filter>' +
      '<filter id="pencil" x="-5%" y="-5%" width="110%" height="110%">' +
      '<feTurbulence type="fractalNoise" baseFrequency="0.04" numOctaves="2" seed="' + (seed + 9) + '" result="n"/>' +
      '<feDisplacementMap in="SourceGraphic" in2="n" scale="2.6" xChannelSelector="R" yChannelSelector="G" result="d"/>' +
      '<feTurbulence type="fractalNoise" baseFrequency="1.2" numOctaves="1" seed="' + (seed + 1) + '" result="g"/>' +
      '<feColorMatrix in="g" type="matrix" values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0 0 0 -1.4 1.5" result="ga"/>' +
      '<feComposite in="d" in2="ga" operator="in"/>' +
      '</filter>' +
      '</defs>' +
      '<g transform="translate(200 152) scale(1.18) translate(-200 -168)">' +
      '<ellipse cx="205" cy="262" rx="150" ry="16" fill="#3a1408" opacity="0.22" filter="url(#soft)"/>' + body + '</g>' +
      '</svg>';
  };
})();
