/* Cost options tab: interactive API cost calculator + last-3-months team volumes (from data/projection.json)
   + collapsible background math & non-API routes. */
(function () {
  "use strict";
  var root = document.getElementById("panel-options");
  if (!root) return;
  var FX = 95.24, TARGET = [5, 7], H3_GPUS_PER_UNIT = 2, OVERHEAD = 1.15, D3_PID = 0.03;

  // All 13 tested model configurations (ordered by capability / family)
  var MODELS = [
    { id: "mai27", name: "MAI-Image 2.7 · Direct API", short: "MAI 2.7 (Direct)", route: "Microsoft Foundry ($0.035/img)", usd: 0.035, face: "0.82", speed: "36 s", badge: "Clear winner", defaultCmp: true, keySet: true, direct: true },
    { id: "mai27f", name: "MAI-Image 2.7 Flash · Direct API", short: "MAI 2.7 Flash (Direct)", route: "Microsoft Foundry ($0.010/img)", usd: 0.010, face: "0.82", speed: "27 s", badge: "Best value winner", defaultCmp: true, keySet: true, direct: true },
    { id: "mai27_or", name: "MAI-Image 2.7 · OpenRouter (4–5 refs)", short: "MAI 2.7 (OpenRouter)", route: "OpenRouter token route", usd: 0.0649, face: "0.82", speed: "36 s", badge: "OR tested", defaultCmp: true, keySet: true, direct: false },
    { id: "mai27f_or", name: "MAI-Image 2.7 Flash · OpenRouter (4–5 refs)", short: "MAI 2.7 Flash (OpenRouter)", route: "OpenRouter token route", usd: 0.0198, face: "0.82", speed: "27 s", badge: "OR tested", defaultCmp: true, keySet: true, direct: false },
    { id: "gpt25_low", name: "GPT Image 2.5 Sunburst · Low", short: "GPT 2.5 Low", route: "OpenAI direct", usd: 0.0404, face: "0.85", speed: "17 s", badge: "High ID", defaultCmp: true, keySet: true, direct: true },
    { id: "gpt25_med", name: "GPT Image 2.5 Sunburst · Medium", short: "GPT 2.5 Med", route: "OpenAI direct", usd: 0.0460, face: "0.86", speed: "19 s", badge: "Peak ID (0.86)", defaultCmp: true, keySet: true, direct: true },
    { id: "gpt25_high", name: "GPT Image 2.5 Sunburst · High", short: "GPT 2.5 High", route: "OpenAI direct", usd: 0.0768, face: "0.84", speed: "28 s", badge: "Frontier", defaultCmp: true, keySet: true, direct: true },
    { id: "gpt26_low", name: "GPT Image 2.6 Sunburst · Low", short: "GPT 2.6 Low", route: "OpenAI direct", usd: 0.0556, face: "0.80", speed: "13 s", badge: "Fastest", defaultCmp: false, keySet: false, direct: true },
    { id: "gpt26_med", name: "GPT Image 2.6 Sunburst · Medium", short: "GPT 2.6 Med", route: "OpenAI direct", usd: 0.0696, face: "0.82", speed: "15 s", badge: "OpenAI direct", defaultCmp: false, keySet: false, direct: true },
    { id: "gpt26_high", name: "GPT Image 2.6 Sunburst · High", short: "GPT 2.6 High", route: "OpenAI direct baseline", usd: 0.0768, face: "0.82", speed: "24 s", badge: "Legacy baseline", defaultCmp: true, keySet: true, direct: true },
    { id: "nb3_low", name: "Nano Banana 3 · Low (1K)", short: "NB3 Low 1K", route: "Higgsfield (0.5 cr)", usd: 0.0275, face: "0.69*", speed: "38 s", badge: "NB3 1K", defaultCmp: false, keySet: false, direct: false },
    { id: "nb3_med", name: "Nano Banana 3 · Medium (2K)", short: "NB3 Med 2K", route: "Higgsfield (0.75 cr)", usd: 0.0412, face: "0.79", speed: "55 s", badge: "HF credits", defaultCmp: true, keySet: true, direct: false },
    { id: "nb3_high", name: "Nano Banana 3 · High (4K)", short: "NB3 High 4K", route: "Higgsfield (2.0 cr)", usd: 0.1100, face: "0.79", speed: "79 s", badge: "4K", defaultCmp: true, keySet: true, direct: false }
  ];

  // Background comparison options (inside collapsible dropdown)
  var OPTS = [
    { id: "mai27f", name: "MAI-Image 2.7 Flash · Direct API", sub: "Microsoft direct ($0.010/img) · 0.82 face", usd: 0.010, chip: ["Clear value winner", "pick"] },
    { id: "mai27", name: "MAI-Image 2.7 · Direct API", sub: "Microsoft direct ($0.035/img) · 0.82 face", usd: 0.035, chip: ["Clear winner", "pick"] },
    { id: "gpt25m", name: "GPT Image 2.5 · Medium", sub: "OpenAI direct ($0.046/img) · 0.86 face", usd: 0.0460, chip: ["Peak ID", "plan"] },
    { id: "gpt26h", name: "GPT Image 2.6 · High", sub: "OpenAI direct ($0.077/img) · 0.82 face", usd: 0.0768, chip: ["Baseline", "plan"] },
    { id: "h3self", name: "MiniMax H3-Image · our GPUs", sub: "Self-hosted, 2 × H100 units (untested on faces)", usd: null, chip: ["Build", "warn"] },
    { id: "d3", name: "3D · GLB on a fitted head", sub: "On the phone, no GPU (3D preview, not photo)", usd: null, chip: ["Build", "warn"] }
  ];

  var FRAMES = [
    { pid: "242667", name: "Vincent Chase VC E17049", width: 134, size: "54-16-140", url: "models/sku_242667.glb" },
    { pid: "237733", name: "Lenskart Air LA E18744", width: 142, size: "54-17-145", url: "models/sku_237733.glb" },
    { pid: "242949", name: "Vincent Chase VC S19330", width: 132, size: "55-15-145", url: "models/sku_242949.glb" },
    { pid: "243141", name: "Lenskart LK S18940", width: 144, size: "56-18-150", url: "models/sku_243141.glb" }
  ];

  var D = null;
  var st = {
    users: 80644,
    use: 1,
    mode: "single",
    modelId: "mai27",
    selected: MODELS.filter(function (m) { return m.defaultCmp; }).map(function (m) { return m.id; }),
    month: null,
    sec: 3,
    gpu: 220,
    peak: 2.5
  };

  function q(s) { return root.querySelector(s); }
  function setV(k, t) { root.querySelectorAll('[data-v="' + k + '"]').forEach(function (n) { n.textContent = t; }); }
  function el(tag, cls, html) { var n = document.createElement(tag); if (cls) n.className = cls; if (html != null) n.innerHTML = html; return n; }
  function trim(t) { return t.replace(/\.0+$/, ""); }
  function rs(n) {
    if (n >= 1e7) return "₹" + trim((n / 1e7).toFixed(n >= 1e9 ? 0 : 2)) + " cr";
    if (n >= 1e5) return "₹" + trim((n / 1e5).toFixed(2)) + " lakh";
    if (n >= 100) return "₹" + Math.round(n).toLocaleString("en-IN");
    return "₹" + trim(n.toFixed(n < 1 ? 2 : 2));
  }
  function usdFmt(n) {
    if (n >= 1e6) return "$" + trim((n / 1e6).toFixed(2)) + "M";
    if (n >= 1000) return "$" + Math.round(n).toLocaleString("en-US");
    if (n >= 10) return "$" + trim(n.toFixed(1));
    return "$" + n.toFixed(n < 0.1 ? 4 : 2).replace(/0+$/, "").replace(/\.$/, "");
  }
  function num(n) { return Math.round(n).toLocaleString("en-IN"); }
  function short(n) { return n >= 1e7 ? (n / 1e7).toFixed(2) + " crore" : n >= 1e5 ? (n / 1e5).toFixed(2) + " lakh" : num(n); }
  function activeModel() { return MODELS.filter(function (m) { return m.id === st.modelId; })[0] || MODELS[0]; }
  function gptBaselineUsd() { return 0.0768; }

  // Team baseline sheet helper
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

  /* ---------------- Top Interactive Calculator ---------------- */
  function paintCalculator() {
    var u = Math.max(0, Number(st.users) || 0);
    var pids = st.use, imgsPerUser = pids * 3;
    var imgsDay = u * imgsPerUser, imgsMonth = imgsDay * 30;
    q("#calcVolMeta").textContent = short(imgsDay) + " images/day · " + short(imgsMonth) + " / month (30d)";

    var m = activeModel();
    var pidUsd = m.usd * 3, pidInr = pidUsd * FX;
    var dayUsd = imgsDay * m.usd, dayInr = dayUsd * FX;
    var moUsd = imgsMonth * m.usd, moInr = moUsd * FX;
    var baseMoInr = imgsMonth * gptBaselineUsd() * FX;
    var mult = gptBaselineUsd() / m.usd;

    setV("activeModelName", m.name);
    setV("cImgsDay", short(imgsDay));
    setV("cImgsMonth", num(u) + " users × " + imgsPerUser + " imgs = " + short(imgsMonth) + " / 30d");
    setV("cPerPid", rs(pidInr));
    setV("cPerImg", usdFmt(m.usd) + "/img · " + usdFmt(pidUsd) + "/PID · Face " + m.face + "/1.00");
    setV("cDay", rs(dayInr));
    setV("cDayUsd", usdFmt(dayUsd) + "/day (" + rs(pidInr * pids) + "/user)");
    setV("cMonth", rs(moInr));
    setV("cSave", m.usd < gptBaselineUsd()
      ? usdFmt(moUsd) + "/mo · saves " + rs(baseMoInr - moInr) + " (" + mult.toFixed(1) + "× cheaper vs GPT 2.6 High)"
      : usdFmt(moUsd) + "/mo · " + m.route);

    var badge = q("#calcModelBadge");
    badge.textContent = pidInr <= TARGET[1] ? "Meets ₹5–7 target · " + m.badge : m.badge;
    badge.className = "chip " + (pidInr <= TARGET[1] || m.id === "mai27" ? "pick" : "plain");
    q("#calcSingleNote").textContent = m.name + " (" + m.route + ") · median latency " + m.speed + " · front face match " + m.face + " / 1.00." +
      (m.id === "mai27" ? " OpenRouter 4–5 ref route billed $0.0649/img; practical comparison uses Microsoft's $0.035 direct rate." :
       m.id === "mai27f" ? " OpenRouter 4–5 ref route billed $0.0198/img; practical comparison uses Microsoft's $0.010 direct rate." : "");

    // Compare pane
    var picked = MODELS.filter(function (x) { return st.selected.indexOf(x.id) >= 0; });
    if (!picked.length) picked = [MODELS[0], MODELS[1]];
    picked.sort(function (a, b) { return a.usd - b.usd; });

    var maxPid = Math.max.apply(null, picked.map(function (x) { return x.usd * 3 * FX; })) * 1.08;
    var bars = q("#cmpBars"); bars.textContent = "";
    var tbody = q("#cmpTable tbody"); tbody.textContent = "";

    picked.forEach(function (x) {
      var pUsd = x.usd * 3, pInr = pUsd * FX, ok = pInr <= TARGET[1], isMai = x.id === "mai27" || x.id === "mai27f";
      var b = el("div", "bar" + (ok || isMai ? " ok" : ""));
      b.innerHTML = '<span class="nm">' + x.short + '</span><span class="t"><span class="band" style="left:' + (TARGET[0] / maxPid * 100) + "%;width:" + ((TARGET[1] - TARGET[0]) / maxPid * 100) + '%"></span><i style="width:' + Math.max(0.8, pInr / maxPid * 100) + '%"></i></span><b>' + rs(pInr) + "</b>";
      bars.appendChild(b);

      var dInr = imgsDay * x.usd * FX, dUsd = imgsDay * x.usd;
      var mInr = imgsMonth * x.usd * FX, mUsd = imgsMonth * x.usd;
      var ratio = gptBaselineUsd() / x.usd;
      var cmpCell = Math.abs(x.usd - gptBaselineUsd()) < 0.0005 ? '<span class="chip plan">Baseline</span>'
        : x.usd < gptBaselineUsd() ? '<span class="chip pick">' + ratio.toFixed(1) + '× cheaper</span>' + (ok ? ' <span class="chip pick">₹5–7</span>' : "")
        : '<span class="chip warn">' + (x.usd / gptBaselineUsd()).toFixed(1) + '× cost</span>';

      var tr = el("tr", isMai ? "best" : "");
      tr.innerHTML = '<th scope="row">' + x.name + '<br><span class="muted mono">' + x.route + ' · ' + x.speed + '</span></th>' +
        '<td class="n" data-label="Face match">' + x.face + ' / 1.00</td>' +
        '<td class="n" data-label="Per image">' + usdFmt(x.usd) + '<br><span class="muted mono">' + rs(x.usd * FX) + '</span></td>' +
        '<td class="n" data-label="Per PID"><b>' + rs(pInr) + '</b><br><span class="muted mono">' + usdFmt(pUsd) + '</span></td>' +
        '<td class="n" data-label="Per user">' + rs(pInr * pids) + '<br><span class="muted mono">' + usdFmt(pUsd * pids) + '</span></td>' +
        '<td class="n" data-label="Cost a day">' + rs(dInr) + '<br><span class="muted mono">' + usdFmt(dUsd) + '</span></td>' +
        '<td class="n" data-label="Cost a month"><b>' + rs(mInr) + '</b><br><span class="muted mono">' + usdFmt(mUsd) + '</span></td>' +
        '<td data-label="vs GPT High">' + cmpCell + '</td>';
      tbody.appendChild(tr);
    });
    bars.appendChild(el("p", "legend", '<span class="sw"></span>₹5–7 target per PID (3 images)'));
    q("#cmpNote").textContent = "Showing " + picked.length + " selected model(s) for " + num(u) + " daily users × " + pids + " PID(s)/user (" + short(imgsDay) + " images/day, " + short(imgsMonth) + "/month). *NB3 Low face match measured on PID 135212.";
  }

  function buildCalcControls() {
    var sel = q("#calcModelSelect"); sel.textContent = "";
    MODELS.forEach(function (m) {
      var o = document.createElement("option");
      o.value = m.id;
      o.textContent = m.name + " · " + usdFmt(m.usd) + "/img (" + rs(m.usd * 3 * FX) + "/PID · Face " + m.face + ")";
      if (m.id === st.modelId) o.selected = true;
      sel.appendChild(o);
    });
    sel.addEventListener("change", function () {
      st.modelId = sel.value;
      paintCalculator();
      if (D) paintTeamData();
    });

    var uInp = q("#calcUsers");
    uInp.addEventListener("input", function () {
      var v = parseInt(String(uInp.value).replace(/[^\d]/g, ""), 10);
      st.users = isNaN(v) ? 0 : v;
      paintCalculator();
    });
    root.querySelectorAll(".presets button[data-users]").forEach(function (b) {
      b.addEventListener("click", function () {
        st.users = +b.dataset.users;
        uInp.value = st.users;
        paintCalculator();
      });
    });

    var modeSeg = q("#calcModeSeg");
    function setMode(m) {
      st.mode = m;
      modeSeg.querySelectorAll("button").forEach(function (b) { b.setAttribute("aria-checked", String(b.dataset.mode === m)); });
      q("#calcSinglePane").hidden = m !== "single";
      q("#calcComparePane").hidden = m !== "compare";
      paintCalculator();
    }
    modeSeg.addEventListener("click", function (e) {
      var b = e.target.closest("button"); if (!b) return;
      setMode(b.dataset.mode);
    });

    function paintChecks() {
      var box = q("#cmpChecks"); box.textContent = "";
      MODELS.forEach(function (m) {
        var on = st.selected.indexOf(m.id) >= 0;
        var b = el("button", "cmp-chip"); b.type = "button";
        b.setAttribute("aria-pressed", String(on));
        b.innerHTML = m.short + " <small>" + usdFmt(m.usd) + "</small>";
        b.addEventListener("click", function () {
          var idx = st.selected.indexOf(m.id);
          if (idx >= 0) { if (st.selected.length > 1) st.selected.splice(idx, 1); }
          else st.selected.push(m.id);
          paintChecks(); paintCalculator();
        });
        box.appendChild(b);
      });
    }
    q("#cmpBtnKey").addEventListener("click", function () {
      st.selected = MODELS.filter(function (m) { return m.keySet; }).map(function (m) { return m.id; });
      paintChecks(); paintCalculator();
    });
    q("#cmpBtnAll").addEventListener("click", function () {
      st.selected = MODELS.map(function (m) { return m.id; });
      paintChecks(); paintCalculator();
    });
    q("#cmpBtnDirect").addEventListener("click", function () {
      st.selected = MODELS.filter(function (m) { return m.direct; }).map(function (m) { return m.id; });
      paintChecks(); paintCalculator();
    });
    paintChecks();
  }

  /* ---------------- Team 3-Month Data + Collapsible Background ---------------- */
  function paintTeamData() {
    var v = overall(st.use, st.month), s = v.s;
    var self = selfHost(v, st);
    var m = activeModel();
    var perUserInr = m.usd * 3 * FX * v.pids;
    var perImgInr = m.usd * FX;

    setV("usersDay", short(v.users));
    setV("usersDayD", num(v.base) + " today × " + s.growth);
    setV("imgsDay", short(v.users * v.ipu));
    setV("imgsMonth", short(v.users * v.ipu * v.days) + " in " + st.month.split(" ")[0]);
    setV("costMonth", rs(v.users * perUserInr * v.days));
    setV("costDay", rs(v.users * perUserInr) + " a day at " + rs(perUserInr) + " per user");
    setV("selfPid", rs(self.pid));
    setV("selfGpus", String(self.gpus));
    setV("selfMonth", rs(self.bill));
    setV("synced", new Date(D.synced).toLocaleString("en-IN", { day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" }));

    var tb = q("#volTable tbody"); tb.textContent = "";
    v.rows.forEach(function (r) {
      var t = Math.round(r.baseline * s.growth), ov = /overall/i.test(r.platform);
      var imgs = t * r.images_per_user;
      var tr = el("tr", ov ? "best" : "");
      tr.innerHTML = '<th scope="row">' + r.platform + '</th><td class="n" data-label="Users today">' + num(r.baseline) +
        '</td><td class="n" data-label="Target users">' + num(t) + '</td><td class="n" data-label="Images a day">' + num(imgs) +
        '</td><td class="n" data-label="Cost a day">' + rs(imgs * perImgInr) + '</td><td class="n" data-label="Cost a month">' + rs(imgs * perImgInr * r.days) + "</td>";
      tb.appendChild(tr);
    });
    setV("volNote", "Team baseline from " + st.month + " (" + v.days + " days, " + num(v.base) + " daily AR users × " + s.growth + " = " + num(v.users) + " target users at " + v.pids + " PID(s)/user), priced at " + m.name + " (" + usdFmt(m.usd) + "/img).");

    // Collapsible background comparison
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

    setV("sizeFor", (v.pids === 1 ? "1 PID" : v.pids + " PIDs") + " per user, " + st.month);
    setV("sPeak", num(self.peakHr) + " images an hour at the busiest hour");
    setV("sGpus", self.gpus + " × H100 80 GB (" + self.gpus / H3_GPUS_PER_UNIT + " units of 2)");
    setV("sBill", rs(self.bill) + " a month, against " + rs(gptBaselineUsd() * 3 * FX * v.pids * v.users * v.days) + " on GPT Image 2.6 today");
    setV("sPid", rs(self.pid) + " per PID · " + rs(self.pid / 3) + " per image");
  }

  function seg(name, opts) {
    var box = q('[data-seg="' + name + '"]');
    if (opts) { box.textContent = ""; opts.forEach(function (o) { var b = el("button", null, o[1]); b.type = "button"; b.setAttribute("role", "radio"); b.dataset.val = o[0]; box.appendChild(b); }); }
    function mark() { box.querySelectorAll("button").forEach(function (b) { b.setAttribute("aria-checked", String(String(st[name]) === b.dataset.val)); }); }
    box.addEventListener("click", function (e) {
      var b = e.target.closest("button"); if (!b) return;
      st[name] = name === "use" ? +b.dataset.val : b.dataset.val;
      mark();
      paintCalculator();
      if (D) paintTeamData();
    });
    mark();
  }

  root.querySelectorAll("[data-in]").forEach(function (inp) {
    inp.addEventListener("input", function () {
      st[inp.dataset.in] = +inp.value;
      root.querySelector('[data-o="' + inp.dataset.in + '"]').textContent = inp.value;
      if (D) paintTeamData();
    });
  });

  buildCalcControls();
  seg("use");
  paintCalculator();

  fetch("data/projection.json", { cache: "no-cache" }).then(function (r) { return r.json(); }).then(function (d) {
    D = d;
    var ms = months(); st.month = ms[ms.length - 1];
    seg("month", ms.map(function (m) { return [m, m.replace(/ \d{4}$/, "").slice(0, 3)]; }));
    paintTeamData();
  }).catch(function (e) { setV("volNote", "Could not load data/projection.json: " + e.message); });

  // 3D viewer: three.js loads only when Cost options is visible AND the dropdown is opened
  var mounted = false;
  var mathDrop = document.getElementById("mathDrop");
  function maybeMount() {
    if (mounted || root.hidden || (mathDrop && !mathDrop.open)) return;
    mounted = true;
    import("./tryon3d.js").then(function (m) {
      var host = document.getElementById("tryon3d"), ld = host.querySelector(".v3d-load"); if (ld) ld.remove();
      m.mountTryOn(host, FRAMES);
    }).catch(function (e) { var ld = root.querySelector(".v3d-load"); if (ld) ld.textContent = "3D viewer failed to load: " + e.message; });
  }
  document.addEventListener("tabshown", maybeMount);
  if (mathDrop) mathDrop.addEventListener("toggle", maybeMount);
  maybeMount();
})();
