// Recipe page: servings scaler, unit switch, ingredient ticks, cook mode,
// favorites + planner (shared with the main page), print and share.
(function () {
  var slug = document.body.getAttribute("data-slug");
  var baseYield = Number(document.body.getAttribute("data-base-yield")) || 0;
  var statusEl = document.getElementById("rp-status");
  var yearEl = document.getElementById("year");
  if (yearEl) yearEl.textContent = new Date().getFullYear();

  var store = {
    get: function (k, d) { try { var v = localStorage.getItem(k); return v ? JSON.parse(v) : d; } catch (e) { return d; } },
    set: function (k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} }
  };
  function say(msg) { statusEl.textContent = msg; clearTimeout(say.t); say.t = setTimeout(function () { statusEl.textContent = ""; }, 4000); }

  /* ---------- quantities ---------- */
  var FR = { "¼": 0.25, "½": 0.5, "¾": 0.75, "⅓": 1 / 3, "⅔": 2 / 3, "⅛": 0.125 };
  var NUM = "(\\d+\\s+\\d+\\/\\d+|\\d+\\/\\d+|\\d*\\.?\\d+(?:\\s*[¼½¾⅓⅔⅛])?|[¼½¾⅓⅔⅛])";
  var UNIT = "(kg|g|ml|l|cups?|tbsp|tsp|oz|lbs?|pounds?|ounces?)";
  // number, optional range, optional unit — not followed by letters like "cm", "-inch", "°"
  var QTY_RE = new RegExp(NUM + "(?:\\s*[–-]\\s*" + NUM + ")?(\\s*)" + UNIT + "?(?![a-zA-Z°″\"'\\d./-])", "gi");

  function parseNum(s) {
    s = s.trim();
    var m;
    if ((m = s.match(/^(\d+)\s+(\d+)\/(\d+)$/))) return +m[1] + m[2] / m[3];
    if ((m = s.match(/^(\d+)\/(\d+)$/))) return m[1] / m[2];
    if (FR[s] != null) return FR[s];
    if ((m = s.match(/^(\d*\.?\d+)\s*([¼½¾⅓⅔⅛])$/))) return +m[1] + FR[m[2]];
    return parseFloat(s);
  }
  function nice(n, unit) {
    unit = (unit || "").toLowerCase();
    if (unit === "g" || unit === "ml") return String(n >= 100 ? Math.round(n / 10) * 10 : n >= 20 ? Math.round(n / 5) * 5 : Math.round(n));
    if (unit === "kg" || unit === "l") return String(Math.round(n * 100) / 100);
    if (unit === "oz") return String(Math.round(n * 2) / 2);
    var whole = Math.floor(n + 1e-6), rest = n - whole;
    var opts = [[0, ""], [0.125, "⅛"], [0.25, "¼"], [1 / 3, "⅓"], [0.5, "½"], [2 / 3, "⅔"], [0.75, "¾"], [1, ""]];
    var best = opts[0];
    opts.forEach(function (o) { if (Math.abs(o[0] - rest) < Math.abs(best[0] - rest)) best = o; });
    if (best[0] === 1) { whole += 1; best = opts[0]; }
    if (n > 10) return String(Math.round(n));
    return (whole ? String(whole) : "") + best[1] || "0";
  }
  function canon(u) {
    u = (u || "").toLowerCase();
    if (/^cups?$/.test(u)) return "cup";
    if (/^(lbs?|pounds?)$/.test(u)) return "lb";
    if (/^(oz|ounces?)$/.test(u)) return "oz";
    return u;
  }
  function convert(n, unit, mode) {
    var u = canon(unit);
    if (mode === "metric") {
      if (u === "cup") return n * 240 >= 1000 ? [n * 0.24, "l"] : [n * 240, "ml"];
      if (u === "oz") return n * 28.35 >= 1000 ? [n * 0.02835, "kg"] : [n * 28.35, "g"];
      if (u === "lb") return n * 453.6 >= 1000 ? [n * 0.4536, "kg"] : [n * 453.6, "g"];
    } else if (mode === "us") {
      if (u === "g") return n >= 450 ? [n / 453.6, "lb"] : [n / 28.35, "oz"];
      if (u === "kg") return [n * 2.205, "lb"];
      if (u === "ml") return n >= 60 ? [n / 240, n / 240 > 1 ? "cups" : "cup"] : [n / 15, "Tbsp"];
      if (u === "l") return [n * 1000 / 240, "cups"];
    }
    return [n, unit];
  }

  var scale = 1, units = "orig";
  var rows = Array.prototype.slice.call(document.querySelectorAll(".ing-text"));
  function render() {
    rows.forEach(function (el) {
      var orig = el.getAttribute("data-orig");
      if (scale === 1 && units === "orig") { el.textContent = orig; return; }
      var first = true, single = false;
      el.textContent = orig.replace(QTY_RE, function (all, a, b, sp, unit, offset) {
        // Only touch a bare number (no unit) when it starts the line, e.g. "3 eggs".
        if (!unit && !(first && offset === 0)) { first = false; return all; }
        first = false;
        var lo = parseNum(a) * scale, hi = b ? parseNum(b) * scale : null;
        var u = unit || "";
        if (unit && units !== "orig") {
          var c1 = convert(lo, unit, units); lo = c1[0];
          if (hi != null) hi = convert(hi, unit, units)[0];
          u = c1[1];
        }
        if (hi == null && lo <= 1 && /^cups$/i.test(u)) u = u.slice(0, -1);
        if (hi == null && lo <= 1 && !u) single = true;
        return nice(lo, u) + (hi != null ? "–" + nice(hi, u) : "") + (u ? sp + u : sp);
      });
      // "1 eggs" -> "1 egg" when a scaled-down count lands on one
      if (single) el.textContent = el.textContent.replace(/^(\S+\s+)([a-z]+[^s\W])s\b/, "$1$2");
    });
    var y = document.getElementById("yield");
    if (y && y.getAttribute("data-orig") == null) y.setAttribute("data-orig", y.textContent);
    if (y) {
      var base = y.getAttribute("data-orig");
      y.textContent = scale === 1 || !baseYield ? base : base + " → about " + nice(baseYield * scale) + " at " + nice(scale) + "×";
    }
  }
  function pressGroup(sel, btn) {
    document.querySelectorAll(sel + " button").forEach(function (b) { b.setAttribute("aria-pressed", String(b === btn)); });
  }
  var scalerEl = document.querySelector(".scaler"), unitsEl = document.querySelector(".units");
  if (scalerEl) scalerEl.addEventListener("click", function (e) {
    var b = e.target.closest("button"); if (!b) return;
    scale = Number(b.getAttribute("data-scale")); pressGroup(".scaler", b); render();
  });
  if (unitsEl) unitsEl.addEventListener("click", function (e) {
    var b = e.target.closest("button"); if (!b) return;
    units = b.getAttribute("data-units"); pressGroup(".units", b); render();
    store.set("ss-units-v1", units);
  });
  var savedUnits = store.get("ss-units-v1", "orig");
  if (savedUnits !== "orig") {
    var ub = document.querySelector('.units [data-units="' + savedUnits + '"]');
    if (ub) ub.click();
  }

  /* ---------- tick off ingredients and steps ---------- */
  document.querySelectorAll(".steps ol > li").forEach(function (li) {
    li.tabIndex = 0;
    function toggle() { li.classList.toggle("done"); }
    li.addEventListener("click", toggle);
    li.addEventListener("keydown", function (e) { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); toggle(); } });
  });

  /* ---------- cook mode: big text + keep the screen awake ---------- */
  var cookBtn = document.getElementById("cook-mode"), lock = null;
  function wake() {
    if (!("wakeLock" in navigator) || !document.body.classList.contains("cooking")) return;
    navigator.wakeLock.request("screen").then(function (l) { lock = l; }).catch(function () {});
  }
  cookBtn.addEventListener("click", function () {
    var on = document.body.classList.toggle("cooking");
    cookBtn.setAttribute("aria-pressed", String(on));
    cookBtn.textContent = on ? "Exit cook mode" : "Start cook mode";
    if (on) {
      wake();
      say("wakeLock" in navigator ? "Cook mode on — your screen will stay awake. Tap a step to tick it off." : "Cook mode on. Tap a step to tick it off.");
      (document.querySelector(".rp-ings") || document.querySelector(".rp-method")).scrollIntoView({ behavior: "smooth" });
    } else if (lock) { lock.release(); lock = null; }
  });
  document.addEventListener("visibilitychange", function () { if (document.visibilityState === "visible") wake(); });

  /* ---------- favorites + planner (same storage as the main page) ---------- */
  var favBtn = document.getElementById("fav");
  function favs() { return store.get("ss-favs-v1", []); }
  function paintFav() {
    var on = favs().indexOf(slug) !== -1;
    favBtn.setAttribute("aria-pressed", String(on));
    favBtn.textContent = on ? "♥ Saved" : "♥ Save";
  }
  favBtn.addEventListener("click", function () {
    var f = favs(), i = f.indexOf(slug);
    if (i === -1) f.push(slug); else f.splice(i, 1);
    store.set("ss-favs-v1", f); paintFav();
    say(i === -1 ? "Saved to your favorites on this device." : "Removed from favorites.");
  });
  paintFav();

  var DAYS = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"];
  var dlg = document.getElementById("plan-dlg"), daysEl = document.getElementById("plan-days");
  DAYS.forEach(function (d, di) {
    var b = document.createElement("button");
    b.type = "button"; b.className = "btn"; b.textContent = d;
    b.addEventListener("click", function () {
      var p = store.get("ss-planner-v1", {});
      p[di] = p[di] || [];
      if (p[di].indexOf(slug) === -1) p[di].push(slug);
      store.set("ss-planner-v1", p);
      dlg.close(); say("Added to " + d + " in your weekly planner.");
    });
    daysEl.appendChild(b);
  });
  document.getElementById("plan").addEventListener("click", function () {
    if (dlg.showModal) dlg.showModal(); else say("Your browser can't open the planner here — use the main page.");
  });

  /* ---------- print + share ---------- */
  document.getElementById("print").addEventListener("click", function () { window.print(); });
  document.getElementById("share").addEventListener("click", function () {
    var data = { title: document.querySelector("h1").textContent, url: location.href };
    if (navigator.share) { navigator.share(data).catch(function () {}); return; }
    if (navigator.clipboard) navigator.clipboard.writeText(location.href).then(function () { say("Link copied — paste it anywhere."); }, function () { say(location.href); });
    else say(location.href);
  });
})();
