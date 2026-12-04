/* Cost options tab: volumes come from data/projection.json (synced from the Excel workbook);
   every total on the tab is computed here so a new sync changes the whole page. */
(function () {
  "use strict";
  var root = document.getElementById("panel-options");
  if (!root) return;
  var FX = 95.24, TARGET = [5, 7], H3_GPUS_PER_UNIT = 2, OVERHEAD = 1.15, ASK_SHARE = 0.3, D3_PID = 0.03;
  var OPTS = [
    { id: "gpt", name: "GPT Image 2.6 · high", sub: "OpenAI API · live today", usd: 0.0736, chip: ["Live today", "plan"] },
    { id: "gptlow", name: "GPT Image 2.6 · low, 2 refs", sub: "OpenAI API · trimmed", usd: 0.037, chip: ["Faces not checked", "warn"] },
    { id: "nb", name: "Nano Banana 2.1 · 1K", sub: "Google API · live", usd: 0.035, chip: ["Not tested", "warn"] },
    { id: "h3api", name: "MiniMax H3-Image · API", sub: "MiniMax API", usd: 0.0294, chip: ["Not tested", "warn"] },
    { id: "nbb", name: "Nano Banana 2.1 · batch", sub: "Google API · overnight only", usd: 0.0175, chip: ["Not live", "warn"] },
    { id: "h3self", name: "MiniMax H3-Image · our GPUs", sub: "Self-hosted, 2 × H100 units", usd: null, chip: ["Build", "pick"] },
    { id: "d3", name: "3D · GLB on a fitted head", sub: "On the phone, no GPU", usd: null, chip: ["Build", "pick"] }
  ];
  var FRAMES = [
    { pid: "242667", name: "Vincent Chase VC E17049", width: 134, size: "54-16-140", url: "models/sku_242667.glb" },
    { pid: "237733", name: "Lenskart Air LA E18744", width: 142, size: "54-17-145", url: "models/sku_237733.glb" },
    { pid: "242949", name: "Vincent Chase VC S19330", width: 132, size: "55-15-145", url: "models/sku_242949.glb" },
    { pid: "243141", name: "Lenskart LK S18940", width: 144, size: "56-18-150", url: "models/sku_243141.glb" }
  ];
  var D = null, st = { use: 1, month: null, sec: 3, gpu: 220, peak: 2.5 };

  function q(s) { return root.querySelector(s); }
  function setV(k, t) { root.querySelectorAll('[data-v="' + k + '"]').forEach(function (n) { n.textContent = t; }); }
  function el(tag, cls, html) { var n = document.createElement(tag); if (cls) n.className = cls; if (html != null) n.innerHTML = html; return n; }
  function trim(t) { return t.replace(/\.0+$/, ""); }
  function rs(n) {
    if (n >= 1e7) return "₹" + trim((n / 1e7).toFixed(n >= 1e9 ? 0 : 2)) + " cr";
    if (n >= 1e5) return "₹" + trim((n / 1e5).toFixed(1)) + " lakh";
    if (n >= 100) return "₹" + Math.round(n).toLocaleString("en-IN");
    return "₹" + trim(n.toFixed(n < 1 ? 2 : 1));
  }
  function num(n) { return Math.round(n).toLocaleString("en-IN"); }
  function short(n) { return n >= 1e7 ? (n / 1e7).toFixed(2) + " crore" : n >= 1e5 ? (n / 1e5).toFixed(2) + " lakh" : num(n); }

  // use = PIDs per user. A sheet for that count wins; otherwise scale the 1-PID sheet (same users, 3 images and the sheet's per-PID cost for each PID).
  function sheet(use) {
    var real = D.sheets.filter(function (s) { return s.pids_per_user === use; })[0];
    if (real) return real;
    var b = D.sheets.filter(function (s) { return s.pids_per_user === 1; })[0] || D.sheets[0], k = use / (b.pids_per_user || 1);
    return { sheet: b.sheet, title: b.title, derived: use, growth: b.growth, pids_per_user: use,
      cost_per_user_inr: b.cost_per_user_inr * k, cost_per_user_usd: b.cost_per_user_usd && b.cost_per_user_usd * k,
      rows: b.rows.map(function (r) { return Object.assign({}, r, { images_per_user: r.images_per_user * k }); }) };
  }
  function months() { var seen = []; D.sheets[0].rows.forEach(function (r) { if (seen.indexOf(r.month) < 0) seen.push(r.month); }); return seen; }
  function overall(use, month) {
    var s = sheet(use), rows = s.rows.filter(function (r) { return r.month === month; });
    var o = rows.filter(function (r) { return /overall/i.test(r.platform); })[0] || rows.reduce(function (a, r) { return { month: month, days: r.days, platform: "Overall", baseline: a.baseline + r.baseline, images_per_user: r.images_per_user }; }, { baseline: 0 });
    var users = Math.round(o.baseline * s.growth);
    return { s: s, rows: rows, days: o.days, users: users, base: o.baseline, ipu: o.images_per_user, pids: o.images_per_user / 3 };
  }
  function selfHost(v, a) {
    var imgsDay = v.users * v.ipu, peakHr = imgsDay / 24 * a.peak, perUnit = 3600 / a.sec;
    var units = Math.ceil(peakHr / perUnit), gpus = units * H3_GPUS_PER_UNIT;
    var bill = gpus * 24 * v.days * a.gpu * OVERHEAD;
    return { peakHr: peakHr, gpus: gpus, bill: bill, pid: bill / (v.users * v.days * v.pids) };
  }
  function pidCost(o, self) { return o.id === "h3self" ? self.pid : o.id === "d3" ? D3_PID : o.usd * 3 * FX; }

  function paintBrief() {
    var last = months()[months().length - 1], v = overall(1, last);
    var s = selfHost(v, { sec: 3, gpu: 220, peak: 2.5 });
    var today = OPTS[0].usd * 3 * FX;
    setV("todayPid", rs(today));
    setV("todayMonth", rs(today * v.users * v.days));
    setV("selfPid", rs(s.pid));
    setV("selfGpus", String(s.gpus));
    setV("selfMonth", rs(s.bill));
    setV("synced", new Date(D.synced).toLocaleString("en-IN", { day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" }));
  }

  function paint() {
    var v = overall(st.use, st.month), s = v.s;
    var self = selfHost(v, st);
    // volume
    setV("sheetUser", rs(s.cost_per_user_inr));
    setV("usersDay", short(v.users));
    setV("usersDayD", num(v.base) + " today × " + s.growth);
    setV("imgsDay", short(v.users * v.ipu));
    setV("imgsMonth", short(v.users * v.ipu * v.days) + " in " + st.month.split(" ")[0]);
    setV("costMonth", rs(v.users * s.cost_per_user_inr * v.days));
    setV("costDay", rs(v.users * s.cost_per_user_inr) + " a day at " + rs(s.cost_per_user_inr) + " per user");
    var tb = q("#volTable tbody"); tb.textContent = "";
    v.rows.forEach(function (r) {
      var t = Math.round(r.baseline * s.growth), ov = /overall/i.test(r.platform);
      var tr = el("tr", ov ? "best" : "");
      tr.innerHTML = '<th scope="row">' + r.platform + '</th><td class="n" data-label="Users today">' + num(r.baseline) +
        '</td><td class="n" data-label="Target users">' + num(t) + '</td><td class="n" data-label="Images a day">' + num(t * r.images_per_user) +
        '</td><td class="n" data-label="Cost a day">' + rs(t * s.cost_per_user_inr) + '</td><td class="n" data-label="Cost a month">' + rs(t * s.cost_per_user_inr * r.days) + "</td>";
      tb.appendChild(tr);
    });
    setV("volNote", (s.derived
      ? "Worked out from the sheet \"" + s.sheet + "\" at " + s.derived + " PIDs (" + v.ipu + " images) per user: same users, " + rs(s.cost_per_user_inr) + " per user. "
      : "From the sheet \"" + s.sheet + "\": " + s.title.replace(/^AR Try On 2\.0 \| /, "") + ". ") + st.month + " (" + v.days + " days). Overall is the sheet's own Overall row.");
    // options
    var max = 0; OPTS.forEach(function (o) { max = Math.max(max, pidCost(o, self)); }); max *= 1.08;
    var bars = q("#optBars"); bars.textContent = "";
    var tbo = q("#optTable tbody"); tbo.textContent = "";
    OPTS.forEach(function (o) {
      var pid = pidCost(o, self), ok = pid <= TARGET[1];
      var b = el("div", "bar" + (ok ? " ok" : ""));
      b.innerHTML = '<span class="nm">' + o.name + '</span><span class="t"><span class="band" style="left:' + (TARGET[0] / max * 100) + "%;width:" + ((TARGET[1] - TARGET[0]) / max * 100) + '%"></span><i style="width:' + Math.max(0.6, pid / max * 100) + '%"></i></span><b>' + rs(pid) + "</b>";
      bars.appendChild(b);
      var tr = el("tr", ok ? "best" : "");
      tr.innerHTML = '<th scope="row">' + o.name + '<br><span class="muted mono">' + o.sub + "</span></th>" +
        '<td class="n" data-label="Per image">' + (o.id === "d3" ? "–" : rs(pid / 3)) + "</td>" +
        '<td class="n" data-label="Per PID"><b>' + rs(pid) + "</b></td>" +
        '<td class="n" data-label="Per user">' + rs(pid * v.pids) + "</td>" +
        '<td class="n" data-label="Per month">' + rs(pid * v.pids * v.users * v.days) + "</td>" +
        '<td data-label="Status"><span class="chip ' + o.chip[1] + '">' + o.chip[0] + "</span>" + (ok ? ' <span class="chip pick">Meets ₹5–7</span>' : "") + "</td>";
      tbo.appendChild(tr);
    });
    bars.appendChild(el("p", "legend", '<span class="sw"></span>₹5–7 target per PID'));
    // self-host sizing
    setV("sizeFor", (v.pids === 1 ? "1 PID" : v.pids + " PIDs") + " per user, " + st.month);
    setV("sPeak", num(self.peakHr) + " images an hour at the busiest hour");
    setV("sGpus", self.gpus + " × H100 80 GB (" + self.gpus / H3_GPUS_PER_UNIT + " units of 2)");
    setV("sBill", rs(self.bill) + " a month, against " + rs(OPTS[0].usd * 3 * FX * v.pids * v.users * v.days) + " on GPT Image 2.6 today");
    setV("sPid", rs(self.pid) + " per PID · " + rs(self.pid / 3) + " per image");
    setV("d3Month", rs(D3_PID * v.pids * v.users * v.days) + " for every user at this volume");
    // recommendation
    var mixPid = D3_PID + ASK_SHARE * self.pid;
    setV("kToday", rs(OPTS[0].usd * 3 * FX * v.pids * v.users * v.days));
    setV("kMix", rs(mixPid * v.pids * v.users * v.days));
    setV("kMixD", "3D for everyone, an H3 photo for " + Math.round(ASK_SHARE * 100) + "% of users");
    setV("kMixPid", rs(mixPid));
  }

  function seg(name, opts) {
    var box = q('[data-seg="' + name + '"]');
    if (opts) { box.textContent = ""; opts.forEach(function (o) { var b = el("button", null, o[1]); b.type = "button"; b.setAttribute("role", "radio"); b.dataset.val = o[0]; box.appendChild(b); }); }
    function mark() { box.querySelectorAll("button").forEach(function (b) { b.setAttribute("aria-checked", String(String(st[name]) === b.dataset.val)); }); }
    box.addEventListener("click", function (e) {
      var b = e.target.closest("button"); if (!b) return;
      st[name] = name === "use" ? +b.dataset.val : b.dataset.val; mark(); paint();
    });
    mark();
  }

  root.querySelectorAll("[data-in]").forEach(function (inp) {
    inp.addEventListener("input", function () {
      st[inp.dataset.in] = +inp.value;
      root.querySelector('[data-o="' + inp.dataset.in + '"]').textContent = inp.value;
      paint();
    });
  });

  fetch("data/projection.json", { cache: "no-cache" }).then(function (r) { return r.json(); }).then(function (d) {
    D = d;
    var ms = months(); st.month = ms[ms.length - 1];
    seg("use"); seg("month", ms.map(function (m) { return [m, m.replace(/ \d{4}$/, "").slice(0, 3)]; }));
    paintBrief(); paint();
  }).catch(function (e) { setV("volNote", "Could not load data/projection.json: " + e.message); });

  // 3D viewer: three.js loads only when this tab is first opened
  var mounted = false;
  function maybeMount() {
    if (mounted || root.hidden) return;
    mounted = true;
    import("./tryon3d.js").then(function (m) {
      var host = document.getElementById("tryon3d"), ld = host.querySelector(".v3d-load"); if (ld) ld.remove();
      m.mountTryOn(host, FRAMES);
    }).catch(function (e) { var ld = root.querySelector(".v3d-load"); if (ld) ld.textContent = "3D viewer failed to load: " + e.message; });
  }
  document.addEventListener("tabshown", maybeMount);
  maybeMount();
})();
