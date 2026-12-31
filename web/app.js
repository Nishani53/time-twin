/* Time Twin. Everything is worked out here in the browser; nothing about the visitor is sent anywhere. */
(function () {
  "use strict";
  var $ = function (id) { return document.getElementById(id); }, root = new URL(document.body.dataset.root, location.href);
  var D, M, on = [], here, SVG = "http://www.w3.org/2000/svg";
  var WHAT = {
    income: ["Income per person", function (v) { return "$" + Math.round(v).toLocaleString("en-US"); }, "a year, after inflation"],
    life: ["Life expectancy", function (v) { return v.toFixed(1) + " years"; }, ""],
    children: ["Children per woman", function (v) { return v.toFixed(1); }, ""],
    childdeath: ["Child deaths before age 5", function (v) { return v.toFixed(v < 10 ? 1 : 0) + " in 1,000"; }, ""],
    farm: ["Farming, share of the economy", function (v) { return v.toFixed(1) + "%"; }, ""],
    young: ["People under 15", function (v) { return v.toFixed(1) + "%"; }, ""],
    old: ["People 65 and older", function (v) { return v.toFixed(1) + "%"; }, ""]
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
  function twins(c, count) {
    var y = D.lands[c].latest, a = point(rowOf(c, y)), sum = 0, out = [];
    on.forEach(function (w) { sum += w; });
    for (var k in D.numbers) {
      if (k === c) continue;
      var n = D.numbers[k], best = null;
      for (var i = 0; i < n.y.length; i++) {
        if (n.y[i] > y - D.gap || n.ok[i] !== "1") continue;
        var b = n.p[i], d = 0;
        for (var j = 0; j < a.length; j++) d += on[j] * (a[j] - b[j]) * (a[j] - b[j]);
        d = Math.sqrt(d / sum);
        if (!best || d < best.d) best = { d: d, c: k, y: n.y[i] };
      }
      if (best) out.push(best);
    }
    return out.sort(function (p, q) { return p.d - q.d; }).slice(0, count);
  }

  /* ---------- drawing ---------- */
  function headline(c, t) {
    var h = $("say"); h.textContent = "";
    if (t.d >= D.loose) h.append(el("span", { className: "now", textContent: name(c) }), " is one of a kind. The nearest match is ", el("span", { className: "then", textContent: name(t.c) + " in " + t.y }), ".");
    else h.append(el("span", { className: "now", textContent: name(c) }), " today looks most like ", el("span", { className: "then", textContent: name(t.c) + " in " + t.y }), ".");
    $("how-close").textContent = t.d < D.close ? "This is a close match." : t.d < D.loose ? "This is a loose match: some numbers fit well, others less." : "No country in the past had numbers like these, so this is only the nearest one.";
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
    var words = [[a, name(c), "is-now"], [b, name(t.c) + " " + t.y, "is-then"]], left = a[0] <= b[0];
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
    var y = D.lands[c].latest, a = rowOf(c, y), b = rowOf(t.c, t.y), T = $("side"); T.textContent = "";
    var head = function (k, w, cls) { return el("th", { scope: "col", className: cls }, [flag(k), name(k), el("br"), w]); };
    T.append(el("thead", {}, [el("tr", {}, [el("th", { textContent: "" }), head(c, "today", "now"), head(t.c, String(t.y), "then")])]));
    T.append(el("tbody", {}, D.names.map(function (n, i) {
      return el("tr", {}, [el("th", { scope: "row", textContent: WHAT[n][0] }), el("td", { textContent: WHAT[n][1](a[i]) }), el("td", { textContent: WHAT[n][1](b[i]) })]);
    })));
    $("side-note").textContent = "“Today” is " + y + ", or the newest number the World Bank has. Income is per year, with inflation taken out.";
  }
  function line(c, i) {
    var n = D.numbers[c], out = n.y.map(function (y, k) { return [y, n.v[k][i]]; });
    n.more.forEach(function (r) { if (r[i + 1] != null) out.push([r[0], r[i + 1]]); });
    return out;
  }
  function charts(c, t) {
    var box = $("charts"), y0 = D.lands[c].latest, end = 0; box.textContent = "";
    ["income", "life", "children"].forEach(function (n) {
      var i = D.names.indexOf(n), mine = line(c, i).filter(function (p) { return p[0] >= y0 - 15 && p[0] <= y0; }).map(function (p) { return [p[0] - y0, p[1]]; });
      var their = line(t.c, i).filter(function (p) { return p[0] >= t.y - 15; }).map(function (p) { return [p[0] - t.y, p[1]]; });
      var W = 320, H = 210, L = 6, R = 62, T = 22, B = 40, x1 = Math.max(15, their[their.length - 1][0]), all = mine.concat(their).map(function (p) { return p[1]; });
      end = Math.max(end, their[their.length - 1][0]);
      var lo = Math.min.apply(0, all), hi = Math.max.apply(0, all), pad = (hi - lo) * .12 || 1; lo = n === "income" ? 0 : lo - pad; hi += pad;
      var X = function (v) { return L + (v + 15) / (x1 + 15) * (W - L - R); }, Y = function (v) { return T + (hi - v) / (hi - lo) * (H - T - B); };
      var path = function (q) { return "M" + q.map(function (p) { return X(p[0]).toFixed(1) + "," + Y(p[1]).toFixed(1); }).join("L"); };
      var g = s("svg", { viewBox: "0 0 " + W + " " + H, role: "img", "aria-label": WHAT[n][0] + " of " + name(t.c) + " after " + t.y + ", next to " + name(c) + " until today" });
      g.append(s("line", { x1: L, x2: W - R, y1: H - B, y2: H - B, stroke: "var(--line)" }), s("line", { x1: X(0), x2: X(0), y1: T - 6, y2: H - B, stroke: "var(--soft)", "stroke-dasharray": "3 4" }));
      g.append(s("path", { d: path(their), fill: "none", stroke: "var(--then)", "stroke-width": 3, "stroke-linejoin": "round" }), s("path", { d: path(mine), fill: "none", stroke: "var(--now)", "stroke-width": 3, "stroke-linejoin": "round" }));
      var z = their[their.length - 1], me = mine[mine.length - 1], show = function (v) { return n === "income" ? WHAT[n][1](v) : v.toFixed(1); };
      g.append(s("circle", { cx: X(z[0]), cy: Y(z[1]), r: 4.5, fill: "var(--then)" }), s("circle", { cx: X(me[0]), cy: Y(me[1]), r: 4.5, fill: "var(--now)" }));
      g.append(s("text", { x: X(z[0]) + 9, y: Y(z[1]) + 5, class: "v", style: "fill:var(--then)" }, show(z[1])));
      g.append(s("text", { x: X(0), y: H - B + 17, "text-anchor": "middle", style: "fill:var(--now)" }, "today"), s("text", { x: X(0), y: H - B + 33, "text-anchor": "middle", style: "fill:var(--then)" }, t.y));
      g.append(s("text", { x: X(z[0]), y: H - B + 33, "text-anchor": "middle", style: "fill:var(--then)" }, t.y + z[0]));
      box.append(el("div", {}, [el("h3", { textContent: WHAT[n][0] }), g]));
    });
    $("next-title").textContent = "What happened next in " + name(t.c);
    var i = D.names.indexOf("income"), L2 = line(t.c, i), a = rowOf(t.c, t.y)[i], b = L2[L2.length - 1], r = b[1] / a;
    var p = $("next-text"); p.textContent = "";
    p.append(el("span", { className: "then", textContent: name(t.c) }), " after " + t.y + ", next to ", el("span", { className: "now", textContent: name(c) }), " up to today. By " + b[0] + ", income per person in " + name(t.c) + " was " +
      (r >= 1.95 ? r.toFixed(1) + " times" : r >= 1.03 ? Math.round((r - 1) * 100) + "% higher than" : r > .97 ? "about the same as" : Math.round((1 - r) * 100) + "% lower than") + " its " + t.y + " level.");
  }
  function item(c, text) {
    var a = el("a", { href: link(c) }, [flag(c), el("span", {}, text)]);
    a.addEventListener("click", function (e) { if (e.metaKey || e.ctrlKey || e.shiftKey) return; e.preventDefault(); go(c, true); scrollTo(0, 0); });
    return el("li", {}, [a]);
  }
  function show(c) {
    var t = twins(c, 5), T = t[0];
    headline(c, T); mark(c, T); table(c, T); charts(c, T);
    $("others").textContent = ""; t.slice(1).forEach(function (x) { $("others").append(D.lands[x.c].latest ? item(x.c, [el("b", { textContent: name(x.c) }), " in " + x.y]) : el("li", { textContent: name(x.c) + " in " + x.y })); });
    var past = []; for (var k in D.lands) if (k !== c && D.lands[k].latest) { twins(k, 5).forEach(function (q) { if (q.c === c && q.d < D.close) past.push([k, q.y, q.d]); }); }
    past.sort(function (a, b) { return a[2] - b[2]; });
    $("past-box").hidden = !past.length; $("past").textContent = "";
    $("past-title").textContent = "Who looks like " + name(c) + " did?"; $("past-text").textContent = "These countries today are close to " + name(c) + "\u2019s own past.";
    past.slice(0, 5).forEach(function (x) { $("past").append(item(x[0], [el("b", { textContent: name(x[0]) }), " today, like " + name(c) + " in " + x[1]])); });
    var plain = on.every(function (w, i) { return w === D.weights[i]; });
    $("share-box").hidden = $("to-card").hidden = !plain; if (plain) share(c, T);
    $("changed").textContent = plain ? "" : "You changed the recipe. The card to share comes back when everything is switched on again.";
    document.title = $("say").textContent.replace(/\.$/, "");
  }
  function go(c, push) {
    here = c; $("land").value = c; show(c);
    if (push) try { history.pushState({ c: c }, "", link(c)); } catch (e) { }
  }
  function guess() {
    try { var z = Intl.DateTimeFormat().resolvedOptions().timeZone; if (z === "Asia/Katmandu") return "np"; if (z === "Asia/Calcutta") return "in"; for (var c in D.lands) if (D.lands[c].latest && D.lands[c].zones.indexOf(z) >= 0) return c; } catch (e) { }
    return "np";
  }
  function recipe() {
    D.names.forEach(function (n, i) {
      var b = el("input", { type: "checkbox", checked: true });
      b.addEventListener("change", function () {
        on[i] = b.checked ? D.weights[i] : 0;
        if (on.filter(Boolean).length < 2) { on[i] = D.weights[i]; b.checked = true; return; }
        show(here);
      });
      $("recipe").append(el("label", {}, [b, WHAT[n][0]]));
    });
  }
  var file = null;                                   /* the picture, ready for the share menu of a phone */
  function share(c, t) {
    var url = link(c), text = $("say").textContent, ask = text + " What is your country's twin?", e = encodeURIComponent, pic = url + "twin.png";
    $("card").src = $("card-link").href = $("save").href = pic; $("card").alt = text; $("save").download = "time-twin-" + D.lands[c].slug + ".png"; $("said").textContent = "";
    $("fb").href = "https://www.facebook.com/sharer/sharer.php?u=" + e(url);
    $("x").href = "https://twitter.com/intent/tweet?text=" + e(ask) + "&url=" + e(url);
    $("wa").href = "https://wa.me/?text=" + e(ask + " " + url);
    $("li").href = "https://www.linkedin.com/sharing/share-offsite/?url=" + e(url);
    file = null; $("phone").hidden = true;
    if (navigator.canShare && matchMedia("(pointer:coarse)").matches) fetch(pic).then(function (r) { if (!r.ok) throw 0; return r.blob(); }).then(function (b) {
      var f = new File([b], "time-twin-" + D.lands[c].slug + ".png", { type: "image/png" });
      if (here === c && navigator.canShare({ files: [f] })) { file = f; $("phone").hidden = false; }
    }).catch(function () { });
  }
  function send() { if (file) navigator.share({ files: [file], text: $("say").textContent + " " + link(here) }).catch(function () { }); }
  function copy() {
    var url = link(here), say = function (t) { return function () { $("said").textContent = t; }; };
    if (!navigator.clipboard) return say(url)();
    navigator.clipboard.writeText(url).then(say("Copied. Paste it anywhere."), say(url));
  }
  Promise.all(["data.json", "map.json"].map(function (f) { return fetch(new URL(f, root)).then(function (r) { if (!r.ok) throw 0; return r.json(); }); })).then(function (r) {
    D = r[0]; M = r[1]; on = D.weights.slice();
    for (var c in D.numbers) D.numbers[c].p = D.numbers[c].v.map(point);
    world(); recipe();
    $("land").addEventListener("change", function () { go(this.value, true); });
    $("any").addEventListener("click", function () { var k = Object.keys(D.lands).filter(function (c) { return D.lands[c].latest && c !== here; }); go(k[Math.floor(Math.random() * k.length)], true); });
    $("phone").addEventListener("click", send); $("copy").addEventListener("click", copy);
    addEventListener("popstate", function (e) { go(e.state && e.state.c || first); });
    var first = document.body.dataset.code || guess();
    go(first); window.TT = { twins: twins, D: D };
  }).catch(function (e) { $("how-close").textContent = "The numbers could not be loaded. Please reload the page."; throw e; });
})();
