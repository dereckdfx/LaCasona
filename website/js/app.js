(function () {
"use strict";

var doc = document, root = doc.documentElement;
var reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;
var $ = function (s, c) { return (c || doc).querySelector(s); };
var $$ = function (s, c) { return [].slice.call((c || doc).querySelectorAll(s)); };
var clamp = function (v, a, b) { return Math.max(a, Math.min(b, v)); };
var lerp = function (a, b, t) { return a + (b - a) * t; };

root.classList.add("js-ready");

/* ---------- Navegación: fondo al hacer scroll ---------- */
var nav = $("#nav");
function onScroll() { nav.classList.toggle("scrolled", window.scrollY > 40); }
addEventListener("scroll", onScroll, { passive: true });
onScroll();

/* ---------- Carrusel del hero ---------- */
var hero = $("#inicio"), stage = $("#stage");
var dishes = $$(".dish"), words = $$(".word"), copies = $$(".slide-copy"),
    ings = $$(".ing-list"), dots = $$(".dots button"), floaters = $$(".fl");
var N = dishes.length, active = 0;
var cur = $("#cur"), live = $("#live"), hint = $(".drag-hint");
var names = ["Al pastor", "Tacos", "Parrilla", "Alambres"];

function posOf(i) {
  var d = ((i - active) % N + N) % N;
  return d === 0 ? 0 : d === 1 ? 1 : d === N - 1 ? -1 : 2;
}

function scatter() {
  var w = innerWidth, h = innerHeight;
  floaters.forEach(function (el, k) {
    var u = Math.sin(k * 1.7 + active * 2.1), v = Math.cos(k * 2.3 + active * 1.3);
    el.style.setProperty("--ox", (u * w * 0.035).toFixed(1) + "px");
    el.style.setProperty("--oy", (v * h * 0.04).toFixed(1) + "px");
    el.style.setProperty("--or", (Math.sin(k + active * 1.9) * 55).toFixed(0) + "deg");
  });
}

function render(silent) {
  hero.dataset.theme = String(active);
  dishes.forEach(function (el, i) { el.dataset.pos = String(posOf(i)); });
  words.forEach(function (el, i) { el.dataset.pos = String(posOf(i)); });
  copies.forEach(function (el, i) {
    var on = i === active;
    el.classList.toggle("is-active", on);
    el.setAttribute("aria-hidden", on ? "false" : "true");
    if (on) el.removeAttribute("inert"); else el.setAttribute("inert", "");
  });
  ings.forEach(function (el, i) {
    var on = i === active;
    el.classList.toggle("is-active", on);
    el.setAttribute("aria-hidden", on ? "false" : "true");
  });
  dots.forEach(function (d, i) { d.setAttribute("aria-current", i === active ? "true" : "false"); });
  cur.textContent = ("0" + (active + 1)).slice(-2);
  if (!silent) live.textContent = "Platillo " + (active + 1) + " de " + N + ": " + names[active];
  scatter();
}

function go(n) {
  n = ((n % N) + N) % N;
  if (n === active) return;
  active = n;
  render(false);
  dismissHint();
}

function dismissHint() { if (hint) hint.classList.add("gone"); }

$("#prev").addEventListener("click", function () { go(active - 1); });
$("#next").addEventListener("click", function () { go(active + 1); });
dots.forEach(function (d, i) { d.addEventListener("click", function () { go(i); }); });

hero.addEventListener("keydown", function (e) {
  if (e.key === "ArrowLeft") { go(active - 1); e.preventDefault(); }
  else if (e.key === "ArrowRight") { go(active + 1); e.preventDefault(); }
});

/* Arrastrar / deslizar + clic en platos laterales */
var dragging = false, moved = false, startX = 0, startY = 0, pid = null;

stage.addEventListener("pointerdown", function (e) {
  if (e.pointerType === "mouse" && e.button !== 0) return;
  dragging = true; moved = false;
  startX = e.clientX; startY = e.clientY; pid = e.pointerId;
});

stage.addEventListener("pointermove", function (e) {
  if (!dragging) return;
  var dx = e.clientX - startX;
  if (!moved && Math.abs(dx) > 8) {
    moved = true;
    stage.classList.add("dragging");
    try { stage.setPointerCapture(pid); } catch (_) {}
  }
  if (moved) dishes[active].style.setProperty("--r", (dx * 0.1).toFixed(1) + "deg");
});

function endDrag(e, cancelled) {
  if (!dragging) return;
  dragging = false;
  stage.classList.remove("dragging");
  dishes[active].style.removeProperty("--r");
  if (cancelled) return;
  var dx = e.clientX - startX, dy = e.clientY - startY;
  if (Math.abs(dx) > 50 && Math.abs(dx) > Math.abs(dy)) go(dx < 0 ? active + 1 : active - 1);
}
stage.addEventListener("pointerup", function (e) { endDrag(e, false); });
stage.addEventListener("pointercancel", function (e) { endDrag(e, true); });

stage.addEventListener("click", function (e) {
  if (moved) { moved = false; return; }
  var f = e.target.closest(".dish");
  if (f && (f.dataset.pos === "1" || f.dataset.pos === "-1")) go(parseInt(f.dataset.i, 10));
});

/* Parallax con el mouse (solo escritorio) */
var tx = 0, ty = 0, mx = 0, my = 0, pRaf = 0;
function pLoop() {
  mx = lerp(mx, tx, 0.08); my = lerp(my, ty, 0.08);
  hero.style.setProperty("--mx", mx.toFixed(3));
  hero.style.setProperty("--my", my.toFixed(3));
  pRaf = (Math.abs(mx - tx) > 0.002 || Math.abs(my - ty) > 0.002) ? requestAnimationFrame(pLoop) : 0;
}
if (!reduced) {
  hero.addEventListener("pointermove", function (e) {
    if (e.pointerType !== "mouse") return;
    tx = (e.clientX / innerWidth - 0.5) * 2;
    ty = (e.clientY / innerHeight - 0.5) * 2;
    if (!pRaf) pRaf = requestAnimationFrame(pLoop);
  }, { passive: true });
  hero.addEventListener("pointerleave", function () {
    tx = 0; ty = 0;
    if (!pRaf) pRaf = requestAnimationFrame(pLoop);
  });
}

var rzT;
addEventListener("resize", function () { clearTimeout(rzT); rzT = setTimeout(scatter, 150); });

/* Estado inicial: los ingredientes "llegan" flotando */
render(true);
if (hint) setTimeout(dismissHint, 14000);

/* ---------- Brasas (canvas 2D, ligeras) ---------- */
(function embers() {
  if (reduced) return;
  var cvs = $("#embers"); if (!cvs || !cvs.getContext) return;
  var ctx = cvs.getContext("2d");
  var parts = [], W = 0, H = 0, running = false, last = 0, raf = 0;
  var COUNT = innerWidth < 700 ? 26 : 46;

  var spr = doc.createElement("canvas"); spr.width = spr.height = 32;
  var sx = spr.getContext("2d"), g = sx.createRadialGradient(16, 16, 0, 16, 16, 16);
  g.addColorStop(0, "rgba(255,240,200,1)"); g.addColorStop(0.3, "rgba(255,170,60,.85)"); g.addColorStop(1, "rgba(255,90,0,0)");
  sx.fillStyle = g; sx.fillRect(0, 0, 32, 32);

  function size() {
    var dpr = Math.min(devicePixelRatio || 1, 1.5);
    W = hero.clientWidth; H = hero.clientHeight;
    cvs.width = Math.round(W * dpr); cvs.height = Math.round(H * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }
  function spawn(p, initial) {
    p.x = Math.random() * W; p.y = initial ? Math.random() * H : H + 12;
    p.r = 3 + Math.random() * 9; p.vy = 16 + Math.random() * 38; p.vx = (Math.random() - 0.5) * 12;
    p.a = 0.35 + Math.random() * 0.6; p.ph = Math.random() * 6.28; p.tw = 1 + Math.random() * 3;
  }
  function frame(t) {
    if (!running) return;
    var dt = Math.min((t - last) / 1000, 0.05); last = t;
    ctx.clearRect(0, 0, W, H);
    for (var i = 0; i < parts.length; i++) {
      var p = parts[i];
      p.y -= p.vy * dt;
      p.x += p.vx * dt + Math.sin(t * 0.001 * p.tw + p.ph) * 0.3;
      if (p.y < -14) spawn(p, false);
      ctx.globalAlpha = p.a * (0.25 + 0.75 * clamp(p.y / H, 0, 1)) * (0.7 + 0.3 * Math.sin(t * 0.004 * p.tw + p.ph));
      ctx.drawImage(spr, p.x - p.r, p.y - p.r, p.r * 2, p.r * 2);
    }
    raf = requestAnimationFrame(frame);
  }
  function start() { if (running) return; running = true; last = performance.now(); raf = requestAnimationFrame(frame); }
  function stop() { running = false; cancelAnimationFrame(raf); }

  size();
  for (var i = 0; i < COUNT; i++) { var p = {}; spawn(p, true); parts.push(p); }
  addEventListener("resize", function () { size(); });

  var inView = true;
  new IntersectionObserver(function (en) { inView = en[0].isIntersecting; inView && !doc.hidden ? start() : stop(); }, { threshold: 0 }).observe(hero);
  doc.addEventListener("visibilitychange", function () { doc.hidden ? stop() : (inView && start()); });
  start();
})();

/* ---------- Aparecer al hacer scroll ---------- */
var reveals = $$(".reveal");
if ("IntersectionObserver" in window) {
  var rio = new IntersectionObserver(function (entries) {
    entries.forEach(function (en) {
      if (en.isIntersecting) { en.target.classList.add("in"); rio.unobserve(en.target); }
    });
  }, { rootMargin: "0px 0px -8% 0px", threshold: 0.08 });
  reveals.forEach(function (el) { rio.observe(el); });
} else {
  reveals.forEach(function (el) { el.classList.add("in"); });
}

/* ---------- Contadores ---------- */
var counters = $$("[data-count]");
function fmt(el, v) {
  var dec = parseInt(el.dataset.dec || "0", 10);
  el.textContent = dec ? v.toFixed(dec) : String(Math.round(v));
}
if (!reduced && "IntersectionObserver" in window) {
  counters.forEach(function (el) { fmt(el, 0); });
  var cio = new IntersectionObserver(function (entries) {
    entries.forEach(function (en) {
      if (!en.isIntersecting) return;
      cio.unobserve(en.target);
      var el = en.target, end = parseFloat(el.dataset.count), t0 = performance.now(), dur = 1500;
      (function tick(now) {
        var p = clamp((now - t0) / dur, 0, 1), e = 1 - Math.pow(1 - p, 3);
        fmt(el, end * e);
        if (p < 1) requestAnimationFrame(tick);
      })(t0);
    });
  }, { threshold: 0.6 });
  counters.forEach(function (el) { cio.observe(el); });
}

/* ---------- Parallax de la foto del manifiesto ---------- */
(function maniParallax() {
  var photo = $("#maniPhoto"); if (!photo || reduced) return;
  var visible = false, ticking = false;
  function update() {
    ticking = false;
    var r = photo.getBoundingClientRect();
    var p = (r.top + r.height / 2 - innerHeight / 2) / innerHeight;
    photo.style.setProperty("--py", (-clamp(p, -1, 1) * 38).toFixed(1));
  }
  function req() { if (visible && !ticking) { ticking = true; requestAnimationFrame(update); } }
  new IntersectionObserver(function (en) { visible = en[0].isIntersecting; req(); }, { rootMargin: "20% 0px" }).observe(photo);
  addEventListener("scroll", req, { passive: true });
})();

/* ---------- Mapa: se carga solo cuando lo pides ---------- */
var mapBtn = $("#mapLoad");
if (mapBtn) mapBtn.addEventListener("click", function () {
  var f = doc.createElement("iframe");
  f.src = "https://www.google.com/maps?q=La+Casona+Taquer%C3%ADa+Carlos+Tec%C3%A1mac&output=embed";
  f.title = "Mapa de La Casona Taquería Carlos en Los Héroes Tecámac";
  f.loading = "lazy"; f.referrerPolicy = "no-referrer-when-downgrade"; f.allowFullscreen = true;
  $("#map").appendChild(f);
  mapBtn.remove();
});

})();
