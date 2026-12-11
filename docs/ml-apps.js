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
 *   ```{=html}
 *   <div class="tree-app"></div>      single classification tree (depth slider)
 *   <div class="forest-app"></div>    from one tree to a random forest
 *   <div class="vimp-app"></div>      permutation vs conditional importance
 *   <div class="split-app"></div>     how a split is chosen (animated cut-point search)
 *   ```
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
    ".ml-poly .ml-hidden{visibility:hidden;}",
    /* random-forest apps */
    ".ml-app .ml-legend{display:flex;gap:16px;font-size:15px;color:#555;padding-bottom:8px;}",
    ".ml-app .ml-key i{display:inline-block;width:11px;height:11px;border-radius:50%;margin-right:6px;vertical-align:-1px;}",
    ".ml-tree .ml-body,.ml-forest .ml-body{display:flex;gap:20px;align-items:flex-start;}",
    ".ml-tree .ml-plot,.ml-forest .ml-plot{flex:1 1 57%;min-width:0;position:relative;}",
    ".ml-tree .ml-side,.ml-forest .ml-side{flex:1 1 43%;min-width:0;}",
    ".ml-app .ml-metrics{display:grid;grid-template-columns:auto auto;justify-content:start;column-gap:18px;row-gap:2px;font-size:17px;margin-top:10px;}",
    ".ml-app .ml-metrics .ml-num{text-align:right;font-variant-numeric:tabular-nums;}",
    ".ml-app .ml-strong{font-weight:700;color:var(--ml-accent);}",
    ".ml-app .ml-toobig{font-size:16px;line-height:1.4;color:#555;padding:48px 12px;text-align:center;border:1px dashed #c9ced8;border-radius:6px;}",
    ".ml-app .ml-radios{display:flex;flex-direction:column;gap:3px;font-size:17px;padding-bottom:4px;}",
    ".ml-app .ml-radios .ml-check{padding-bottom:0;}",
    ".ml-app .ml-radios-lab{font-size:15px;color:#666;}",
    ".ml-app input[type=radio]{width:18px;height:18px;margin:0;accent-color:var(--ml-accent);cursor:pointer;flex:none;}",
    ".ml-forest .ml-status{position:absolute;inset:0;display:flex;align-items:center;justify-content:center;font-size:17px;color:#555;background:rgba(255,255,255,0.7);}",
    ".ml-vimp{position:relative;}",
    ".ml-vimp .ml-status{position:absolute;left:0;right:0;top:45%;text-align:center;font-size:17px;color:#555;display:none;}",
    /* split-search app */
    ".ml-app .ml-play{font:inherit;font-size:17px;font-weight:600;padding:7px 16px;margin:0 0 8px 0;border:none;border-radius:6px;",
    "  background:var(--ml-accent);color:#fff;cursor:pointer;white-space:nowrap;min-width:190px;}",
    ".ml-app .ml-play:hover{filter:brightness(1.15);}",
    ".ml-split .ml-radios{flex-direction:row;align-items:center;gap:14px;padding-bottom:10px;}",
    ".ml-split .ml-body{display:flex;gap:18px;align-items:flex-start;}",
    ".ml-split .ml-plot{flex:1 1 60%;min-width:0;}",
    ".ml-split .ml-side{flex:1 1 40%;min-width:0;}",
    ".ml-split .ml-status-line{font-size:16px;color:#444;min-height:44px;margin-bottom:4px;}",
    ".ml-split .ml-calc{display:grid;grid-template-columns:auto 1fr;column-gap:12px;row-gap:3px;font-size:15.5px;margin:6px 0 8px 0;font-variant-numeric:tabular-nums;}",
    ".ml-split .ml-calc>div:nth-child(odd){color:#555;white-space:nowrap;}",
    ".ml-split .ml-legend{flex-wrap:wrap;gap:4px 14px;font-size:14px;}"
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

  /* ================================================================== */
  /* Random-forest apps: shared engine                                   */
  /* ================================================================== */

  /* small seeded RNG so every app behaves the same at every showing */
  function mulberry32(a) {
    return function () {
      a |= 0; a = (a + 0x6D2B79F5) | 0;
      var t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  function randn(rng) {
    var u = 0, v = 0;
    while (u === 0) u = rng();
    while (v === 0) v = rng();
    return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v);
  }
  function sigmoid(z) { return 1 / (1 + Math.exp(-z)); }

  /* Classification tree (CART, Gini impurity) for a 0/1 response.
     opt: maxDepth, minLeaf, mtry (features tried per split), nFeat */
  function growTree(X, y, idx, opt, rng, depth) {
    depth = depth || 0;
    var n = idx.length, s = 0, i, k;
    for (i = 0; i < n; i++) s += y[idx[i]];
    var p = s / n, node = { p: p, n: n };
    if (depth >= opt.maxDepth || s === 0 || s === n || n < 2 * opt.minLeaf) { node.leaf = true; return node; }

    // features to try at this split
    var feats = [];
    for (i = 0; i < opt.nFeat; i++) feats.push(i);
    if (opt.mtry < opt.nFeat) {
      for (i = feats.length - 1; i > 0; i--) { k = Math.floor(rng() * (i + 1)); var tmp = feats[i]; feats[i] = feats[k]; feats[k] = tmp; }
      feats = feats.slice(0, opt.mtry);
    }
    var best = null, parentImp = n * p * (1 - p);
    for (var fi = 0; fi < feats.length; fi++) {
      var f = feats[fi];
      var order = idx.slice().sort(function (a, b) { return X[a][f] - X[b][f]; });
      var ln = 0, ls = 0;
      for (k = 0; k < n - 1; k++) {
        var ii = order[k]; ln++; ls += y[ii];
        var v = X[ii][f], vn = X[order[k + 1]][f];
        if (v === vn || ln < opt.minLeaf || n - ln < opt.minLeaf) continue;
        var rn = n - ln, rs = s - ls, gl = ls / ln, gr = rs / rn;
        var imp = ln * gl * (1 - gl) + rn * gr * (1 - gr);
        if (!best || imp < best.imp - 1e-12) best = { imp: imp, f: f, t: (v + vn) / 2, k: k, order: order };
      }
    }
    if (!best || best.imp >= parentImp - 1e-12) { node.leaf = true; return node; }
    node.f = best.f; node.t = best.t;
    node.left = growTree(X, y, best.order.slice(0, best.k + 1), opt, rng, depth + 1);
    node.right = growTree(X, y, best.order.slice(best.k + 1), opt, rng, depth + 1);
    return node;
  }
  function treeProb(node, x) {
    while (!node.leaf) node = x[node.f] < node.t ? node.left : node.right;
    return node.p;
  }
  function treeLeaves(node) { return node.leaf ? 1 : treeLeaves(node.left) + treeLeaves(node.right); }
  function treeSplits(node, out) {           // split thresholds used per feature
    if (node.leaf) return out;
    (out[node.f] = out[node.f] || []).push(node.t);
    treeSplits(node.left, out); treeSplits(node.right, out);
    return out;
  }

  /* one bootstrap tree of a random forest (fully grown, like randomForest's default) */
  function forestTree(X, y, mtry, rng) {
    var n = X.length, idx = new Array(n), inbag = new Uint8Array(n), i;
    for (i = 0; i < n; i++) { var j = Math.floor(rng() * n); idx[i] = j; inbag[j] = 1; }
    var oob = [];
    for (i = 0; i < n; i++) if (!inbag[i]) oob.push(i);
    var tree = growTree(X, y, idx, { maxDepth: 40, minLeaf: 1, mtry: mtry, nFeat: X[0].length }, rng);
    return { tree: tree, oob: oob };
  }

  /* Toy SDM data: a climatic niche. Suitability peaks at intermediate
     temperature and rainfall (a tilted ellipse: warmer sites tolerate more
     rain), which axis-aligned tree splits can only approximate */
  var TOY = { xr: [6, 12], yr: [500, 1100], xlab: "Temperature (°C)", ylab: "Precipitation (mm)", fx: "Temp", fy: "Precip" };
  function toyData(n, seed) {
    var rng = mulberry32(seed), X = [], y = [];
    for (var i = 0; i < n; i++) {
      var t = TOY.xr[0] + (TOY.xr[1] - TOY.xr[0]) * rng(), r = TOY.yr[0] + (TOY.yr[1] - TOY.yr[0]) * rng();
      var u = (t - 9.3) / 1.9, v = (r - 760) / 230;
      var p = 0.04 + 0.92 * sigmoid(4 * (1 - u * u - v * v + 0.9 * u * v));
      X.push([t, r]); y.push(rng() < p ? 1 : 0);
    }
    return { X: X, y: y };
  }
  var TOY_TRAIN = toyData(300, 11), TOY_TEST = toyData(2000, 99);

  var COL = { abs: "#2b3a55", pres: "#e8892b", fabs: [221, 228, 238], fpres: [250, 214, 170] };
  function probFill(p) {
    var a = COL.fabs, b = COL.fpres;
    return "rgb(" + Math.round(a[0] + (b[0] - a[0]) * p) + "," + Math.round(a[1] + (b[1] - a[1]) * p) + "," + Math.round(a[2] + (b[2] - a[2]) * p) + ")";
  }
  function accuracy(probFn, D) {
    var c = 0;
    for (var i = 0; i < D.X.length; i++) c += ((probFn(D.X[i]) >= 0.5 ? 1 : 0) === D.y[i]) ? 1 : 0;
    return c / D.X.length;
  }

  /* shared scatter of the toy data with axes; returns drawing helpers */
  function toyPlot(container, W, H, label) {
    var M = { l: 62, r: 10, t: 8, b: 50 };
    var svg = svgEl("svg", { viewBox: "0 0 " + W + " " + H, role: "img", "aria-label": label }, container);
    var left = M.l, right = W - M.r, top = M.t, bottom = H - M.b;
    var sx = scale(TOY.xr[0], TOY.xr[1], left, right), sy = scale(TOY.yr[0], TOY.yr[1], bottom, top);
    var under = svgEl("g", null, svg);
    var clip = clipRect(svg, left, top, right - left, bottom - top);
    var region = svgEl("g", { "clip-path": clip }, svg);
    var axes = svgEl("g", null, svg);
    drawAxes(axes, { sx: sx, sy: sy, left: left, right: right, top: top, bottom: bottom,
      xticks: [6, 7, 8, 9, 10, 11, 12], yticks: [600, 800, 1000], xlab: TOY.xlab, ylab: TOY.ylab });
    // drawAxes paints light grid lines; keep them under the regions
    while (axes.firstChild && axes.firstChild.tagName === "line") under.appendChild(axes.firstChild);
    var pts = svgEl("g", null, svg);
    for (var i = 0; i < TOY_TRAIN.X.length; i++) {
      var x = TOY_TRAIN.X[i];
      svgEl("circle", { cx: sx(x[0]), cy: sy(x[1]), r: 3.6, fill: TOY_TRAIN.y[i] ? COL.pres : COL.abs,
        "fill-opacity": 0.9, stroke: "#fff", "stroke-width": 0.7 }, pts);
    }
    return { svg: svg, region: region, sx: sx, sy: sy, left: left, right: right, top: top, bottom: bottom };
  }

  function legendHTML() {
    return '<span class="ml-key"><i style="background:' + COL.pres + '"></i>presence</span>' +
           '<span class="ml-key"><i style="background:' + COL.abs + '"></i>absence</span>';
  }

  /* ================================================================== */
  /* App 3 — a single classification tree (CART)                        */
  /* ================================================================== */
  function initTree(root) {
    root.setAttribute("data-ml-init", "1");
    root.setAttribute("data-prevent-swipe", "");
    root.classList.add("ml-app", "ml-tree");
    var d0 = Math.min(8, Math.max(1, parseInt(root.getAttribute("data-depth") || "1", 10) || 1));

    var controls = htmlEl("div", { "class": "ml-controls" }, null, root);
    var sl = htmlEl("label", { "class": "ml-slider" }, null, controls);
    var lab = htmlEl("span", { "class": "ml-lab" }, "<span>Maximum tree depth</span>", sl);
    var out = htmlEl("output", null, String(d0), lab);
    var range = htmlEl("input", { type: "range", min: 1, max: 8, step: 1, value: d0 }, null, sl);
    htmlEl("span", { "class": "ml-ends" }, "<span>simple</span><span>complex</span>", sl);
    htmlEl("div", { "class": "ml-legend" }, legendHTML(), controls);
    releaseFocus(range);

    var body = htmlEl("div", { "class": "ml-body" }, null, root);
    var plotBox = htmlEl("div", { "class": "ml-plot" }, null, body);
    var side = htmlEl("div", { "class": "ml-side" }, null, body);
    var P = toyPlot(plotBox, 560, 380, "Classification tree partition of the toy data");
    var diagBox = htmlEl("div", { "class": "ml-diagram" }, null, side);
    var stats = htmlEl("div", { "class": "ml-metrics" }, null, side);

    var trees = {};
    function getTree(depth) {
      if (!trees[depth]) {
        var idx = []; for (var i = 0; i < TOY_TRAIN.X.length; i++) idx.push(i);
        trees[depth] = growTree(TOY_TRAIN.X, TOY_TRAIN.y, idx, { maxDepth: depth, minLeaf: 1, mtry: 2, nFeat: 2 }, mulberry32(1));
      }
      return trees[depth];
    }

    function drawRegions(node, x0, x1, y0, y1) {
      if (node.leaf) {
        svgEl("rect", { x: P.sx(x0), y: P.sy(y1), width: P.sx(x1) - P.sx(x0), height: P.sy(y0) - P.sy(y1),
          fill: probFill(node.p), stroke: "#fff", "stroke-width": 1.5 }, P.region);
        return;
      }
      if (node.f === 0) { drawRegions(node.left, x0, node.t, y0, y1); drawRegions(node.right, node.t, x1, y0, y1); }
      else { drawRegions(node.left, x0, x1, y0, node.t); drawRegions(node.right, x0, x1, node.t, y1); }
    }

    function rule(node) {
      return node.f === 0 ? TOY.fx + " < " + node.t.toFixed(1) : TOY.fy + " < " + Math.round(node.t);
    }

    function drawDiagram(tree, depth) {
      diagBox.innerHTML = "";
      var leaves = treeLeaves(tree);
      if (leaves > 8) {
        htmlEl("div", { "class": "ml-toobig" }, "<b>" + leaves + " leaves</b><br>too large to draw &mdash; and probably too large to trust", diagBox);
        return;
      }
      var W = 400, levels = 0;
      (function lv(n, d) { levels = Math.max(levels, d); if (!n.leaf) { lv(n.left, d + 1); lv(n.right, d + 1); } })(tree, 0);
      var H = 34 + levels * 62 + 34;
      var svg = svgEl("svg", { viewBox: "0 0 " + W + " " + H, role: "img", "aria-label": "Tree diagram" }, diagBox);
      var slot = W / leaves, li = 0, nodes = [];
      (function place(n, d) {
        if (n.leaf) { n._x = slot * (li + 0.5); li++; }
        else { place(n.left, d + 1); place(n.right, d + 1); n._x = (n.left._x + n.right._x) / 2; }
        n._y = 20 + d * 62; nodes.push(n);
      })(tree, 0);
      nodes.forEach(function (n) {
        if (n.leaf) return;
        [n.left, n.right].forEach(function (c, j) {
          svgEl("line", { x1: n._x, y1: n._y + 12, x2: c._x, y2: c._y - 12, stroke: "#9aa3b2", "stroke-width": 1.3 }, svg);
          var t = svgEl("text", { x: (n._x + c._x) / 2 + (j ? 7 : -7), y: (n._y + c._y) / 2, "font-size": 11,
            "text-anchor": j ? "start" : "end", fill: "#7a8190" }, svg);
          t.textContent = j ? "no" : "yes";
        });
      });
      nodes.forEach(function (n) {
        var span = treeLeaves(n) * slot;
        var w = n.leaf ? Math.min(slot - 4, 74) : Math.min(112, span - 6), h = n.leaf ? 34 : 24;
        svgEl("rect", { x: n._x - w / 2, y: n._y - (n.leaf ? 12 : 12), width: w, height: h, rx: 5,
          fill: n.leaf ? probFill(n.p) : "#fff", stroke: n.leaf ? "#c9ced8" : "#7a8190", "stroke-width": 1.2 }, svg);
        var t1 = svgEl("text", { x: n._x, y: n._y + 4, "text-anchor": "middle", "font-size": n.leaf ? (slot < 60 ? 11 : 12) : (w < 100 ? 11.5 : 12.5),
          fill: "#222", "font-weight": n.leaf ? 600 : 500 }, svg);
        t1.textContent = n.leaf ? (slot < 60 ? "P=" : "P = ") + n.p.toFixed(2) : rule(n);
        if (n.leaf) {
          var t2 = svgEl("text", { x: n._x, y: n._y + 17, "text-anchor": "middle", "font-size": 10.5, fill: "#555" }, svg);
          t2.textContent = "n = " + n.n;
        }
      });
    }

    function render() {
      var depth = +range.value;
      out.textContent = depth;
      var tree = getTree(depth);
      while (P.region.firstChild) P.region.removeChild(P.region.firstChild);
      drawRegions(tree, TOY.xr[0], TOY.xr[1], TOY.yr[0], TOY.yr[1]);
      drawDiagram(tree, depth);
      var trainAcc = accuracy(function (x) { return treeProb(tree, x); }, TOY_TRAIN);
      var testAcc = accuracy(function (x) { return treeProb(tree, x); }, TOY_TEST);
      stats.innerHTML =
        '<div>Leaves</div><div class="ml-num">' + treeLeaves(tree) + '</div>' +
        '<div>Training accuracy</div><div class="ml-num">' + trainAcc.toFixed(3) + '</div>' +
        '<div>Test accuracy</div><div class="ml-num ml-strong">' + testAcc.toFixed(3) + '</div>';
    }
    range.addEventListener("input", render);
    render();
  }

  /* ================================================================== */
  /* App 4 — from one tree to a random forest                           */
  /* ================================================================== */
  var FOREST_STEPS = [1, 2, 3, 5, 10, 25, 50, 100, 250, 500];
  var FOREST_CACHE = {};
  function buildForest(mtry, done) {
    if (FOREST_CACHE[mtry] && FOREST_CACHE[mtry].ready) return done(FOREST_CACHE[mtry]);
    if (FOREST_CACHE[mtry]) { FOREST_CACHE[mtry].waiting.push(done); return; }
    var F = FOREST_CACHE[mtry] = { ready: false, waiting: [done], trees: [] };
    var rng = mulberry32(mtry === 1 ? 2024 : 7), nT = 500, X = TOY_TRAIN.X, y = TOY_TRAIN.y, n = X.length;
    var GX = 64, GY = 40, grid = [];
    for (var gy = 0; gy < GY; gy++) for (var gx = 0; gx < GX; gx++)
      grid.push([TOY.xr[0] + (TOY.xr[1] - TOY.xr[0]) * (gx + 0.5) / GX, TOY.yr[0] + (TOY.yr[1] - TOY.yr[0]) * (gy + 0.5) / GY]);
    var votes = new Uint8Array(nT * grid.length);            // per-tree grid votes
    var testVotes = new Uint8Array(nT * TOY_TEST.X.length);
    var oobSum = new Float64Array(n), oobCnt = new Uint16Array(n), oobErr = new Float64Array(nT);
    var b = 0;
    (function chunk() {
      var stop = Math.min(nT, b + 25);
      for (; b < stop; b++) {
        var t = forestTree(X, y, mtry, rng), i;
        for (i = 0; i < grid.length; i++) votes[b * grid.length + i] = treeProb(t.tree, grid[i]) >= 0.5 ? 1 : 0;
        for (i = 0; i < TOY_TEST.X.length; i++) testVotes[b * TOY_TEST.X.length + i] = treeProb(t.tree, TOY_TEST.X[i]) >= 0.5 ? 1 : 0;
        for (i = 0; i < t.oob.length; i++) { var j = t.oob[i]; oobSum[j] += treeProb(t.tree, X[j]) >= 0.5 ? 1 : 0; oobCnt[j]++; }
        var err = 0, m = 0;
        for (i = 0; i < n; i++) if (oobCnt[i]) { m++; var pv = oobSum[i] / oobCnt[i]; err += (pv === 0.5 ? 0.5 : ((pv > 0.5 ? 1 : 0) !== y[i] ? 1 : 0)); }
        oobErr[b] = m ? err / m : NaN;
      }
      if (b < nT) return setTimeout(chunk, 0);
      F.ready = true; F.votes = votes; F.testVotes = testVotes; F.grid = grid; F.GX = GX; F.GY = GY; F.oobErr = oobErr; F.nT = nT;
      F.waiting.forEach(function (cb) { cb(F); }); F.waiting = [];
    })();
  }

  function initForest(root) {
    root.setAttribute("data-ml-init", "1");
    root.setAttribute("data-prevent-swipe", "");
    root.classList.add("ml-app", "ml-forest");

    var controls = htmlEl("div", { "class": "ml-controls" }, null, root);
    var sl = htmlEl("label", { "class": "ml-slider" }, null, controls);
    var lab = htmlEl("span", { "class": "ml-lab" }, "<span>Number of trees</span>", sl);
    var out = htmlEl("output", null, "1", lab);
    var range = htmlEl("input", { type: "range", min: 0, max: FOREST_STEPS.length - 1, step: 1, value: 0 }, null, sl);
    htmlEl("span", { "class": "ml-ends" }, "<span>1</span><span>500</span>", sl);
    var radios = htmlEl("div", { "class": "ml-radios", role: "radiogroup", "aria-label": "Predictors tried at each split" }, null, controls);
    htmlEl("span", { "class": "ml-radios-lab" }, "Predictors tried per split", radios);
    var nm = "ml-mtry-" + (++uid), rb = {};
    [[1, "1 (random forest)"], [2, "2 (bagging)"]].forEach(function (o) {
      var l = htmlEl("label", { "class": "ml-check" }, null, radios);
      rb[o[0]] = htmlEl("input", { type: "radio", name: nm, value: o[0] }, null, l);
      htmlEl("span", null, o[1], l);
      releaseFocus(rb[o[0]]);
    });
    rb[1].checked = true;
    releaseFocus(range);

    var body = htmlEl("div", { "class": "ml-body" }, null, root);
    var plotBox = htmlEl("div", { "class": "ml-plot" }, null, body);
    var side = htmlEl("div", { "class": "ml-side" }, null, body);
    var P = toyPlot(plotBox, 560, 380, "Random forest vote surface");
    var status = htmlEl("div", { "class": "ml-status" }, "Growing 500 trees…", plotBox);

    // OOB error chart
    var CW = 380, CH = 250, cm = { l: 56, r: 12, t: 12, b: 44 };
    var csvg = svgEl("svg", { viewBox: "0 0 " + CW + " " + CH, role: "img", "aria-label": "Out-of-bag error by number of trees" }, side);
    var cl = cm.l, cr = CW - cm.r, ct = cm.t, cb = CH - cm.b;
    var lx = function (k) { return cl + (Math.log(k) / Math.log(500)) * (cr - cl); };
    var ly = scale(0, 0.4, cb, ct);
    drawAxes(svgEl("g", null, csvg), { sx: lx, sy: ly, left: cl, right: cr, top: ct, bottom: cb,
      xticks: [1, 5, 25, 100, 500], yticks: [0, 0.1, 0.2, 0.3, 0.4], yfmt: function (v) { return v.toFixed(1); },
      xlab: "Number of trees (log scale)", ylab: "OOB error" });
    var curveG = svgEl("g", null, csvg);
    var stats = htmlEl("div", { "class": "ml-metrics" }, null, side);

    function mtry() { return rb[2].checked ? 2 : 1; }

    function render() {
      var k = FOREST_STEPS[+range.value];
      out.textContent = k;
      buildForest(mtry(), function (F) {
        if (F !== FOREST_CACHE[mtry()] || FOREST_STEPS[+range.value] !== k) return;   // stale callback
        status.style.display = "none";
        while (P.region.firstChild) P.region.removeChild(P.region.firstChild);
        var G = F.grid.length, cw = (P.right - P.left) / F.GX, ch = (P.bottom - P.top) / F.GY;
        for (var i = 0; i < G; i++) {
          var s = 0;
          for (var b = 0; b < k; b++) s += F.votes[b * G + i];
          var gx = i % F.GX, gy = Math.floor(i / F.GX);
          svgEl("rect", { x: P.left + gx * cw, y: P.bottom - (gy + 1) * ch, width: cw + 0.6, height: ch + 0.6, fill: probFill(s / k) }, P.region);
        }
        // OOB curve
        while (curveG.firstChild) curveG.removeChild(curveG.firstChild);
        var pts = [];
        for (var t = 0; t < F.nT; t++) if (!isNaN(F.oobErr[t])) pts.push([lx(t + 1), ly(Math.min(0.4, F.oobErr[t]))]);
        svgEl("path", { d: pathFrom(pts), fill: "none", stroke: "var(--ml-accent)", "stroke-width": 2.2 }, curveG);
        var e = F.oobErr[k - 1];
        if (!isNaN(e)) {
          svgEl("circle", { cx: lx(k), cy: ly(Math.min(0.4, e)), r: 6, fill: COL.pres, stroke: "#fff", "stroke-width": 1.5 }, curveG);
        }
        var nTest = TOY_TEST.X.length, correct = 0;
        for (var j = 0; j < nTest; j++) {
          var sv = 0;
          for (var b2 = 0; b2 < k; b2++) sv += F.testVotes[b2 * nTest + j];
          correct += ((sv / k > 0.5 ? 1 : (sv / k < 0.5 ? 0 : 0.5)) === TOY_TEST.y[j]) ? 1 : 0;
        }
        stats.innerHTML =
          '<div>OOB error</div><div class="ml-num">' + (isNaN(e) ? "–" : e.toFixed(3)) + '</div>' +
          '<div>Test accuracy</div><div class="ml-num ml-strong">' + (correct / nTest).toFixed(3) + '</div>';
      });
    }
    range.addEventListener("input", render);
    rb[1].addEventListener("change", render);
    rb[2].addEventListener("change", render);
    render();
  }

  /* ================================================================== */
  /* App 5 — permutation vs conditional permutation importance          */
  /* ================================================================== */
  var VIMP_VARS = [
    { name: "Max temp. warmest month", note: "drives presence" },
    { name: "Mean temp. warmest quarter", note: "no effect, correlated" },
    { name: "Annual precipitation", note: "weaker effect" },
    { name: "Random noise", note: "no effect" }
  ];
  function vimpData(rho, n, seed) {
    var rng = mulberry32(seed), X = [], y = [], s = Math.sqrt(1 - rho * rho);
    for (var i = 0; i < n; i++) {
      var x1 = randn(rng), x2 = rho * x1 + s * randn(rng), x3 = randn(rng), x4 = randn(rng);
      X.push([x1, x2, x3, x4]);
      y.push(rng() < sigmoid(3.0 * x1 + 0.9 * x3) ? 1 : 0);
    }
    return { X: X, y: y };
  }
  function corr(X, a, b) {
    var n = X.length, ma = 0, mb = 0, i;
    for (i = 0; i < n; i++) { ma += X[i][a]; mb += X[i][b]; }
    ma /= n; mb /= n;
    var sab = 0, saa = 0, sbb = 0;
    for (i = 0; i < n; i++) { var da = X[i][a] - ma, db = X[i][b] - mb; sab += da * db; saa += da * da; sbb += db * db; }
    return sab / Math.sqrt(saa * sbb);
  }
  /* OOB permutation importance (decrease in accuracy), unconditional and
     conditional (permute within the grid formed by the tree's own split
     points on correlated predictors, Strobl et al. 2008) */
  function vimpCompute(rho) {
    // same random draws for every rho (common random numbers): bars change only because rho does
    var D = vimpData(rho, 500, 4242), X = D.X, y = D.y, p = 4, nT = 150;
    var rng = mulberry32(77);
    var Z = [];
    for (var j = 0; j < p; j++) { Z.push([]); for (var k = 0; k < p; k++) if (k !== j && Math.abs(corr(X, j, k)) > 0.2) Z[j].push(k); }
    var imp = new Float64Array(p), cimp = new Float64Array(p);
    function acc(tree, rows) { var c = 0; for (var i = 0; i < rows.length; i++) c += ((treeProb(tree, rows[i].x) >= 0.5 ? 1 : 0) === rows[i].y) ? 1 : 0; return c / rows.length; }
    function shuffle(a) { for (var i = a.length - 1; i > 0; i--) { var r = Math.floor(rng() * (i + 1)); var t = a[i]; a[i] = a[r]; a[r] = t; } return a; }
    for (var b = 0; b < nT; b++) {
      var T = forestTree(X, y, 2, rng), tree = T.tree, oob = T.oob;
      if (oob.length < 5) continue;
      var rows = oob.map(function (i) { return { x: X[i], y: y[i] }; });
      var base = acc(tree, rows), splits = treeSplits(tree, {});
      for (j = 0; j < p; j++) {
        // unconditional: permute column j among OOB rows
        var perm = shuffle(oob.slice());
        var r1 = oob.map(function (i, q) { var x = X[i].slice(); x[j] = X[perm[q]][j]; return { x: x, y: y[i] }; });
        imp[j] += base - acc(tree, r1);
        // conditional: permute column j within cells defined by split points of correlated predictors
        var cells = {};
        oob.forEach(function (i) {
          var key = Z[j].map(function (zk) {
            var cuts = splits[zk] || [], c = 0;
            for (var u = 0; u < cuts.length; u++) if (X[i][zk] >= cuts[u]) c++;
            return c;
          }).join(",");
          (cells[key] = cells[key] || []).push(i);
        });
        var newx = {};
        Object.keys(cells).forEach(function (key) {
          var members = cells[key], sh = shuffle(members.slice());
          members.forEach(function (i, q) { newx[i] = X[sh[q]][j]; });
        });
        var r2 = oob.map(function (i) { var x = X[i].slice(); x[j] = newx[i]; return { x: x, y: y[i] }; });
        cimp[j] += base - acc(tree, r2);
      }
    }
    for (j = 0; j < p; j++) { imp[j] /= nT; cimp[j] /= nT; }
    return { imp: imp, cimp: cimp, r12: corr(X, 0, 1) };
  }

  function initVimp(root) {
    root.setAttribute("data-ml-init", "1");
    root.setAttribute("data-prevent-swipe", "");
    root.classList.add("ml-app", "ml-vimp");
    var r0 = parseFloat(root.getAttribute("data-rho")); if (!(r0 >= 0 && r0 <= 0.95)) r0 = 0;

    var controls = htmlEl("div", { "class": "ml-controls" }, null, root);
    var sl = htmlEl("label", { "class": "ml-slider" }, null, controls);
    var lab = htmlEl("span", { "class": "ml-lab" }, "<span>Correlation between the two temperature variables</span>", sl);
    var out = htmlEl("output", null, r0.toFixed(2), lab);
    var range = htmlEl("input", { type: "range", min: 0, max: 0.95, step: 0.05, value: r0 }, null, sl);
    htmlEl("span", { "class": "ml-ends" }, "<span>independent</span><span>highly correlated</span>", sl);
    releaseFocus(range);

    var W = 600, H = 330, M = { l: 196, r: 18, t: 30, b: 44 };
    var svg = svgEl("svg", { viewBox: "0 0 " + W + " " + H, role: "img", "aria-label": "Variable importance comparison" }, root);
    var left = M.l, right = W - M.r, top = M.t, bottom = H - M.b;
    var g = svgEl("g", null, svg);
    var status = htmlEl("div", { "class": "ml-status" }, "", root);
    var cache = {};

    function render() {
      var rho = Math.round(+range.value * 100) / 100;
      out.textContent = rho.toFixed(2);
      if (!cache[rho]) {
        status.textContent = "Growing the forest…"; status.style.display = "block";
        setTimeout(function () { cache[rho] = vimpCompute(rho); if (Math.round(+range.value * 100) / 100 === rho) draw(cache[rho]); }, 20);
      } else draw(cache[rho]);
    }

    function draw(R) {
      status.style.display = "none";
      while (g.firstChild) g.removeChild(g.firstChild);
      var vmax = 0.25;
      for (var j = 0; j < 4; j++) vmax = Math.max(vmax, R.imp[j], R.cimp[j]);
      vmax = Math.ceil(vmax * 20) / 20;
      var sx = scale(0, vmax, left, right), band = (bottom - top) / 4, bh = band * 0.3;
      for (var t = 0; t <= vmax + 1e-9; t += (vmax > 0.3 ? 0.1 : 0.05)) {
        svgEl("line", { x1: sx(t), x2: sx(t), y1: top, y2: bottom, stroke: "#e6e6e6" }, g);
        var tl = svgEl("text", { x: sx(t), y: bottom + 18, "text-anchor": "middle", "font-size": 13, fill: "#555" }, g);
        tl.textContent = t.toFixed(2);
      }
      var xl = svgEl("text", { x: (left + right) / 2, y: bottom + 38, "text-anchor": "middle", "font-size": 14, fill: "#333" }, g);
      xl.textContent = "Mean decrease in OOB accuracy";
      svgEl("line", { x1: sx(0), x2: sx(0), y1: top, y2: bottom, stroke: "#444", "stroke-width": 1.2 }, g);
      for (j = 0; j < 4; j++) {
        var yc = top + band * (j + 0.5);
        var n1 = svgEl("text", { x: left - 10, y: yc - 3, "text-anchor": "end", "font-size": 13.5, fill: "#222", "font-weight": 600 }, g);
        n1.textContent = VIMP_VARS[j].name;
        var n2 = svgEl("text", { x: left - 10, y: yc + 13, "text-anchor": "end", "font-size": 12, fill: "#777" }, g);
        n2.textContent = VIMP_VARS[j].note;
        [[R.imp[j], "#9aa9bf", -1], [R.cimp[j], COL.pres, 1]].forEach(function (b) {
          var v = Math.max(0, b[0]), y0 = yc + (b[2] < 0 ? -bh - 1 : 1);
          svgEl("rect", { x: sx(0), y: y0, width: Math.max(1, sx(v) - sx(0)), height: bh, fill: b[1], rx: 2 }, g);
          var vl = svgEl("text", { x: sx(v) + 5, y: y0 + bh - 2, "font-size": 11.5, fill: "#555" }, g);
          vl.textContent = (Math.abs(b[0]) < 0.0005 ? 0 : b[0]).toFixed(3);
        });
      }
      // legend
      [["#9aa9bf", "Permutation"], [COL.pres, "Conditional permutation"]].forEach(function (L, i) {
        var lx = left + i * 130;
        svgEl("rect", { x: lx, y: 8, width: 14, height: 12, fill: L[0], rx: 2 }, g);
        var lt = svgEl("text", { x: lx + 20, y: 18, "font-size": 13, fill: "#333" }, g);
        lt.textContent = L[1];
      });
    }
    range.addEventListener("change", render);
    range.addEventListener("input", function () { out.textContent = (+range.value).toFixed(2); });
    render();
  }

  /* ================================================================== */
  /* App 6 — how a split is chosen: try every cut-point, keep the best  */
  /* ================================================================== */
  /* every candidate split {f < t} of feature f, with child sizes,
     presence proportions, Gini impurities and the impurity decrease */
  function splitSearch(X, y, f) {
    var n = X.length, order = [], i, S = 0;
    for (i = 0; i < n; i++) { order.push(i); S += y[i]; }
    order.sort(function (a, b) { return X[a][f] - X[b][f]; });
    var p0 = S / n, G0 = 2 * p0 * (1 - p0), cands = [], ln = 0, ls = 0;
    for (var k = 0; k < n - 1; k++) {
      ln++; ls += y[order[k]];
      var v = X[order[k]][f], vn = X[order[k + 1]][f];
      if (v === vn) continue;
      var rn = n - ln, rs = S - ls, pl = ls / ln, pr = rs / rn;
      var gl = 2 * pl * (1 - pl), gr = 2 * pr * (1 - pr), gw = (ln * gl + rn * gr) / n;
      cands.push({ t: (v + vn) / 2, nl: ln, nr: rn, pl: pl, pr: pr, gl: gl, gr: gr, gw: gw, d: G0 - gw });
    }
    var best = 0;
    for (k = 1; k < cands.length; k++) if (cands[k].d > cands[best].d) best = k;
    return { cands: cands, best: best, n: n, p0: p0, G0: G0 };
  }

  function initSplit(root) {
    root.setAttribute("data-ml-init", "1");
    root.setAttribute("data-prevent-swipe", "");
    root.classList.add("ml-app", "ml-split");
    var X = TOY_TRAIN.X, yv = TOY_TRAIN.y;
    var SR = [splitSearch(X, yv, 0), splitSearch(X, yv, 1)];
    var NAME = [TOY.fx, TOY.fy];
    var bestF = SR[0].cands[SR[0].best].d >= SR[1].cands[SR[1].best].d ? 0 : 1;
    var dMax = Math.max(SR[0].cands[SR[0].best].d, SR[1].cands[SR[1].best].d) * 1.18;
    function cut(f, t) { return f === 0 ? t.toFixed(1) : String(Math.round(t)); }
    var RED = "#d62728", NAVY = "#003865";

    /* ---- controls ---- */
    var controls = htmlEl("div", { "class": "ml-controls" }, null, root);
    var play = htmlEl("button", { type: "button", "class": "ml-play" }, "", controls);
    var radios = htmlEl("div", { "class": "ml-radios" }, null, controls);
    htmlEl("span", { "class": "ml-radios-lab" }, "Split on", radios);
    var group = "ml-split-f-" + (++uid);
    var rb = [0, 1].map(function (f) {
      var l = htmlEl("label", { "class": "ml-check" }, null, radios);
      var r = htmlEl("input", { type: "radio", name: group, value: f }, null, l);
      htmlEl("span", null, f === 0 ? "Temperature" : "Precipitation", l);
      releaseFocus(r);
      return r;
    });
    var sl = htmlEl("label", { "class": "ml-slider" }, null, controls);
    var lab = htmlEl("span", { "class": "ml-lab" }, "<span>Cut-point</span>", sl);
    var out = htmlEl("output", null, "", lab);
    var range = htmlEl("input", { type: "range", min: 0, max: 1, step: 1, value: 0 }, null, sl);
    htmlEl("span", { "class": "ml-ends" }, "<span>low</span><span>high</span>", sl);
    releaseFocus(range);

    /* ---- scatter with marginal impurity-decrease curves ---- */
    var body = htmlEl("div", { "class": "ml-body" }, null, root);
    var plotBox = htmlEl("div", { "class": "ml-plot" }, null, body);
    var side = htmlEl("div", { "class": "ml-side" }, null, body);
    var W = 620, H = 470, L = 62, R = 470, T = 8, B = 318;     // scatter area
    var BT = 374, BB = 450, RL = 488, RR = 604;                // margin panels
    var svg = svgEl("svg", { viewBox: "0 0 " + W + " " + H, role: "img",
      "aria-label": "Searching all cut-points of temperature and precipitation" }, plotBox);
    var sx = scale(TOY.xr[0], TOY.xr[1], L, R), sy = scale(TOY.yr[0], TOY.yr[1], B, T);
    var sdB = scale(0, dMax, BB, BT), sdR = scale(0, dMax, RL, RR);
    var under = svgEl("g", null, svg);
    var region = svgEl("g", { "clip-path": clipRect(svg, L, T, R - L, B - T) }, svg);
    var axes = svgEl("g", null, svg);
    drawAxes(axes, { sx: sx, sy: sy, left: L, right: R, top: T, bottom: B,
      xticks: [6, 7, 8, 9, 10, 11, 12], yticks: [600, 800, 1000], xlab: TOY.xlab, ylab: TOY.ylab });
    while (axes.firstChild && axes.firstChild.tagName === "line") under.appendChild(axes.firstChild);
    var rYes = svgEl("rect", { "fill-opacity": 0.75 }, region), rNo = svgEl("rect", { "fill-opacity": 0.75 }, region);
    var pts = svgEl("g", null, svg);
    for (var i = 0; i < X.length; i++)
      svgEl("circle", { cx: sx(X[i][0]), cy: sy(X[i][1]), r: 3.6, fill: yv[i] ? COL.pres : COL.abs,
        "fill-opacity": 0.9, stroke: "#fff", "stroke-width": 0.7 }, pts);
    // margin panels
    svgEl("rect", { x: L, y: BT, width: R - L, height: BB - BT, fill: "#fafafa", stroke: "#ccc" }, svg);
    svgEl("rect", { x: RL, y: T, width: RR - RL, height: B - T, fill: "#fafafa", stroke: "#ccc" }, svg);
    var tb = svgEl("text", { x: 0, y: 0, "text-anchor": "middle", "font-size": 13, fill: "#555",
      transform: "translate(" + (L - 14) + "," + (BT + BB) / 2 + ") rotate(-90)" }, svg);
    tb.textContent = "Δ impurity";
    var tr = svgEl("text", { x: (RL + RR) / 2, y: B + 20, "text-anchor": "middle", "font-size": 13, fill: "#555" }, svg);
    tr.textContent = "Δ impurity";
    var curveB = svgEl("path", { fill: "none", stroke: NAVY, "stroke-width": 2 }, svg);
    var curveR = svgEl("path", { fill: "none", stroke: NAVY, "stroke-width": 2 }, svg);
    var line = svgEl("line", { "stroke-width": 3 }, svg);
    var ext = svgEl("line", { "stroke-width": 1.5, "stroke-dasharray": "4 3" }, svg);
    var cur = svgEl("circle", { r: 5, fill: NAVY, stroke: "#fff", "stroke-width": 1.5 }, svg);
    var bestB = svgEl("circle", { r: 5.5, fill: RED, stroke: "#fff", "stroke-width": 1.5 }, svg);
    var bestR = svgEl("circle", { r: 5.5, fill: RED, stroke: "#fff", "stroke-width": 1.5 }, svg);
    var bestLab = svgEl("text", { "font-size": 13, fill: RED, "font-weight": 700 }, svg);
    var yesLab = svgEl("text", { "font-size": 15, "font-weight": 700, "font-style": "italic", stroke: "#fff",
      "stroke-width": 4, "paint-order": "stroke" }, svg);
    var noLab = svgEl("text", { "font-size": 15, "font-weight": 700, "font-style": "italic", stroke: "#fff",
      "stroke-width": 4, "paint-order": "stroke" }, svg);
    yesLab.textContent = "yes"; noLab.textContent = "no";

    /* ---- side panel: the candidate as a one-split tree ---- */
    var status = htmlEl("div", { "class": "ml-status-line" }, "", side);
    var tsvg = svgEl("svg", { viewBox: "0 0 400 196", role: "img", "aria-label": "Candidate split" }, side);
    function box(x, y, w) {
      var g = svgEl("g", null, tsvg);
      var r = svgEl("rect", { x: x - w / 2, y: y, width: w, height: 48, rx: 6, stroke: "#9aa3b2", "stroke-width": 1.2 }, g);
      var a = svgEl("text", { x: x, y: y + 20, "text-anchor": "middle", "font-size": 15, fill: "#222" }, g);
      var b = svgEl("text", { x: x, y: y + 39, "text-anchor": "middle", "font-size": 15, fill: "#222" }, g);
      return { r: r, a: a, b: b };
    }
    svgEl("line", { x1: 200, y1: 104, x2: 100, y2: 142, stroke: "#9aa3b2", "stroke-width": 1.4 }, tsvg);
    svgEl("line", { x1: 200, y1: 104, x2: 300, y2: 142, stroke: "#9aa3b2", "stroke-width": 1.4 }, tsvg);
    [["yes", 138, "end"], ["no", 262, "start"]].forEach(function (s) {
      var t = svgEl("text", { x: s[1], y: 120, "text-anchor": s[2], "font-size": 14, "font-style": "italic", fill: "#7a8190" }, tsvg);
      t.textContent = s[0];
    });
    var parent = box(200, 4, 230), q = svgEl("text", { x: 200, y: 76, "text-anchor": "middle", "font-size": 17, "font-weight": 700, fill: NAVY }, tsvg);
    var kidY = box(100, 144, 186), kidN = box(300, 144, 186);
    parent.r.setAttribute("fill", "#fff");
    parent.a.textContent = "All sites: n = " + SR[0].n;
    parent.b.textContent = "p = " + SR[0].p0.toFixed(2) + "  \u00b7  G = " + SR[0].G0.toFixed(3);
    var calc = htmlEl("div", { "class": "ml-calc" }, "", side);
    htmlEl("div", { "class": "ml-legend" }, legendHTML() +
      '<span>p = proportion of presences, G = 2p(1 &minus; p)</span>', side);

    /* ---- state, drawing ---- */
    var S = { f: 0, k: Math.floor(SR[0].cands.length / 2), traced: [0, 0], final: false, manual: false };
    var playing = false, raf = null, last = 0, acc = 0, phase = "sweep";
    var MS_PER = 5200 / SR[0].cands.length;                     // about 5 s per predictor

    function curvePath(f, upto) {
      var c = SR[f].cands, pts = [];
      for (var j = 0; j < upto; j++) pts.push(f === 0 ? [sx(c[j].t), sdB(c[j].d)] : [sdR(c[j].d), sy(c[j].t)]);
      return pts.length > 1 ? pathFrom(pts) : "";
    }
    function bestUpTo(f, upto) {
      var c = SR[f].cands, b = 0;
      for (var j = 1; j < upto; j++) if (c[j].d > c[b].d) b = j;
      return b;
    }
    function setButton() {
      play.innerHTML = playing ? "&#10073;&#10073; Pause" :
        (S.final || S.manual || (S.traced[0] === 0)) ? "&#9654; Search all splits" : "&#9654; Resume";
    }

    function render() {
      var f = S.f, c = SR[f].cands[S.k], col = S.final ? RED : NAVY;
      rb[f].checked = true;
      range.max = SR[f].cands.length - 1; range.value = S.k;
      out.textContent = NAME[f] + " < " + cut(f, c.t);
      if (f === 0) {
        rYes.setAttribute("x", L); rYes.setAttribute("width", sx(c.t) - L); rYes.setAttribute("y", T); rYes.setAttribute("height", B - T);
        rNo.setAttribute("x", sx(c.t)); rNo.setAttribute("width", R - sx(c.t)); rNo.setAttribute("y", T); rNo.setAttribute("height", B - T);
        line.setAttribute("x1", sx(c.t)); line.setAttribute("x2", sx(c.t)); line.setAttribute("y1", T); line.setAttribute("y2", B);
        ext.setAttribute("x1", sx(c.t)); ext.setAttribute("x2", sx(c.t)); ext.setAttribute("y1", B); ext.setAttribute("y2", BB);
      } else {
        rYes.setAttribute("x", L); rYes.setAttribute("width", R - L); rYes.setAttribute("y", sy(c.t)); rYes.setAttribute("height", B - sy(c.t));
        rNo.setAttribute("x", L); rNo.setAttribute("width", R - L); rNo.setAttribute("y", T); rNo.setAttribute("height", sy(c.t) - T);
        line.setAttribute("x1", L); line.setAttribute("x2", R); line.setAttribute("y1", sy(c.t)); line.setAttribute("y2", sy(c.t));
        ext.setAttribute("x1", R); ext.setAttribute("x2", RR); ext.setAttribute("y1", sy(c.t)); ext.setAttribute("y2", sy(c.t));
      }
      rYes.setAttribute("fill", probFill(c.pl)); rNo.setAttribute("fill", probFill(c.pr));
      line.setAttribute("stroke", col); ext.setAttribute("stroke", col);
      [yesLab, noLab].forEach(function (e) { e.setAttribute("fill", col); });
      if (f === 0) {
        yesLab.setAttribute("x", sx(c.t) - 7); yesLab.setAttribute("y", T + 18); yesLab.setAttribute("text-anchor", "end");
        noLab.setAttribute("x", sx(c.t) + 7); noLab.setAttribute("y", T + 18); noLab.setAttribute("text-anchor", "start");
      } else {
        yesLab.setAttribute("x", R - 8); yesLab.setAttribute("y", sy(c.t) + 18); yesLab.setAttribute("text-anchor", "end");
        noLab.setAttribute("x", R - 8); noLab.setAttribute("y", sy(c.t) - 8); noLab.setAttribute("text-anchor", "end");
      }
      curveB.setAttribute("d", curvePath(0, S.traced[0]));
      curveR.setAttribute("d", curvePath(1, S.traced[1]));
      cur.setAttribute("cx", f === 0 ? sx(c.t) : sdR(c.d)); cur.setAttribute("cy", f === 0 ? sdB(c.d) : sy(c.t));
      cur.style.display = S.final ? "none" : "";
      [[bestB, 0], [bestR, 1]].forEach(function (m) {
        var g = m[1], up = S.traced[g];
        m[0].style.display = up > 0 ? "" : "none";
        if (!up) return;
        var bc = SR[g].cands[bestUpTo(g, up)];
        m[0].setAttribute("cx", g === 0 ? sx(bc.t) : sdR(bc.d));
        m[0].setAttribute("cy", g === 0 ? sdB(bc.d) : sy(bc.t));
      });
      bestLab.style.display = S.final ? "" : "none";
      if (S.final) {
        bestLab.textContent = "Δ = " + c.d.toFixed(3);
        bestLab.setAttribute("x", f === 0 ? sx(c.t) + 9 : sdR(c.d) - 4);
        bestLab.setAttribute("y", f === 0 ? sdB(c.d) - 6 : sy(c.t) - 10);
        bestLab.setAttribute("text-anchor", f === 0 ? "start" : "end");
      }
      // one-split tree and the arithmetic
      q.textContent = NAME[f] + " < " + cut(f, c.t) + "?";
      q.setAttribute("fill", col);
      kidY.r.setAttribute("fill", probFill(c.pl)); kidN.r.setAttribute("fill", probFill(c.pr));
      kidY.a.textContent = "n = " + c.nl + "  \u00b7  p = " + c.pl.toFixed(2);
      kidN.a.textContent = "n = " + c.nr + "  \u00b7  p = " + c.pr.toFixed(2);
      kidY.b.textContent = "G = " + c.gl.toFixed(3); kidN.b.textContent = "G = " + c.gr.toFixed(3);
      var n = SR[f].n, tracedAny = S.traced[0] + S.traced[1] > 0, html =
        '<div>Weighted G</div><div>(' + c.nl + " &times; " + c.gl.toFixed(3) + " + " + c.nr + " &times; " + c.gr.toFixed(3) +
        ") / " + n + " = " + c.gw.toFixed(3) + "</div>" +
        '<div>Decrease &Delta;</div><div>' + SR[f].G0.toFixed(3) + " &minus; " + c.gw.toFixed(3) + ' = <b class="ml-strong">' + c.d.toFixed(3) + "</b></div>";
      if (tracedAny) {
        var bf = (S.traced[1] > 0 && SR[1].cands[bestUpTo(1, S.traced[1])].d > SR[0].cands[bestUpTo(0, S.traced[0])].d) || S.traced[0] === 0 ? 1 : 0;
        var bc = SR[bf].cands[bestUpTo(bf, S.traced[bf])];
        html += '<div>' + (S.final ? "Best split" : "Best so far") + '</div><div style="color:' + RED + ';font-weight:700">' +
          NAME[bf] + " &lt; " + cut(bf, bc.t) + " (&Delta; = " + bc.d.toFixed(3) + ")</div>";
      }
      calc.innerHTML = html;
      status.innerHTML = S.final ? "<b>Best split found.</b> Split here, then repeat the search within each side."
        : playing ? "Trying every cut-point of <b>" + (f === 0 ? "temperature" : "precipitation") + "</b>&hellip;"
        : S.manual ? "Drag the slider to try any cut-point."
        : S.traced[0] ? "Paused." : "Press &#9654; to try every cut-point of both predictors.";
      setButton();
    }

    function finish() {
      playing = false; raf = null;
      S.f = bestF; S.k = SR[bestF].best; S.final = true;
      render();
    }
    function frame(ts) {
      var dt = last ? Math.min(ts - last, 100) : 16; last = ts; acc += dt;
      if (phase === "sweep") {
        var K = SR[S.f].cands.length;
        while (acc >= MS_PER && S.k < K - 1) { acc -= MS_PER; S.k++; }
        S.traced[S.f] = S.k + 1;
        if (S.k >= K - 1) { phase = "hold"; acc = 0; }
      } else if (acc >= 800) {                                    // short pause between predictors
        acc = 0;
        if (S.f === 0) { S.f = 1; S.k = 0; S.traced[1] = 1; phase = "sweep"; }
        else { finish(); return; }
      }
      render();
      raf = requestAnimationFrame(frame);
    }
    function start() {
      S = { f: 0, k: 0, traced: [1, 0], final: false, manual: false };
      phase = "sweep"; resume();
    }
    function resume() { playing = true; last = 0; acc = 0; render(); raf = requestAnimationFrame(frame); }
    function pause() { playing = false; if (raf) cancelAnimationFrame(raf); raf = null; render(); }
    play.addEventListener("click", function () {
      if (playing) pause();
      else if (S.final || S.manual || S.traced[0] === 0) start();
      else resume();
      play.blur();
    });
    function manual(f, k) {
      if (playing) pause();
      S.manual = true; S.final = false; S.f = f; S.k = k;
      S.traced = [SR[0].cands.length, SR[1].cands.length];      // show both full curves
      render();
    }
    rb.forEach(function (r) {
      r.addEventListener("change", function () {
        var f = +r.value, frac = S.k / (SR[S.f].cands.length - 1);
        manual(f, Math.round(frac * (SR[f].cands.length - 1)));
      });
    });
    range.addEventListener("input", function () { manual(S.f, +range.value); });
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
    nodes = document.querySelectorAll(".tree-app:not([data-ml-init])");
    for (i = 0; i < nodes.length; i++) initTree(nodes[i]);
    nodes = document.querySelectorAll(".forest-app:not([data-ml-init])");
    for (i = 0; i < nodes.length; i++) initForest(nodes[i]);
    nodes = document.querySelectorAll(".vimp-app:not([data-ml-init])");
    for (i = 0; i < nodes.length; i++) initVimp(nodes[i]);
    nodes = document.querySelectorAll(".split-app:not([data-ml-init])");
    for (i = 0; i < nodes.length; i++) initSplit(nodes[i]);
  }

  // exposed for testing / re-initialising dynamically added containers
  window.MLApps = { init: initAll, fitPoly: fitPoly, solveEnet: solveEnet, ENET: ENET,
    growTree: growTree, treeProb: treeProb, treeLeaves: treeLeaves, accuracy: accuracy,
    toy: { train: TOY_TRAIN, test: TOY_TEST }, buildForest: buildForest, vimpCompute: vimpCompute,
    splitSearch: splitSearch };

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", initAll);
  else initAll();
})();
