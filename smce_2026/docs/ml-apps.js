/*!
 * ml-apps.js — interactive teaching widgets for Quarto RevealJS slides
 * (replacements for the shinylive apps in "Species Distribution modelling").
 *
 * No dependencies: works offline, loads instantly, and prints in PDF export.
 *
 * Usage in a .qmd slide:
 *
 *   ```{=html}
 *   <div class="poly-app"></div>
 *   ```
 *
 *   ```{=html}
 *   <div class="enet-app"></div>
 *   ```
 *
 * Load the script once, e.g. next to custom.js in the YAML header: under
 * `header-includes: |` add a script tag whose src is "ml-apps.js".
 *
 * Optional data attributes:
 *   <div class="poly-app" data-degree="1"></div>             initial degree (1-10)
 *   <div class="enet-app" data-alpha="0" data-c="0.22"></div>   initial alpha and constraint size
 *
 * Colours can be changed through CSS variables on .ml-app (see CSS below).
 */
(function () {
  "use strict";

  var SVGNS = "http://www.w3.org/2000/svg";

  /* ------------------------------------------------------------------ */
  /* Styles (scoped to .ml-app so the slide theme is not affected)       */
  /* ------------------------------------------------------------------ */
  var CSS = [
    ".ml-app{--ml-accent:#003865;--ml-red:#d62728;--ml-blue:#1f5bd6;--ml-orange:#f28e1c;",
    "  --ml-purple:#9a32cd;--ml-magenta:#d4148c;--ml-region:#e8473b;",
    "  font-size:20px;line-height:1.3;text-align:left;color:#222;margin:0;}",
    ".ml-app *{box-sizing:border-box;}",
    ".ml-app .ml-controls{display:flex;flex-wrap:wrap;align-items:flex-end;gap:4px 28px;margin:0 0 4px 0;}",
    ".ml-app label{display:flex;align-items:center;gap:8px;margin:0;padding:0;font-size:inherit;",
    "  font-weight:normal;cursor:pointer;user-select:none;-webkit-user-select:none;}",
    ".ml-app .ml-slider{flex:1 1 200px;flex-direction:column;align-items:stretch;gap:0;}",
    ".ml-app .ml-slider .ml-lab{display:flex;justify-content:space-between;align-items:baseline;gap:10px;}",
    ".ml-app .ml-slider output{font-weight:600;font-variant-numeric:tabular-nums;}",
    ".ml-app .ml-ends{display:flex;justify-content:space-between;font-size:15px;color:#666;margin-top:-3px;}",
    ".ml-app input[type=range]{width:100%;margin:3px 0;padding:0;accent-color:var(--ml-accent);cursor:pointer;}",
    ".ml-app input[type=checkbox]{width:20px;height:20px;margin:0;accent-color:var(--ml-accent);cursor:pointer;flex:none;}",
    ".ml-app .ml-check{padding-bottom:6px;}",
    ".ml-app svg{display:block;width:100%;height:auto;max-width:none;max-height:none;margin:0;overflow:hidden;}",
    ".ml-app svg text{font-family:inherit;}",
    /* polynomial app */
    ".ml-poly .ml-body{display:flex;gap:18px;align-items:flex-start;}",
    ".ml-poly .ml-plot{flex:1 1 auto;min-width:0;}",
    ".ml-poly .ml-stats{flex:0 0 300px;font-size:18px;padding-top:6px;}",
    ".ml-poly .ml-model{font-size:19px;margin-bottom:2px;white-space:nowrap;}",
    ".ml-poly .ml-model sub,.ml-poly .ml-model sup{font-size:0.7em;line-height:0;}",
    ".ml-poly .ml-npar{color:#555;margin-bottom:10px;}",
    ".ml-poly .ml-grid{display:grid;grid-template-columns:auto auto auto;column-gap:12px;row-gap:4px;align-items:baseline;}",
    ".ml-poly .ml-grid .ml-h{font-size:15px;color:#666;text-align:right;line-height:1.15;}",
    ".ml-poly .ml-grid .ml-num{text-align:right;font-variant-numeric:tabular-nums;}",
    ".ml-poly .ml-grid .ml-rowlab{display:flex;align-items:center;gap:6px;white-space:nowrap;}",
    ".ml-poly .ml-sw{display:inline-block;width:22px;height:0;border-top:3px solid;flex:none;}",
    ".ml-poly .ml-hint{margin-top:12px;font-size:15px;color:#666;}",
    ".ml-poly .ml-hidden{visibility:hidden;}"
  ].join("\n");

  function injectCSS() {
    if (document.getElementById("ml-apps-css")) return;
    var s = document.createElement("style");
    s.id = "ml-apps-css";
    s.textContent = CSS;
    document.head.appendChild(s);
  }

  /* ------------------------------------------------------------------ */
  /* Small helpers                                                        */
  /* ------------------------------------------------------------------ */
  var uid = 0;

  function svgEl(tag, attrs, parent) {
    var e = document.createElementNS(SVGNS, tag);
    if (attrs) for (var k in attrs) e.setAttribute(k, attrs[k]);
    if (parent) parent.appendChild(e);
    return e;
  }

  function htmlEl(tag, attrs, html, parent) {
    var e = document.createElement(tag);
    if (attrs) for (var k in attrs) e.setAttribute(k, attrs[k]);
    if (html != null) e.innerHTML = html;
    if (parent) parent.appendChild(e);
    return e;
  }

  function scale(d0, d1, r0, r1) {
    var m = (r1 - r0) / (d1 - d0);
    return function (v) { return r0 + (v - d0) * m; };
  }

  function minus(s) { return String(s).replace(/^-/, "−"); }

  function fmtNum(v, digits) {
    var s = v.toLocaleString("en-GB", { minimumFractionDigits: digits, maximumFractionDigits: digits });
    return minus(s);
  }

  function fmt2(v) { return minus((Math.abs(v) < 0.005 ? 0 : v).toFixed(2)); }

  function fmt3(v) { return minus((Math.abs(v) < 0.0005 ? 0 : v).toFixed(3)); }

  /* Lets RevealJS keep using the arrow keys after a control was used. */
  function releaseFocus(input) {
    input.addEventListener("change", function () { input.blur(); });
  }

  function pathFrom(points) {
    var d = "";
    for (var i = 0; i < points.length; i++) {
      d += (i ? "L" : "M") + points[i][0].toFixed(2) + "," + points[i][1].toFixed(2);
    }
    return d;
  }

  /* Basic axes: grid lines, tick labels and axis titles. */
  function drawAxes(g, o) {
    var i, v;
    for (i = 0; i < o.xticks.length; i++) {
      v = o.xticks[i];
      svgEl("line", { x1: o.sx(v), x2: o.sx(v), y1: o.top, y2: o.bottom, stroke: "#e6e6e6", "stroke-width": 1 }, g);
      var tx = svgEl("text", { x: o.sx(v), y: o.bottom + 20, "text-anchor": "middle", "font-size": 15, fill: "#555" }, g);
      tx.textContent = o.xfmt ? o.xfmt(v) : v;
    }
    for (i = 0; i < o.yticks.length; i++) {
      v = o.yticks[i];
      svgEl("line", { x1: o.left, x2: o.right, y1: o.sy(v), y2: o.sy(v), stroke: "#e6e6e6", "stroke-width": 1 }, g);
      var ty = svgEl("text", { x: o.left - 8, y: o.sy(v) + 5, "text-anchor": "end", "font-size": 15, fill: "#555" }, g);
      ty.textContent = o.yfmt ? o.yfmt(v) : v;
    }
    svgEl("rect", { x: o.left, y: o.top, width: o.right - o.left, height: o.bottom - o.top,
      fill: "none", stroke: "#bbb", "stroke-width": 1 }, g);
    var xl = svgEl("text", { x: (o.left + o.right) / 2, y: o.bottom + 42, "text-anchor": "middle", "font-size": 17, fill: "#333" }, g);
    xl.textContent = o.xlab;
    var yl = svgEl("text", { x: 0, y: 0, "text-anchor": "middle", "font-size": 17, fill: "#333",
      transform: "translate(" + (o.left - 44) + "," + (o.top + o.bottom) / 2 + ") rotate(-90)" }, g);
    yl.textContent = o.ylab;
  }

  function clipRect(svg, x, y, w, h) {
    var id = "ml-clip-" + (++uid);
    var defs = svgEl("defs", null, svg);
    var cp = svgEl("clipPath", { id: id }, defs);
    svgEl("rect", { x: x, y: y, width: w, height: h }, cp);
    return "url(#" + id + ")";
  }

  /* ------------------------------------------------------------------ */
  /* Maths: least-squares polynomial fit via discrete orthogonal          */
  /* polynomials (stable up to degree n-1, same fit as lm(y ~ poly(x,q))) */
  /* ------------------------------------------------------------------ */
  function fitPoly(x, y, degree) {
    var n = x.length, i, k;
    var mean = 0; for (i = 0; i < n; i++) mean += x[i]; mean /= n;
    var sd = 0; for (i = 0; i < n; i++) sd += (x[i] - mean) * (x[i] - mean); sd = Math.sqrt(sd / (n - 1));
    var u = x.map(function (v) { return (v - mean) / sd; });
    var alpha = [], beta = [], norm = [], coef = [];
    var pPrev = new Array(n).fill(0), p = new Array(n).fill(1);
    for (k = 0; k <= degree; k++) {
      var nk = 0, yp = 0, up = 0;
      for (i = 0; i < n; i++) { nk += p[i] * p[i]; yp += y[i] * p[i]; up += u[i] * p[i] * p[i]; }
      norm.push(nk);
      coef.push(yp / nk);
      if (k === degree) break;
      var ak = up / nk, bk = k === 0 ? 0 : nk / norm[k - 1];
      alpha.push(ak); beta.push(bk);
      var pNext = new Array(n);
      for (i = 0; i < n; i++) pNext[i] = (u[i] - ak) * p[i] - bk * pPrev[i];
      pPrev = p; p = pNext;
    }
    function predict(v) {
      var t = (v - mean) / sd, a = 0, b = 1, s = coef[0];
      for (var j = 0; j < degree; j++) {
        var c = (t - alpha[j]) * b - beta[j] * a;
        a = b; b = c;
        s += coef[j + 1] * c;
      }
      return s;
    }
    var rss = 0, ybar = 0, tss = 0;
    for (i = 0; i < n; i++) ybar += y[i]; ybar /= n;
    for (i = 0; i < n; i++) {
      var r = y[i] - predict(x[i]);
      rss += r * r; tss += (y[i] - ybar) * (y[i] - ybar);
    }
    if (rss < 1e-9 * tss) rss = 0; // exact interpolation (degree = n - 1)
    return { predict: predict, rss: rss, r2: 1 - rss / tss };
  }

  function rssOn(fit, x, y) {
    var s = 0;
    for (var i = 0; i < x.length; i++) { var r = y[i] - fit.predict(x[i]); s += r * r; }
    return s;
  }

  /* ------------------------------------------------------------------ */
  /* App 1 — polynomial degree, over-fitting and new observations          */
  /* ------------------------------------------------------------------ */
  var POLY = {
    x: [59, 65, 66, 68, 70, 74, 85, 89, 95, 100, 104],
    y: [60, 76, 87, 107, 105, 105.5, 106, 110, 122, 111, 113],
    // identical to the Shiny app: set.seed(2020); sample(60:100, 10); sample(60:122, 10)
    newx: [87, 82, 81, 83, 60, 76, 65, 67, 75, 98],
    newy: [88, 93, 107, 62, 61, 122, 115, 99, 63, 109]
  };

  function modelString(q) {
    function term(k) {
      if (k === 0) return "β<sub>0</sub>";
      if (k === 1) return "β<sub>1</sub>x";
      return "β<sub>" + k + "</sub>x<sup>" + k + "</sup>";
    }
    var terms = [];
    if (q <= 3) { for (var k = 0; k <= q; k++) terms.push(term(k)); }
    else { terms = [term(0), term(1), "…", term(q)]; }
    return "ŷ = " + terms.join(" + ");
  }

  function initPoly(root) {
    root.setAttribute("data-ml-init", "1");
    root.setAttribute("data-prevent-swipe", "");
    root.classList.add("ml-app", "ml-poly");
    var deg0 = Math.min(10, Math.max(1, parseInt(root.getAttribute("data-degree") || "1", 10) || 1));

    // controls
    var controls = htmlEl("div", { "class": "ml-controls" }, null, root);
    var sl = htmlEl("label", { "class": "ml-slider" }, null, controls);
    var lab = htmlEl("span", { "class": "ml-lab" }, "<span>Polynomial degree</span>", sl);
    var out = htmlEl("output", null, String(deg0), lab);
    var range = htmlEl("input", { type: "range", min: 1, max: 10, step: 1, value: deg0 }, null, sl);
    var c1 = htmlEl("label", { "class": "ml-check" }, null, controls);
    var showLm = htmlEl("input", { type: "checkbox" }, null, c1);
    htmlEl("span", null, "Show simple regression", c1);
    var c2 = htmlEl("label", { "class": "ml-check" }, null, controls);
    var showNew = htmlEl("input", { type: "checkbox" }, null, c2);
    htmlEl("span", null, "Add new observations", c2);
    [range, showLm, showNew].forEach(releaseFocus);

    // body: plot + stats
    var body = htmlEl("div", { "class": "ml-body" }, null, root);
    var plotBox = htmlEl("div", { "class": "ml-plot" }, null, body);
    var stats = htmlEl("div", { "class": "ml-stats" }, null, body);

    var W = 660, H = 360, M = { l: 62, r: 12, t: 10, b: 52 };
    var svg = svgEl("svg", { viewBox: "0 0 " + W + " " + H, role: "img",
      "aria-label": "Polynomial regression fit" }, plotBox);
    var left = M.l, right = W - M.r, top = M.t, bottom = H - M.b;
    var sx = scale(56, 107, left, right), sy = scale(40, 165, bottom, top);
    drawAxes(svgEl("g", null, svg), {
      sx: sx, sy: sy, left: left, right: right, top: top, bottom: bottom,
      xticks: [60, 70, 80, 90, 100], yticks: [50, 75, 100, 125, 150], xlab: "x", ylab: "y"
    });
    var clip = clipRect(svg, left, top, right - left, bottom - top);
    var layer = svgEl("g", { "clip-path": clip }, svg);

    var lmFit = fitPoly(POLY.x, POLY.y, 1);

    function render() {
      var q = +range.value;
      out.textContent = q;
      var fit = fitPoly(POLY.x, POLY.y, q);
      while (layer.firstChild) layer.removeChild(layer.firstChild);

      // fitted curve
      var pts = [], N = 500;
      for (var i = 0; i <= N; i++) {
        var xv = 59 + (105 - 59) * i / N;
        var yv = Math.max(-2000, Math.min(2000, fit.predict(xv)));
        pts.push([sx(xv), sy(yv)]);
      }
      // simple regression
      if (showLm.checked) {
        svgEl("path", { d: pathFrom([[sx(59), sy(lmFit.predict(59))], [sx(105), sy(lmFit.predict(105))]]),
          stroke: "#111", "stroke-width": 2, "stroke-dasharray": "7 5", fill: "none" }, layer);
      }
      svgEl("path", { d: pathFrom(pts), stroke: "var(--ml-red)", "stroke-width": 2.6, fill: "none",
        "stroke-linejoin": "round" }, layer);

      // residual segments for the new observations
      if (showNew.checked) {
        for (i = 0; i < POLY.newx.length; i++) {
          var nx = POLY.newx[i], ny = POLY.newy[i];
          if (showLm.checked) {
            svgEl("line", { x1: sx(nx) + 3, x2: sx(nx) + 3, y1: sy(ny), y2: sy(lmFit.predict(nx)),
              stroke: "#111", "stroke-width": 1.6 }, layer);
          }
          svgEl("line", { x1: sx(nx) - 2, x2: sx(nx) - 2, y1: sy(ny), y2: sy(fit.predict(nx)),
            stroke: "var(--ml-red)", "stroke-width": 1.8, "stroke-dasharray": "5 4" }, layer);
        }
      }
      // observed data
      for (i = 0; i < POLY.x.length; i++) {
        svgEl("circle", { cx: sx(POLY.x[i]), cy: sy(POLY.y[i]), r: 7.5, fill: "var(--ml-blue)",
          "fill-opacity": 0.3, stroke: "#222", "stroke-width": 1.2 }, layer);
      }
      if (showNew.checked) {
        for (i = 0; i < POLY.newx.length; i++) {
          svgEl("circle", { cx: sx(POLY.newx[i]), cy: sy(POLY.newy[i]), r: 7.5, fill: "var(--ml-orange)",
            "fill-opacity": 0.75, stroke: "#222", "stroke-width": 1.2 }, layer);
        }
      }

      // statistics panel
      var newRss = showNew.checked ? fmtNum(rssOn(fit, POLY.newx, POLY.newy), 1) : "–";
      var html = "";
      html += '<div class="ml-model">' + modelString(q) + "</div>";
      html += '<div class="ml-npar">' + (q + 1) + " parameters &middot; training R<sup>2</sup> = " +
        fit.r2.toFixed(3) + "</div>";
      html += '<div class="ml-grid">';
      html += '<div></div><div class="ml-h">RSS<br>training</div><div class="ml-h">RSS<br>new data</div>';
      html += '<div class="ml-rowlab"><span class="ml-sw" style="border-color:var(--ml-red)"></span>Degree ' +
        q + '</div><div class="ml-num">' + fmtNum(fit.rss, 1) + '</div><div class="ml-num">' + newRss + "</div>";
      if (showLm.checked) {
        var lmNew = showNew.checked ? fmtNum(rssOn(lmFit, POLY.newx, POLY.newy), 1) : "–";
        html += '<div class="ml-rowlab"><span class="ml-sw" style="border-color:#111;border-top-style:dashed"></span>' +
          'Linear</div><div class="ml-num">' + fmtNum(lmFit.rss, 1) + '</div><div class="ml-num">' + lmNew + "</div>";
      }
      html += "</div>";
      if (!showNew.checked) {
        html += '<div class="ml-hint">Add new observations to see how well each fit predicts unseen data.</div>';
      }
      stats.innerHTML = html;
    }

    range.addEventListener("input", render);
    showLm.addEventListener("change", render);
    showNew.addEventListener("change", render);
    render();
  }

  /* ------------------------------------------------------------------ */
  /* Maths: elastic-net constrained least squares in 2-D                  */
  /*                                                                      */
  /*   minimise (b - b_ols)' R (b - b_ols)                                */
  /*   s.t. (1 - a) * sum(b^2) + a * sum(|b|) <= t,  t = (1 - a) c^2 + a c  */
  /*                                                                      */
  /* t is chosen so every region crosses the axes at +/- c, which makes     */
  /* ridge (a = 0, circle), lasso (a = 1, diamond) and the elastic net      */
  /* directly comparable. Solved via the penalised form with coordinate     */
  /* descent (soft-thresholding gives exact zeros) and bisection on the     */
  /* penalty so the constraint is met with equality.                        */
  /* ------------------------------------------------------------------ */
  // Standardised MLB data (Height ~ Weight + Age - 1, n = 1034):
  // R = cor(Weight, Age), r = cor(X, Height); OLS = solve(R, r)
  var ENET = {
    R: [[1, 0.15784705992899417], [0.15784705992899417, 1]],
    r: [0.5303180233857097, -0.07367013264267831]
  };
  (function () {
    var R = ENET.R, r = ENET.r, det = R[0][0] * R[1][1] - R[0][1] * R[1][0];
    ENET.ols = [(R[1][1] * r[0] - R[0][1] * r[1]) / det, (R[0][0] * r[1] - R[1][0] * r[0]) / det];
  })();

  function soft(z, g) { return z > g ? z - g : (z < -g ? z + g : 0); }

  function enetPenalised(mu, a, start) {
    var R = ENET.R, r = ENET.r, b = start ? start.slice() : [0, 0];
    for (var it = 0; it < 2000; it++) {
      var b0 = soft(r[0] - R[0][1] * b[1], mu * a / 2) / (R[0][0] + mu * (1 - a));
      var b1 = soft(r[1] - R[1][0] * b0, mu * a / 2) / (R[1][1] + mu * (1 - a));
      var ch = Math.abs(b0 - b[0]) + Math.abs(b1 - b[1]);
      b = [b0, b1];
      if (ch < 1e-14) break;
    }
    return b;
  }

  function enetConstraint(b, a) {
    return (1 - a) * (b[0] * b[0] + b[1] * b[1]) + a * (Math.abs(b[0]) + Math.abs(b[1]));
  }

  function solveEnet(a, c) {
    var t = (1 - a) * c * c + a * c, ols = ENET.ols;
    if (enetConstraint(ols, a) <= t) return { beta: ols.slice(), active: false };
    var lo = 0, hi = 1, b = enetPenalised(hi, a);
    while (enetConstraint(b, a) > t && hi < 1e8) { lo = hi; hi *= 2; b = enetPenalised(hi, a, b); }
    for (var i = 0; i < 80; i++) {
      var mid = 0.5 * (lo + hi);
      b = enetPenalised(mid, a, b);
      if (enetConstraint(b, a) > t) lo = mid; else hi = mid;
    }
    b = enetPenalised(hi, a, b);
    return { beta: b, active: true };
  }

  /* boundary radius of the constraint region in direction theta (stable for all a) */
  function regionRadius(theta, a, t) {
    var s = Math.abs(Math.cos(theta)) + Math.abs(Math.sin(theta));
    return 2 * t / (a * s + Math.sqrt(a * a * s * s + 4 * (1 - a) * t));
  }

  function quadForm(d) {
    var R = ENET.R;
    return R[0][0] * d[0] * d[0] + 2 * R[0][1] * d[0] * d[1] + R[1][1] * d[1] * d[1];
  }

  /* points on the ellipse (b - ols)' R (b - ols) = k */
  function ellipsePoints(k, n) {
    var R = ENET.R, ols = ENET.ols;
    var tr = R[0][0] + R[1][1], det = R[0][0] * R[1][1] - R[0][1] * R[1][0];
    var disc = Math.sqrt(tr * tr / 4 - det);
    var l1 = tr / 2 + disc, l2 = tr / 2 - disc;
    var v1 = Math.abs(R[0][1]) > 1e-12 ? [l1 - R[1][1], R[0][1]] : [1, 0];
    var nv = Math.hypot(v1[0], v1[1]); v1 = [v1[0] / nv, v1[1] / nv];
    var v2 = [-v1[1], v1[0]];
    var a1 = Math.sqrt(k / l1), a2 = Math.sqrt(k / l2), pts = [];
    for (var i = 0; i <= n; i++) {
      var ph = 2 * Math.PI * i / n, c = Math.cos(ph) * a1, s = Math.sin(ph) * a2;
      pts.push([ols[0] + c * v1[0] + s * v2[0], ols[1] + c * v1[1] + s * v2[1]]);
    }
    return pts;
  }

  /* ------------------------------------------------------------------ */
  /* App 2 — elastic-net geometry                                        */
  /* ------------------------------------------------------------------ */
  function initEnet(root) {
    root.setAttribute("data-ml-init", "1");
    root.setAttribute("data-prevent-swipe", "");
    root.classList.add("ml-app", "ml-enet");
    var a0 = parseFloat(root.getAttribute("data-alpha")); if (!(a0 >= 0 && a0 <= 1)) a0 = 0;
    var c00 = parseFloat(root.getAttribute("data-c")); if (!(c00 >= 0.05 && c00 <= 0.7)) c00 = 0.22;

    var controls = htmlEl("div", { "class": "ml-controls" }, null, root);
    var s1 = htmlEl("label", { "class": "ml-slider" }, null, controls);
    var l1 = htmlEl("span", { "class": "ml-lab" }, "<span>Mixing parameter &alpha;</span>", s1);
    var outA = htmlEl("output", null, "", l1);
    var rA = htmlEl("input", { type: "range", min: 0, max: 1, step: 0.05, value: a0 }, null, s1);
    htmlEl("span", { "class": "ml-ends" }, "<span>Ridge</span><span>LASSO</span>", s1);
    var s2 = htmlEl("label", { "class": "ml-slider" }, null, controls);
    var l2 = htmlEl("span", { "class": "ml-lab" }, "<span>Constraint size <i>c</i></span>", s2);
    var outC = htmlEl("output", null, "", l2);
    var rC = htmlEl("input", { type: "range", min: 0.05, max: 0.7, step: 0.01, value: c00 }, null, s2);
    htmlEl("span", { "class": "ml-ends" }, "<span>large &lambda;</span><span>small &lambda;</span>", s2);
    [rA, rC].forEach(releaseFocus);

    var W = 600, H = 400, M = { l: 62, r: 10, t: 6, b: 46 };
    var xd = [-0.32, 0.78], yd = [-0.4, 0.3];
    var left = M.l, right = W - M.r, top = M.t;
    var k = (right - left) / (xd[1] - xd[0]);          // 1:1 aspect ratio
    var bottom = top + k * (yd[1] - yd[0]);
    H = Math.ceil(bottom + M.b);
    var svg = svgEl("svg", { viewBox: "0 0 " + W + " " + H, role: "img",
      "aria-label": "Elastic net constraint region and least-squares contours" }, root);
    var sx = scale(xd[0], xd[1], left, right), sy = scale(yd[0], yd[1], bottom, top);
    var axes = svgEl("g", null, svg);
    drawAxes(axes, {
      sx: sx, sy: sy, left: left, right: right, top: top, bottom: bottom,
      xticks: [-0.2, 0, 0.2, 0.4, 0.6], yticks: [-0.2, 0, 0.2],
      xfmt: function (v) { return minus(v.toFixed(1)); }, yfmt: function (v) { return minus(v.toFixed(1)); },
      xlab: "β₁ (weight)", ylab: "β₂ (age)"
    });
    svgEl("line", { x1: sx(0), x2: sx(0), y1: top, y2: bottom, stroke: "#444", "stroke-width": 1.2 }, axes);
    svgEl("line", { x1: left, x2: right, y1: sy(0), y2: sy(0), stroke: "#444", "stroke-width": 1.2 }, axes);

    var clip = clipRect(svg, left, top, right - left, bottom - top);
    var layer = svgEl("g", { "clip-path": clip }, svg);
    var labels = svgEl("g", null, svg);

    function toPath(pts) { return pathFrom(pts.map(function (p) { return [sx(p[0]), sy(p[1])]; })) + "Z"; }

    function regionPts(a, c) {
      var t = (1 - a) * c * c + a * c, pts = [], n = 720;
      for (var i = 0; i < n; i++) {
        var th = 2 * Math.PI * i / n, rr = regionRadius(th, a, t);
        pts.push([rr * Math.cos(th), rr * Math.sin(th)]);
      }
      return pts;
    }

    function text(g, x, y, str, attrs) {
      var e = svgEl("text", Object.assign({ x: x, y: y, "font-size": 16, fill: "#333" }, attrs || {}), g);
      e.textContent = str;
      return e;
    }

    function render() {
      var a = +rA.value, c = +rC.value;
      outA.textContent = a.toFixed(2);
      outC.textContent = c.toFixed(2);
      while (layer.firstChild) layer.removeChild(layer.firstChild);
      while (labels.firstChild) labels.removeChild(labels.firstChild);

      var sol = solveEnet(a, c), b = sol.beta, ols = ENET.ols;
      var kStar = quadForm([b[0] - ols[0], b[1] - ols[1]]);

      // RSS contours (evenly spaced in "radius")
      for (var j = 1; j <= 9; j++) {
        var kk = Math.pow(0.1 * j, 2);
        svgEl("path", { d: toPath(ellipsePoints(kk, 240)), fill: "none", stroke: "var(--ml-purple)",
          "stroke-opacity": 0.35, "stroke-width": 1.2 }, layer);
      }

      // reference regions: ridge circle and lasso diamond with the same c
      if (a > 0 && a < 1) {
        [0, 1].forEach(function (aa) {
          svgEl("path", { d: toPath(regionPts(aa, c)), fill: "none", stroke: "#777",
            "stroke-width": 1.2, "stroke-dasharray": "4 4" }, layer);
        });
      }

      // elastic-net constraint region
      svgEl("path", { d: toPath(regionPts(a, c)), fill: "var(--ml-region)", "fill-opacity": 0.2,
        stroke: "var(--ml-region)", "stroke-width": 2 }, layer);

      // contour that touches the region
      if (sol.active && kStar > 1e-10) {
        svgEl("path", { d: toPath(ellipsePoints(kStar, 360)), fill: "none", stroke: "var(--ml-purple)",
          "stroke-width": 2.6 }, layer);
      }

      // OLS and origin
      svgEl("circle", { cx: sx(ols[0]), cy: sy(ols[1]), r: 5, fill: "#111" }, layer);
      text(labels, sx(ols[0]), sy(ols[1]) + 22, "OLS (" + fmt2(ols[0]) + ", " + fmt2(ols[1]) + ")",
        { "font-size": 15, "text-anchor": "middle" });
      svgEl("circle", { cx: sx(0), cy: sy(0), r: 3.5, fill: "#111" }, layer);

      // solution
      svgEl("circle", { cx: sx(b[0]), cy: sy(b[1]), r: 7, fill: "var(--ml-magenta)", stroke: "#fff",
        "stroke-width": 2 }, layer);

      // read-out (top-left corner, an empty part of the plane)
      var tx = left + 12, ty = top + 26;
      svgEl("rect", { x: left + 4, y: top + 4, width: 292, height: 52, rx: 4, fill: "#fff", "fill-opacity": 0.85 }, labels);
      svgEl("circle", { cx: tx + 6, cy: ty - 6, r: 6, fill: "var(--ml-magenta)" }, labels);
      text(labels, tx + 18, ty, "Estimate: (" + fmt3(b[0]) + ", " + fmt3(b[1]) + ")",
        { "font-size": 17, "font-weight": 600 });
      var note = "";
      if (!sol.active) note = "OLS lies inside the region: no shrinkage";
      else if (b[1] === 0 && b[0] !== 0) note = "β₂ = 0 exactly: age drops out";
      else if (b[0] === 0 && b[1] === 0) note = "Both coefficients are zero";
      else note = "Both coefficients shrunk towards 0";
      text(labels, tx + 18, ty + 22, note, { "font-size": 15, fill: "#555" });

      // legend (bottom-left corner)
      var lx = left + 12, ly = bottom - 14, nLeg = (a > 0 && a < 1) ? 3 : 2;
      svgEl("rect", { x: left + 4, y: bottom - 6 - 22 * nLeg, width: 262, height: 22 * nLeg + 2, rx: 4,
        fill: "#fff", "fill-opacity": 0.85 }, labels);
      if (a > 0 && a < 1) {
        svgEl("line", { x1: lx, x2: lx + 24, y1: ly - 5, y2: ly - 5, stroke: "#777", "stroke-width": 1.4,
          "stroke-dasharray": "4 4" }, labels);
        text(labels, lx + 32, ly, "ridge & LASSO regions, same c", { "font-size": 14, fill: "#555" });
        ly -= 22;
      }
      svgEl("rect", { x: lx, y: ly - 12, width: 24, height: 12, fill: "var(--ml-region)", "fill-opacity": 0.25,
        stroke: "var(--ml-region)", "stroke-width": 1.5 }, labels);
      text(labels, lx + 32, ly, a === 0 ? "ridge region (α = 0)" : a === 1 ? "LASSO region (α = 1)" :
        "elastic-net region (α = " + a.toFixed(2) + ")", { "font-size": 14, fill: "#555" });
      ly -= 22;
      svgEl("line", { x1: lx, x2: lx + 24, y1: ly - 5, y2: ly - 5, stroke: "var(--ml-purple)",
        "stroke-width": 2 }, labels);
      text(labels, lx + 32, ly, "RSS contours", { "font-size": 14, fill: "#555" });
    }

    rA.addEventListener("input", render);
    rC.addEventListener("input", render);
    render();
  }

  /* ------------------------------------------------------------------ */
  /* Initialise every container on the page                               */
  /* ------------------------------------------------------------------ */
  function initAll() {
    injectCSS();
    var i, nodes = document.querySelectorAll(".poly-app:not([data-ml-init])");
    for (i = 0; i < nodes.length; i++) initPoly(nodes[i]);
    nodes = document.querySelectorAll(".enet-app:not([data-ml-init])");
    for (i = 0; i < nodes.length; i++) initEnet(nodes[i]);
  }

  // exposed for testing / re-initialising dynamically added containers
  window.MLApps = { init: initAll, fitPoly: fitPoly, solveEnet: solveEnet, ENET: ENET };

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", initAll);
  else initAll();
})();
