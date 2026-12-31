/* Time Twin. Everything is worked out here in the browser; nothing about the visitor is sent anywhere. */
(function () {
  "use strict";
  var $ = function (id) { return document.getElementById(id); }, root = new URL(document.body.dataset.root, location.href);
  var D, M, on = [], here, year = null, timer, SVG = "http://www.w3.org/2000/svg";
  var WHAT = {
    income: ["Income per person", function (v) { return "$" + Math.round(v).toLocaleString("en-US"); }, "Income"],
    life: ["Life expectancy", function (v) { return v.toFixed(1) + " years"; }, "Life expectancy"],
    children: ["Children per woman", function (v) { return v.toFixed(1); }, "Children per woman"],
    childdeath: ["Child deaths before age 5", function (v) { return v.toFixed(v < 10 ? 1 : 0) + " in 1,000"; }, "Child deaths"],
    farm: ["Farming, share of the economy", function (v) { return v.toFixed(1) + "%"; }, "Farming"],
    young: ["People under 15", function (v) { return v.toFixed(1) + "%"; }, "Young people"],
    old: ["People 65 and older", function (v) { return v.toFixed(1) + "%"; }, "Older people"]
  };
  function el(tag, props, kids) {
    var e = document.createElement(tag); Object.assign(e, props || {});
    (kids || []).forEach(function (k) { e.append(k); }); return e;
  }
  function s(tag, attrs, text) {
    var e = document.createElementNS(SVG, tag); for (var k in attrs) e.setAttribute(k, attrs[k]);
    if (text != null) e.textContent = text; return e;
  }
  function flag(c) { return el("img", { src: new URL("flags/" + c + ".svg", root).href, alt: "" }); }
  function name(c) { return D.lands[c].name; }
  function link(c) { return new URL(D.lands[c].slug + "/", root).href; }

  /* ---------- the matching, the same as twin.py ---------- */
  function point(row) { return row.map(function (v, i) { return ((D.log[i] ? Math.log(Math.max(v, .05)) : v) - D.mean[i]) / D.sd[i]; }); }
  function rowOf(c, y) { var n = D.numbers[c], i = n.y.indexOf(y); return i < 0 ? null : n.v[i]; }
  function yearOf(c) { return year && year < D.lands[c].latest && rowOf(c, year) ? year : D.lands[c].latest; }
  function chosen() { return D.names.filter(function (n, i) { return on[i]; }); }
  function every() { return chosen().length === D.names.length; }
  /* Several numbers: one year is compared with one year. One number only: the years 5 and 10 years before count too, so level and speed both match. */
  function twins(c, count, y) {
    y = y || yearOf(c); var sum = 0, out = [], one = chosen().length === 1, lags = one ? [0, 5, 10] : [0], own = D.numbers[c];
    on.forEach(function (w) { sum += w; });
    lags = lags.filter(function (g) { return own.y.indexOf(y - g) >= 0; });
    var a = lags.map(function (g) { return own.p[own.y.indexOf(y - g)]; });
    for (var k in D.numbers) {
      if (k === c) continue;
      var n = D.numbers[k], best = null;
      for (var i = 0; i < n.y.length; i++) {
        if (n.y[i] > y - D.gap || n.ok[i] !== "1") continue;
        var d = 0, l = 0;
        for (; l < lags.length; l++) {
          var b = lags[l] ? n.at[n.y[i] - lags[l]] : n.p[i]; if (!b) break;
          for (var j = 0; j < b.length; j++) d += on[j] * (a[l][j] - b[j]) * (a[l][j] - b[j]);
        }
        if (l < lags.length) continue;
        d = Math.sqrt(d / sum / lags.length);
        if (!best || d < best.d) best = { d: d, c: k, y: n.y[i] };
      }
      if (best) out.push(best);
    }
    return out.sort(function (p, q) { return p.d - q.d; }).slice(0, count);
  }

  /* ---------- drawing ---------- */
  function when(c) { var y = yearOf(c); return y === D.lands[c].latest ? "today" : "in " + y; }
  function headline(c, t) {
    var h = $("say"), w = when(c), now = w === "today", k = chosen(), one = k.length === 1, close = one ? .1 : D.close, loose = one ? .25 : D.loose; h.textContent = "";
    var names = k.map(function (n) { return { children: "family size", young: "share of young people", old: "share of older people" }[n] || WHAT[n][2].toLowerCase(); });
    var by = every() ? "" : k.length > 3 ? "By " + k.length + " numbers, " : "In " + names.slice(0, -1).join(", ") + (k.length > 1 ? " and " : "") + names[k.length - 1] + ", ";
    h.append(by, el("span", { className: "now", textContent: name(c) }), now ? " today" : " " + w);
    if (t.d >= loose) h.append(now ? " is one of a kind. The nearest match is " : " was one of a kind. The nearest match is ", el("span", { className: "then", textContent: name(t.c) + " in " + t.y }), ".");
    else h.append(now ? " looks most like " : " looked most like ", el("span", { className: "then", textContent: name(t.c) + " in " + t.y }), ".");
    $("how-close").textContent = t.d < close ? "This is a close match." : t.d < loose ? "This is a loose match: some numbers fit well, others less." : "No earlier country had numbers like these, so this is only the nearest one.";
    if (one && t.d < loose) $("how-close").textContent = (t.d < close ? "This is a close match" : "This is a loose match") + " in level and in speed over ten years.";
  }
  function world() {
    var m = $("map"); m.setAttribute("viewBox", "0 0 " + M.size.join(" "));
    m.append(s("path", { d: M.other, class: "l" }));
    for (var c in M.land) {
      var p = s("path", { d: M.land[c], class: "l", "data-c": c });
      if (D.lands[c] && D.lands[c].latest) { p.classList.add("c"); p.append(s("title", {}, name(c))); }
      m.append(p);
    }
    m.append(s("g", { id: "over" }));
    m.addEventListener("click", function (e) { var c = e.target.dataset && e.target.dataset.c; if (c && D.lands[c] && D.lands[c].latest) go(c, true); });
  }
  function mark(c, t) {
    document.querySelectorAll("#map .is-now,#map .is-then").forEach(function (p) { p.classList.remove("is-now", "is-then"); });
    var g = $("over"), a = M.spot[c], b = M.spot[t.c], small = innerWidth <= 760, size = small ? 30 : 17; g.textContent = "";
    [[c, "is-now"], [t.c, "is-then"]].forEach(function (x) { var p = document.querySelector('#map path[data-c="' + x[0] + '"]'); if (p) p.classList.add(x[1]); });
    var dx = b[0] - a[0], dy = b[1] - a[1], far = Math.hypot(dx, dy), up = Math.min(120, 18 + far * .28);
    g.append(s("path", { class: "arc", d: "M" + a + "Q" + (a[0] + dx / 2) + "," + (Math.min(a[1], b[1]) + Math.abs(dy) / 2 - up) + " " + b }));
    var words = [[a, name(c) + (when(c) === "today" ? "" : " " + yearOf(c)), "is-now"], [b, name(t.c) + " " + t.y, "is-then"]], left = a[0] <= b[0];
    words.forEach(function (x, i) {
      var p = x[0], first = (i === 0) === left, wide = x[1].length * size * .55, side = first ? -1 : 1;
      if (p[0] + side * (wide + 14) < 0 || p[0] + side * (wide + 14) > M.size[0]) side = -side;
      var y = p[1] + size * .35;
      if (far < 90) y += (p[1] <= x[0 + 0][1] && ((i === 0) === (a[1] <= b[1])) ? -1 : 1) * size * .8;
      g.append(s("circle", { cx: p[0], cy: p[1], r: small ? 9 : 6, class: x[2], stroke: "var(--paper)", "stroke-width": 2 }));
      g.append(s("text", { x: p[0] + side * (small ? 16 : 12), y: y, "text-anchor": side < 0 ? "end" : "start" }, x[1]));
    });
  }
  function table(c, t) {
    var y = yearOf(c), a = rowOf(c, y), b = rowOf(t.c, t.y), T = $("side"), w = when(c); T.textContent = "";
    var head = function (k, w, cls) { return el("th", { scope: "col", className: cls }, [flag(k), name(k), el("br"), w]); };
    T.append(el("thead", {}, [el("tr", {}, [el("th", { textContent: "" }), head(c, w === "today" ? w : String(y), "now"), head(t.c, String(t.y), "then")])]));
    T.append(el("tbody", {}, D.names.map(function (n, i) {
      return el("tr", { className: on[i] ? "" : "off" }, [el("th", { scope: "row", textContent: WHAT[n][0] }), el("td", { textContent: WHAT[n][1](a[i]) }), el("td", { textContent: WHAT[n][1](b[i]) })]);
    })));
    $("side-note").textContent = (w === "today" ? "“Today” is " + y + ", or the newest number the World Bank has. " : "") + "Income is per year, with inflation taken out." + (every() ? "" : " Grey lines did not count in this match.");
  }
  function line(c, i) {
    var n = D.numbers[c], out = n.y.map(function (y, k) { return [y, n.v[k][i]]; });
    n.more.forEach(function (r) { if (r[i + 1] != null) out.push([r[0], r[i + 1]]); });
    return out;
  }
  function charts(c, t) {
    var box = $("charts"), y0 = yearOf(c), past = when(c) !== "today", end = 0; box.textContent = "";
    chosen().concat(["income", "life", "children"]).filter(function (n, i, A) { return A.indexOf(n) === i; }).slice(0, every() ? 0 : 3).concat(every() ? ["income", "life", "children"] : []).forEach(function (n) {
      var i = D.names.indexOf(n), mine = line(c, i).filter(function (p) { return p[0] >= y0 - 15 && p[0] <= y0; }).map(function (p) { return [p[0] - y0, p[1]]; });
      var later = past ? line(c, i).filter(function (p) { return p[0] >= y0; }).map(function (p) { return [p[0] - y0, p[1]]; }) : [];
      var their = line(t.c, i).filter(function (p) { return p[0] >= t.y - 15; }).map(function (p) { return [p[0] - t.y, p[1]]; });
      var W = 320, H = 210, L = 6, R = 62, T = 22, B = 40, x1 = Math.max(15, their[their.length - 1][0], later.length ? later[later.length - 1][0] : 0), all = mine.concat(their, later).map(function (p) { return p[1]; });
      end = Math.max(end, their[their.length - 1][0]);
      var lo = Math.min.apply(0, all), hi = Math.max.apply(0, all), pad = (hi - lo) * .12 || 1; lo = n === "income" ? 0 : lo - pad; hi += pad;
      var X = function (v) { return L + (v + 15) / (x1 + 15) * (W - L - R); }, Y = function (v) { return T + (hi - v) / (hi - lo) * (H - T - B); };
      var path = function (q) { return "M" + q.map(function (p) { return X(p[0]).toFixed(1) + "," + Y(p[1]).toFixed(1); }).join("L"); };
      var g = s("svg", { viewBox: "0 0 " + W + " " + H, role: "img", "aria-label": WHAT[n][0] + " of " + name(t.c) + " after " + t.y + ", next to " + name(c) + " until " + (past ? y0 : "today") });
      g.append(s("line", { x1: L, x2: W - R, y1: H - B, y2: H - B, stroke: "var(--line)" }), s("line", { x1: X(0), x2: X(0), y1: T - 6, y2: H - B, stroke: "var(--soft)", "stroke-dasharray": "3 4" }));
      g.append(s("path", { d: path(their), fill: "none", stroke: "var(--then)", "stroke-width": 3, "stroke-linejoin": "round" }), s("path", { d: path(mine), fill: "none", stroke: "var(--now)", "stroke-width": 3, "stroke-linejoin": "round" }));
      if (later.length) g.append(s("path", { d: path(later), fill: "none", stroke: "var(--now)", "stroke-width": 2.5, "stroke-dasharray": "2 5", "stroke-linecap": "round" }));
      var z = their[their.length - 1], me = mine[mine.length - 1], show = function (v) { return n === "income" ? WHAT[n][1](v) : v.toFixed(1); };
      g.append(s("circle", { cx: X(z[0]), cy: Y(z[1]), r: 4.5, fill: "var(--then)" }), s("circle", { cx: X(me[0]), cy: Y(me[1]), r: 4.5, fill: "var(--now)" }));
      g.append(s("text", { x: X(z[0]) + 9, y: Y(z[1]) + 5, class: "v", style: "fill:var(--then)" }, show(z[1])));
      g.append(s("text", { x: X(0), y: H - B + 17, "text-anchor": "middle", style: "fill:var(--now)" }, past ? y0 : "today"), s("text", { x: X(0), y: H - B + 33, "text-anchor": "middle", style: "fill:var(--then)" }, t.y));
      g.append(s("text", { x: X(z[0]), y: H - B + 33, "text-anchor": "middle", style: "fill:var(--then)" }, t.y + z[0]));
      box.append(el("div", {}, [el("h3", { textContent: WHAT[n][0] }), g]));
    });
    $("next-title").textContent = "What happened next in " + name(t.c);
    $("next-own").hidden = !past; $("next-own").textContent = "The dotted line is what really happened in " + name(c) + " after " + y0 + ". Did it follow its twin?";
    var i = D.names.indexOf("income"), L2 = line(t.c, i), a = rowOf(t.c, t.y)[i], b = L2[L2.length - 1], r = b[1] / a;
    var p = $("next-text"); p.textContent = "";
    p.append(el("span", { className: "then", textContent: name(t.c) }), " after " + t.y + ", next to ", el("span", { className: "now", textContent: name(c) }), (past ? " up to " + y0 : " up to today") + ". By " + b[0] + ", income per person in " + name(t.c) + " was " +
      (r >= 1.95 ? r.toFixed(1) + " times" : r >= 1.03 ? Math.round((r - 1) * 100) + "% higher than" : r > .97 ? "about the same as" : Math.round((1 - r) * 100) + "% lower than") + " its " + t.y + " level.");
  }
  function item(c, text) {
    var a = el("a", { href: link(c) }, [flag(c), el("span", {}, text)]);
    a.addEventListener("click", function (e) { if (e.metaKey || e.ctrlKey || e.shiftKey) return; e.preventDefault(); stop(); year = null; go(c, true); scrollTo(0, 0); });
    return el("li", {}, [a]);
  }
  function show(c, quick) {
    var t = twins(c, 5), T = t[0], now = when(c) === "today", Y = $("year"), n = D.numbers[c]; if (!T) return;
    Y.min = Math.max(1980, n.y[0]); Y.max = D.lands[c].latest; Y.value = yearOf(c); $("year-now").textContent = yearOf(c); Y.disabled = Y.min === Y.max;
    document.querySelectorAll(".chip").forEach(function (b) { b.setAttribute("aria-pressed", b.dataset.n ? !every() && !!on[D.names.indexOf(b.dataset.n)] : every()); });
    headline(c, T); mark(c, T); table(c, T); charts(c, T); document.title = $("say").textContent.replace(/\.$/, "");
    $("others").textContent = ""; t.slice(1).forEach(function (x) { $("others").append(D.lands[x.c].latest ? item(x.c, [el("b", { textContent: name(x.c) }), " in " + x.y]) : el("li", { textContent: name(x.c) + " in " + x.y })); });
    if (quick) return;
    var past = []; if (now) for (var k in D.lands) if (k !== c && D.lands[k].latest) twins(k, 5, D.lands[k].latest).forEach(function (q) { if (q.c === c && q.d < (chosen().length === 1 ? .1 : D.close)) past.push([k, q.y, q.d]); });
    past.sort(function (a, b) { return a[2] - b[2]; });
    $("past-box").hidden = !past.length; $("past").textContent = "";
    $("past-title").textContent = "Who looks like " + name(c) + " did?"; $("past-text").textContent = "These countries today are close to " + name(c) + "\u2019s own past.";
    past.slice(0, 5).forEach(function (x) { $("past").append(item(x[0], [el("b", { textContent: name(x[0]) }), " today, like " + name(c) + " in " + x[1]])); });
    share(c, T);
  }
  function address(c) {                                /* the link remembers the choices */
    var q = []; if (!every()) q.push("by=" + chosen().join("+")); if (when(c) !== "today") q.push("year=" + yearOf(c));
    return link(c) + (q.length ? "?" + q.join("&") : "");
  }
  function read() {
    var q = new URLSearchParams(location.search), by = (q.get("by") || "").split(/[ +,]/).filter(function (n) { return D.names.indexOf(n) >= 0; });
    on = D.weights.map(function (w, i) { return !by.length || by.indexOf(D.names[i]) >= 0 ? w : 0; }); year = +q.get("year") || null; if (year && year < 1980) year = 1980;
  }
  function go(c, push) {
    here = c; $("land").value = c; show(c);
    if (push) try { history.pushState({ c: c }, "", address(c)); } catch (e) { }
  }
  function guess() {
    try { var z = Intl.DateTimeFormat().resolvedOptions().timeZone; if (z === "Asia/Katmandu") return "np"; if (z === "Asia/Calcutta") return "in"; for (var c in D.lands) if (D.lands[c].latest && D.lands[c].zones.indexOf(z) >= 0) return c; } catch (e) { }
    return "np";
  }
  function stop() { clearInterval(timer); timer = null; $("play").textContent = "Play the years"; }
  function options() {
    [""].concat(D.names).forEach(function (n) {
      var b = el("button", { type: "button", className: "chip", textContent: n ? WHAT[n][2] : "Everything" }); b.dataset.n = n;
      b.addEventListener("click", function () {
        var i = D.names.indexOf(n), all = every();
        if (!n) on = D.weights.slice();
        else if (all) on = D.weights.map(function (w, j) { return j === i ? w : 0; });
        else { on[i] = on[i] ? 0 : D.weights[i]; if (!chosen().length) on = D.weights.slice(); }
        stop(); go(here, true);
      });
      $("by").append(b);
    });
    $("year").addEventListener("input", function () { stop(); year = +this.value; show(here, true); });
    $("year").addEventListener("change", function () { go(here, true); });
    $("play").addEventListener("click", function () {
      if (timer) { stop(); go(here, true); return; }
      var Y = $("year"), y = +Y.value >= +Y.max ? +Y.min : +Y.value; $("play").textContent = "Stop";
      year = y; show(here, true);
      timer = setInterval(function () { y++; year = y; if (y >= +Y.max) { year = null; stop(); go(here, true); } else show(here, true); }, 650);
    });
  }
  var file = null;                                   /* the picture, ready for the share menu of a phone */
  function draw(c, t) {                               /* the same card as build.py makes, for any choice */
    var k = chosen(), rows = (every() ? ["income", "life", "children"] : k.concat(["income", "life", "children"]).filter(function (n, i, A) { return A.indexOf(n) === i; })).slice(0, 3);
    var a = rowOf(c, yearOf(c)), b = rowOf(t.c, t.y), v = document.createElement("canvas"), x = v.getContext("2d"); v.width = 1200; v.height = 630;
    var load = function (k) { return new Promise(function (ok) { var i = new Image(); i.onload = function () { ok(i); }; i.onerror = function () { ok(null); }; i.src = new URL("flags/" + k + ".svg", root).href; }); };
    var pill = function (text, y, h, bg, ink, size) { x.font = "600 " + size + "px Text"; var w = x.measureText(text).width + 40; x.fillStyle = bg; x.beginPath(); if (x.roundRect) x.roundRect(600 - w / 2, y - h / 2, w, h, h / 2); else x.rect(600 - w / 2, y - h / 2, w, h); x.fill(); x.fillStyle = ink; x.fillText(text, 600, y); };
    return Promise.all([load(c), load(t.c), document.fonts ? Promise.all([document.fonts.load("800 60px Big"), document.fonts.load("600 30px Text")]) : 0]).then(function (r) {
      x.fillStyle = "#EAF1EF"; x.fillRect(0, 0, 1200, 630); x.fillStyle = "#DCE8F2"; x.fillRect(600, 0, 600, 630); x.textAlign = "center"; x.textBaseline = "middle";
      [[300, r[0], "#B8135B", name(c), when(c), a], [900, r[1], "#0A5AA6", name(t.c), "in " + t.y, b]].forEach(function (p) {
        x.fillStyle = "#fff"; x.beginPath(); x.arc(p[0], 130, 92, 0, 7); x.fill();
        if (p[1]) { x.save(); x.beginPath(); x.arc(p[0], 130, 84, 0, 7); x.clip(); x.drawImage(p[1], p[0] - 84, 46, 168, 168); x.restore(); }
        var s = 66; do { x.font = "800 " + s + "px Big"; s -= 2; } while (x.measureText(p[3]).width > 540);
        x.fillStyle = p[2]; x.fillText(p[3], p[0], 290); x.font = "600 40px Text"; x.fillStyle = "#12211F"; x.fillText(p[4], p[0], 350);
        x.font = "800 40px Big"; x.fillStyle = p[2]; rows.forEach(function (n, i) { x.fillText(WHAT[n][1](p[5][D.names.indexOf(n)]), p[0], 420 + i * 54); });
      });
      pill(when(c) === "today" ? "looks like" : "looked like", 130, 56, "#12211F", "#fff", 32);
      rows.forEach(function (n, i) { pill(WHAT[n][2].toLowerCase(), 420 + i * 54, 44, "#fff", "#4C605C", 28); });
      x.textAlign = "left"; x.font = "800 30px Big"; x.fillStyle = "#12211F"; x.fillText("Time Twin", 40, 600); x.textAlign = "center"; x.font = "600 26px Text"; x.fillText("nareshkhanal.com.np/time-twin", 600, 600);
      x.textAlign = "right"; x.fillStyle = "#4C605C"; x.fillText("Data: World Bank", 1160, 600);
      return new Promise(function (ok) { v.toBlob(ok, "image/png"); });
    });
  }
  var turn = 0, old;
  function share(c, t) {
    var url = address(c), text = $("say").textContent, ask = text + (when(c) === "today" && every() ? " What is your country's twin?" : " Try your own country."), e = encodeURIComponent, mine = ++turn, plain = every() && when(c) === "today";
    var title = "time-twin-" + D.lands[c].slug + (plain ? "" : "-" + (every() ? "" : chosen().join("-") + "-") + yearOf(c)) + ".png";
    $("card").alt = text; $("save").download = title; $("said").textContent = "";
    $("fb").href = "https://www.facebook.com/sharer/sharer.php?u=" + e(url);
    $("x").href = "https://twitter.com/intent/tweet?text=" + e(ask) + "&url=" + e(url);
    $("wa").href = "https://wa.me/?text=" + e(ask + " " + url);
    $("li").href = "https://www.linkedin.com/sharing/share-offsite/?url=" + e(url);
    file = null; $("phone").hidden = true;
    var phone = navigator.canShare && matchMedia("(pointer:coarse)").matches, put = function (u) { $("card").src = $("card-link").href = $("save").href = u; };
    if (plain) put(link(c) + "twin.png");
    if (plain && !phone) return;
    (plain ? fetch(link(c) + "twin.png").then(function (r) { if (!r.ok) throw 0; return r.blob(); }) : draw(c, t)).then(function (b) {
      if (mine !== turn || !b) return;
      if (!plain) { if (old) URL.revokeObjectURL(old); old = URL.createObjectURL(b); put(old); }
      var f = phone && new File([b], title, { type: "image/png" });
      if (f && navigator.canShare({ files: [f] })) { file = f; $("phone").hidden = false; }
    }).catch(function () { });
  }
  function send() { if (file) navigator.share({ files: [file], text: $("say").textContent + " " + address(here) }).catch(function () { }); }
  function copy() {
    var url = address(here), say = function (t) { return function () { $("said").textContent = t; }; };
    if (!navigator.clipboard) return say(url)();
    navigator.clipboard.writeText(url).then(say("Copied. Paste it anywhere."), say(url));
  }
  Promise.all(["data.json", "map.json"].map(function (f) { return fetch(new URL(f, root)).then(function (r) { if (!r.ok) throw 0; return r.json(); }); })).then(function (r) {
    D = r[0]; M = r[1]; read();
    for (var c in D.numbers) { var N = D.numbers[c]; N.p = N.v.map(point); N.at = {}; N.y.forEach(function (y, i) { N.at[y] = N.p[i]; }); }
    world(); options();
    $("land").addEventListener("change", function () { stop(); go(this.value, true); });
    $("any").addEventListener("click", function () { stop(); var k = Object.keys(D.lands).filter(function (c) { return D.lands[c].latest && c !== here; }); go(k[Math.floor(Math.random() * k.length)], true); });
    $("phone").addEventListener("click", send); $("copy").addEventListener("click", copy);
    addEventListener("popstate", function (e) { stop(); read(); go(e.state && e.state.c || first); });
    var first = document.body.dataset.code || guess();
    go(first); window.TT = { twins: twins, D: D };
  }).catch(function (e) { $("how-close").textContent = "The numbers could not be loaded. Please reload the page."; throw e; });
})();
