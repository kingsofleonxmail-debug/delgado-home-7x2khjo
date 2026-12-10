/* Delgado house zone map — one drawing shared by the family dashboard and the TV's alarm screen.
 * houseMap(state, { panel: true|false }) returns an <svg> string.
 * state = {
 *   mode: "off|home|away|basement", phase: "idle|exit|count|siren", secs, entryDoor, time: "6:54 PM",
 *   doors:   [{ name, open, bat }],            // "Side porch", "Slider", "Front", "Basement"
 *   lock:    "locked" | "unlocked" | "",     // the front door smart lock
 *   motion:  [{ name, motion, online }],       // ESPectre boards: "Kitchen", "Dining Room"
 *   people:  [{ name, room }],                 // room-tracked phones (Dad, Mom): "Living room", "Kitchen", ...
 *   presence:{ Julien: { home, since }, ... }, // home / away from the router
 *   cams:    { "Back Cam": secondsSincePerson, ... },
 *   now
 * }
 */
(function (root) {
  var DOORS = {   // where each door sits on the walls: [x1, y1, x2, y2] of the door, and its dot
    "slider": [265, 158, 295, 158], "side porch": [275, 378, 320, 378], "front": [110, 578, 150, 578], "basement": [420, 175, 420, 215]
  };
  var CAMS = {    // [x, y, rotation, label anchor x, y, text-anchor]
    "Back Cam":  [300, 102, -90, 300, 86, "middle"],
    "Alley Cam": [340, 138, 0, 356, 142, "start"],
    "Side Cam":  [60, 610, 180, 62, 594, "middle"],
    "Front Cam": [90, 630, 90, 90, 652, "middle"],
    "Porch Cam": [112, 592, 90, 166, 598, "start"]
  };
  var MOTION = { kitchen: [186, 163], dining: [322, 292] };
  var SPOTS = { "Kitchen": [120, 240], "Dining room": [270, 335], "Living room": [150, 470], "Basement": [500, 230] };
  var AREAS = {
    "Kitchen": "M64 162H336V298H64Z",
    "Dining room": "M200 302H336V374H200Z",
    "Living room": "M64 302H196V374H256V574H64Z",
    "Basement": "M424 106H696V258H616V418H424Z"
  };
  var COLORS = { Dad: ["#4fd6ff", "#8fe6ff"], Mom: ["#ff6fb5", "#ff9fcf"], Julien: ["#b38cff", "#cdb3ff"], Vinny: ["#ffb84d", "#ffd08f"] };

  function esc(s) { return String(s == null ? "" : s).replace(/[&<>"]/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]; }); }
  function ago(ms, now) {
    if (!ms) return "";
    var m = Math.max(0, Math.round((now - ms) / 60000));
    return m < 1 ? "now" : m < 60 ? m + " min" : Math.round(m / 60) + " h";
  }
  function roomOf(r) {
    r = String(r || "").toLowerCase();
    return r.indexOf("kitchen") >= 0 ? "Kitchen" : r.indexOf("dining") >= 0 ? "Dining room" : r.indexOf("living") >= 0 ? "Living room" : r.indexOf("base") >= 0 ? "Basement"
      : r.indexOf("bedroom") >= 0 ? "Master bedroom" : "";   // upstairs: listed, not drawn (no second-floor map yet)
  }
  function title(st) {
    var m = st.mode || "off", ph = st.phase || "idle";
    if (ph === "siren") return ["ALARM · " + (st.entryDoor || "").toUpperCase(), "#ff4d4d"];
    if (ph === "count") return [(st.entryDoor || "DOOR").toUpperCase() + " OPEN · " + (st.secs || 0) + " S", "#ffb84d"];
    var t = { off: "DISARMED", home: "ARMED · HOME", away: "ARMED · AWAY", basement: "BASEMENT ARMED" }[m] || "DISARMED";
    if (ph === "exit") t += " IN " + (st.secs || 0) + " S";
    return [t, m === "off" ? "#8fd9b0" : "#ffd23d"];
  }

  /* ---- Clean style (dashboard Blueprint theme): hairline walls, sentence case, no glows, no extra gadgets.
     The TV alarm screen keeps the classic drawing. ---- */
  function cleanTitle(st) {
    var m = st.mode || "off", ph = st.phase || "idle";
    if (ph === "siren") return ["Alarm · " + (st.entryDoor || "door"), "#e5484d"];
    if (ph === "count") return [(st.entryDoor || "Door") + " open · " + (st.secs || 0) + " s to disarm", "#e8a23a"];
    var t = { off: "Disarmed", home: "Armed, home", away: "Armed, away", basement: "Basement armed" }[m] || "Disarmed";
    if (ph === "exit") t += " in " + (st.secs || 0) + " s";
    return [t, m === "off" ? "#a1a1a6" : "#5dd39e"];
  }
  function houseMapClean(st, opt) {
    var panel = opt.panel !== false && opt.panel !== "inset", now = st.now || Date.now(), o = [];
    var W = panel ? 1000 : 730, G = "#5dd39e", MUTED = "#85858b", SEC = "#a1a1a6", TXT = "#ededed", RED = "#e5484d", AMBER = "#e8a23a";
    var F = "font-family:'Instrument Sans',Inter,system-ui,sans-serif";
    o.push('<svg viewBox="0 0 ' + W + ' 660" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="House map" style="width:100%;height:auto;display:block">');
    o.push('<style>.t{' + F + '}.alert{animation:ha 1.6s ease-in-out infinite}@keyframes ha{50%{opacity:.45}}@media (prefers-reduced-motion:reduce){.alert{animation:none}}</style>');
    o.push('<defs><pattern id="hgc" width="24" height="24" patternUnits="userSpaceOnUse"><path d="M24 0H0V24" fill="none" stroke="#18221d" stroke-width="1"/></pattern></defs>');
    o.push('<rect width="' + W + '" height="660" fill="' + (st.phase === "siren" ? "#1f0d0e" : "#0f1311") + '"/><rect width="' + W + '" height="660" fill="url(#hgc)"/>');
    var t = cleanTitle(st);
    o.push('<text x="30" y="44" class="t" font-size="20" font-weight="500" fill="' + TXT + '">Delgado house</text>');
    o.push('<text x="30" y="68" class="t' + (st.phase === "siren" || st.phase === "count" ? " alert" : "") + '" font-size="14" fill="' + t[1] + '">' + esc(t[0]) + (st.time ? '<tspan fill="' + MUTED + '"> · ' + esc(st.time) + '</tspan>' : '') + '</text>');

    // floors
    o.push('<text x="60" y="92" class="t" font-size="13" fill="' + MUTED + '">First floor</text>');
    o.push('<rect x="60" y="102" width="280" height="56" fill="none" stroke="' + G + '" stroke-opacity=".22" stroke-dasharray="3 5"/>');
    o.push('<text x="200" y="135" class="t" font-size="12" text-anchor="middle" fill="' + MUTED + '">Back porch</text>');
    o.push('<path d="M60 578V630H340V378H260V578Z" fill="none" stroke="' + G + '" stroke-opacity=".22" stroke-dasharray="3 5"/>');
    o.push('<text x="230" y="622" class="t" font-size="12" text-anchor="middle" fill="' + MUTED + '">Front porch</text>');
    o.push('<path d="M60 158H340V378H260V578H60Z" fill="#131c17" stroke="' + G + '" stroke-opacity=".85" stroke-width="1.5"/>');
    o.push('<path d="M420 102H700V262H620V422H420Z" fill="#131c17" stroke="' + G + '" stroke-opacity=".85" stroke-width="1.5"/>');
    o.push('<path d="M62 300H170M210 300H258" stroke="' + G + '" stroke-opacity=".35" stroke-dasharray="4 5"/>');

    // rooms: someone there = faint green, motion = faint amber
    var inRoom = {};
    (st.people || []).forEach(function (p) { var r = roomOf(p.room); if (r) (inRoom[r] = inRoom[r] || []).push(p.name); });
    Object.keys(inRoom).forEach(function (r) { if (AREAS[r]) o.push('<path d="' + AREAS[r] + '" fill="' + G + '" opacity=".08"/>'); });
    var mo = {};
    (st.motion || []).forEach(function (m) {
      var n = String(m.name || "").toLowerCase(), k = n.indexOf("kitchen") >= 0 ? "Kitchen" : n.indexOf("dining") >= 0 ? "Dining room" : "";
      if (k) mo[k] = m;
      if (k && m.motion && m.online) o.push('<path d="' + AREAS[k] + '" fill="' + AMBER + '" opacity=".12"/>');
    });
    o.push('<text x="84" y="196" class="t" font-size="16" fill="' + SEC + '">Kitchen</text><text x="218" y="334" class="t" font-size="14" fill="' + SEC + '">Dining</text>');
    o.push('<text x="84" y="420" class="t" font-size="16" fill="' + SEC + '">Living room</text><text x="444" y="136" class="t" font-size="16" fill="' + SEC + '">Basement</text>');
    o.push('<text x="318" y="174" class="t" font-size="10" fill="' + MUTED + '" transform="rotate(90 318 174)">Laundry · half bath</text>');
    ["Kitchen", "Dining room"].forEach(function (k) {
      var m = mo[k]; if (!m) return;
      var p = k === "Kitchen" ? [84, 214] : [218, 352];
      o.push('<text x="' + p[0] + '" y="' + p[1] + '" class="t" font-size="12" fill="' + (!m.online ? MUTED : m.motion ? AMBER : MUTED) + '">' + (!m.online ? "sensor offline" : m.motion ? "motion now" : "still") + '</text>');
    });

    // doors
    var doorList = st.doors || [];
    Object.keys(DOORS).forEach(function (k) {
      var d = null;
      doorList.forEach(function (x) { if (String(x.name || "").toLowerCase() === k) d = x; });
      var p = DOORS[k], open = d && d.open, cx = (p[0] + p[2]) / 2, cy = (p[1] + p[3]) / 2;
      o.push('<line x1="' + p[0] + '" y1="' + p[1] + '" x2="' + p[2] + '" y2="' + p[3] + '" stroke="' + (open ? RED : "#0f1311") + '" stroke-width="5"/>');
      o.push('<circle cx="' + cx + '" cy="' + cy + '" r="' + (open ? 7 : 5) + '" fill="' + (!d ? MUTED : open ? RED : G) + '"' + (open ? ' class="alert"' : '') + '/>');
    });
    o.push(lockBadge(st.lock, G));

    // cameras: quiet glyphs, red for a minute after they see someone
    var cams = st.cams || {};
    Object.keys(CAMS).forEach(function (n) {
      var c = CAMS[n], v = cams[n], hot = v != null && v < 60, col = hot ? RED : MUTED;
      o.push('<g transform="translate(' + c[0] + ' ' + c[1] + ') rotate(' + c[2] + ')"><rect x="-8" y="-5" width="12" height="10" rx="2" fill="none" stroke="' + col + '" stroke-width="1.5"/><path d="M4 -3L9 -6V6L4 3Z" fill="' + col + '"/></g>');
      o.push('<text x="' + c[3] + '" y="' + c[4] + '" class="t" font-size="11" text-anchor="' + c[5] + '" fill="' + (hot ? RED : MUTED) + '">' + esc(n.replace(" Cam", "")) + '</text>');
    });

    // people
    Object.keys(inRoom).forEach(function (r) {
      var sp = SPOTS[r]; if (!sp) return;
      inRoom[r].forEach(function (n, i) {
        var x = sp[0] + i * 76, y = sp[1], c = COLORS[n] || ["#c8ffe4"];
        o.push('<circle cx="' + x + '" cy="' + y + '" r="7" fill="' + c[0] + '"/><text x="' + (x + 13) + '" y="' + (y + 5) + '" class="t" font-size="13" fill="' + TXT + '">' + esc(n) + '</text>');
      });
    });

    // table tucked under the basement (TV alarm screen), so the map stays big
    if (opt.panel === "inset") {
      var pres0 = st.presence || {};
      o.push('<rect x="430" y="440" width="290" height="208" rx="12" fill="#151917" stroke="#ededed" stroke-opacity=".08"/>');
      var ly = 466;
      o.push('<text x="446" y="' + ly + '" class="t" font-size="12" fill="' + SEC + '">Doors</text>'); ly += 20;
      (doorList.length ? doorList : [{ name: "Looking" }]).slice(0, 4).forEach(function (d) {
        var c = d.open == null ? MUTED : d.open ? RED : G;
        o.push('<circle cx="451" cy="' + (ly - 4) + '" r="4.5" fill="' + c + '"/><text x="462" y="' + ly + '" class="t" font-size="12" fill="' + (d.open ? RED : TXT) + '">' + esc(d.name) + (d.open ? ' · open' : '') + '</text>');
        ly += 19;
      });
      ly += 8;
      o.push('<text x="446" y="' + ly + '" class="t" font-size="12" fill="' + SEC + '">Motion</text>'); ly += 20;
      (st.motion || []).slice(0, 2).forEach(function (m) {
        var c = !m.online ? "#4a4a4e" : m.motion ? AMBER : MUTED;
        o.push('<rect x="446" y="' + (ly - 9) + '" width="9" height="9" rx="2" fill="' + c + '"/><text x="462" y="' + ly + '" class="t" font-size="12" fill="' + (m.motion && m.online ? AMBER : TXT) + '">' + esc(m.name) + (!m.online ? ' · offline' : m.motion ? ' · motion' : '') + '</text>');
        ly += 19;
      });
      o.push('<line x1="578" y1="454" x2="578" y2="634" stroke="#ededed" stroke-opacity=".08"/>');
      var ry = 466;
      o.push('<text x="592" y="' + ry + '" class="t" font-size="12" fill="' + SEC + '">People</text>'); ry += 22;
      ["Dad", "Mom", "Julien", "Vinny"].forEach(function (n) {
        var room = "", c = COLORS[n];
        (st.people || []).forEach(function (p) { if (p.name === n) room = roomOf(p.room); });
        var pr = pres0[n], home = !pr || pr.home !== false;
        var txt = room ? room : pr ? (home ? "home" : "away") + (pr.since ? " · " + ago(pr.since, now) : "") : "—";
        o.push(room ? '<circle cx="597" cy="' + (ry - 4) + '" r="5.5" fill="' + c[0] + '"/>' : '<circle cx="597" cy="' + (ry - 4) + '" r="5" fill="none" stroke="' + (home ? c[0] : "#4a4a4e") + '" stroke-width="1.5"/>');
        o.push('<text x="609" y="' + ry + '" class="t" font-size="12" fill="' + TXT + '">' + n + '</text><text x="609" y="' + (ry + 14) + '" class="t" font-size="11" fill="' + MUTED + '">' + esc(txt) + '</text>');
        ry += 36;
      });
    }

    // side list
    if (panel) {
      o.push('<rect x="730" y="102" width="240" height="520" rx="12" fill="#151917" stroke="#ededed" stroke-opacity=".08"/>');
      var y = 132;
      function head(txt) { o.push('<text x="750" y="' + y + '" class="t" font-size="13" fill="' + SEC + '">' + txt + '</text>'); y += 24; }
      function row(dot, name, val, valCol) {
        o.push(dot + '<text x="770" y="' + (y + 5) + '" class="t" font-size="13" fill="' + TXT + '">' + esc(name) + '</text>');
        o.push('<text x="950" y="' + (y + 5) + '" class="t" font-size="12" text-anchor="end" fill="' + (valCol || MUTED) + '">' + esc(val) + '</text>');
        y += 24;
      }
      function rule() { y += 2; o.push('<line x1="750" y1="' + y + '" x2="950" y2="' + y + '" stroke="#ededed" stroke-opacity=".08"/>'); y += 26; }
      head("Doors");
      (doorList.length ? doorList : [{ name: "Looking for the sensors" }]).slice(0, 6).forEach(function (d) {
        var c = d.open == null ? MUTED : d.open ? RED : G;
        row('<circle cx="756" cy="' + y + '" r="5" fill="' + c + '"/>', d.name, d.open == null ? "" : (d.open ? "open" : "closed") + (d.bat >= 0 && d.bat <= 20 ? " · battery " + d.bat + "%" : ""), d.open ? RED : null);
      });
      rule(); head("Motion");
      (st.motion || []).forEach(function (m) {
        var c = !m.online ? "#4a4a4e" : m.motion ? AMBER : MUTED;
        row('<rect x="751" y="' + (y - 5) + '" width="10" height="10" rx="2" fill="' + c + '"/>', m.name, !m.online ? "offline" : m.motion ? "motion" : "still", m.motion && m.online ? AMBER : null);
      });
      rule(); head("People");
      var pres = st.presence || {};
      ["Dad", "Mom", "Julien", "Vinny"].forEach(function (n) {
        var room = "", c = COLORS[n];
        (st.people || []).forEach(function (p) { if (p.name === n) room = roomOf(p.room); });
        var pr = pres[n], home = !pr || pr.home !== false;
        var txt = room ? room : pr ? (home ? "home" : "away") + (pr.since ? " · " + ago(pr.since, now) : "") : "";
        row(room ? '<circle cx="756" cy="' + y + '" r="6" fill="' + c[0] + '"/>' : '<circle cx="756" cy="' + y + '" r="5.5" fill="none" stroke="' + (home ? c[0] : "#4a4a4e") + '" stroke-width="1.5"/>', n, txt || "—");
      });
    }
    o.push('</svg>');
    return o.join("");
  }

  function houseMap(st, opt) {
    st = st || {}; opt = opt || {};
    if (opt.clean) return houseMapClean(st, opt);
    var inset = opt.panel === "inset";      // the table tucked under the basement (TV alarm screen), map stays big
    var panel = opt.panel !== false && !inset, now = st.now || Date.now(), o = [];
    var W = panel ? 1000 : 730;
    o.push('<svg viewBox="0 0 ' + W + ' 660" xmlns="http://www.w3.org/2000/svg" role="img" style="width:100%;height:auto;display:block">');
    o.push('<style>.w{fill:none;stroke:#0e5a2c;stroke-width:9;stroke-linejoin:miter}.wl{fill:none;stroke:#3dff9a;stroke-width:2;stroke-linejoin:miter}' +
      '.lab{font-family:Arial,Helvetica,sans-serif;font-weight:700;fill:#5dffb0;letter-spacing:1px}.sm{font-family:Arial,Helvetica,sans-serif;fill:#8fd9b0}' +
      '.camt{font-family:Arial,Helvetica,sans-serif;font-size:10px}.pulse{animation:hp 1.6s ease-in-out infinite}' +
      '@keyframes hp{0%,100%{opacity:.35}50%{opacity:1}}.blink{animation:hb .6s steps(2) infinite}@keyframes hb{50%{opacity:.2}}</style>');
    o.push('<defs><pattern id="hg" width="20" height="20" patternUnits="userSpaceOnUse"><path d="M20 0H0V20" fill="none" stroke="#0b3a1e" stroke-width="1"/></pattern></defs>');
    var bg = st.phase === "siren" ? "#2a0606" : "#03150b";
    o.push('<rect width="' + W + '" height="660" fill="' + bg + '"/><rect width="' + W + '" height="660" fill="url(#hg)"/>');
    var t = title(st);
    o.push('<text x="30" y="40" class="lab" font-size="22">DELGADO HOUSE</text>');
    o.push('<text x="30" y="62" class="sm' + (st.phase === "siren" ? ' blink' : '') + '" font-size="13" style="fill:' + t[1] + '">' + esc(t[0]) + (st.time ? ' · ' + esc(st.time) : '') + '</text>');

    // ---- floors ----
    o.push('<text x="200" y="88" class="lab" font-size="13" text-anchor="middle">FIRST FLOOR</text>');
    o.push('<rect x="60" y="102" width="280" height="56" fill="none" stroke="#2a8a55" stroke-dasharray="3 4"/>');
    o.push('<text x="200" y="135" class="sm" font-size="11" text-anchor="middle">BACK PORCH</text>');
    o.push('<path d="M60 578V630H340V378H260V578Z" fill="none" stroke="#2a8a55" stroke-dasharray="3 4"/>');
    o.push('<text x="170" y="612" class="sm" font-size="11" text-anchor="middle">FRONT PORCH</text>');
    o.push('<text x="300" y="480" class="sm" font-size="10" text-anchor="middle" transform="rotate(90 300 480)">FRONT PORCH</text>');
    o.push('<path d="M60 158H340V378H260V578H60Z" fill="#06371a" class="w"/><path d="M60 158H340V378H260V578H60Z" class="wl"/>');
    o.push('<text x="560" y="88" class="lab" font-size="13" text-anchor="middle">BASEMENT</text>');
    o.push('<path d="M420 102H700V262H620V422H420Z" fill="#06371a" class="w"/><path d="M420 102H700V262H620V422H420Z" class="wl"/>');

    // rooms someone is in glow
    var inRoom = {};
    (st.people || []).forEach(function (p) { var r = roomOf(p.room); if (r) (inRoom[r] = inRoom[r] || []).push(p.name); });
    Object.keys(inRoom).forEach(function (r) { if (AREAS[r]) o.push('<path d="' + AREAS[r] + '" fill="#3dff9a" opacity=".1" class="pulse"/>'); });

    o.push('<path d="M62 300H170M210 300H258" stroke="#2a8a55" stroke-dasharray="4 5"/>');
    o.push('<text x="130" y="200" class="lab" font-size="17">KITCHEN</text><text x="290" y="270" class="lab" font-size="15" text-anchor="middle">DINING</text>');
    o.push('<text x="120" y="420" class="lab" font-size="17">LIVING</text><text x="520" y="290" class="lab" font-size="17">BASEMENT</text>');
    o.push('<text x="318" y="174" class="sm" font-size="9" transform="rotate(90 318 174)">LAUN · ½ BATH</text>');

    // ---- doors ----
    var doorList = st.doors || [];
    Object.keys(DOORS).forEach(function (k) {
      var d = null;
      doorList.forEach(function (x) { if (String(x.name || "").toLowerCase() === k) d = x; });
      var p = DOORS[k], open = d && d.open, col = !d ? "#2a8a55" : open ? "#ff4d4d" : "#22e07a";
      o.push('<line x1="' + p[0] + '" y1="' + p[1] + '" x2="' + p[2] + '" y2="' + p[3] + '" stroke="' + (open ? "#ff4d4d" : "#3dff9a") + '" stroke-width="6"/>');
      o.push('<circle cx="' + (p[0] + p[2]) / 2 + '" cy="' + (p[1] + p[3]) / 2 + '" r="' + (open ? 11 : 8) + '" fill="' + col + '"' + (open ? ' class="pulse"' : '') + '/>');
    });
    o.push(lockBadge(st.lock, "#22e07a"));

    // ---- motion sensors (+ the Bluetooth ears next to them) ----
    (st.motion || []).forEach(function (m) {
      var k = String(m.name || "").toLowerCase().indexOf("kitchen") >= 0 ? "kitchen" : String(m.name || "").toLowerCase().indexOf("dining") >= 0 ? "dining" : "";
      if (!k) return;
      MOTION[k].state = m;
    });
    Object.keys(MOTION).forEach(function (k) {
      var p = MOTION[k], m = p.state, c = !m ? "#3dff9a" : !m.online ? "#4b5f55" : m.motion ? "#ffd23d" : "#3dff9a";
      if (m && m.motion && m.online) o.push('<circle cx="' + (p[0] + 8) + '" cy="' + (p[1] + 8) + '" r="20" fill="#ffd23d" opacity=".25" class="pulse"/>');
      o.push('<rect x="' + p[0] + '" y="' + p[1] + '" width="16" height="16" rx="3" fill="#03150b" stroke="' + c + '" stroke-width="2"/>');
      o.push('<text x="' + (p[0] + 8) + '" y="' + (p[1] + 12) + '" class="lab" font-size="9" text-anchor="middle" style="fill:' + c + '">M</text>');
      delete p.state;
    });
    function ear(x, y) {
      o.push('<rect x="' + x + '" y="' + y + '" width="16" height="16" rx="8" fill="#03150b" stroke="#7fd4ff" stroke-width="2"/>');
      o.push('<text x="' + (x + 8) + '" y="' + (y + 12) + '" class="lab" font-size="9" text-anchor="middle" style="fill:#7fd4ff">B</text>');
    }
    ear(207, 163); ear(322, 313); ear(72, 470); ear(436, 160);
    o.push('<text x="460" y="172" class="sm" font-size="10">BIKE PLUG</text>');
    o.push('<rect x="93" y="512" width="24" height="16" rx="3" fill="#0e5a2c" stroke="#3dff9a" stroke-width="2"/><text x="105" y="545" class="sm" font-size="10" text-anchor="middle">FLINT</text>');

    // ---- cameras: glow for a minute after they see someone ----
    var cams = st.cams || {};
    Object.keys(CAMS).forEach(function (n) {
      var c = CAMS[n], s = cams[n], hot = s != null && s < 60, col = hot ? "#ff4d4d" : "#ff9d3d";
      o.push('<g transform="translate(' + c[0] + ' ' + c[1] + ') rotate(' + c[2] + ')">' +
        (hot ? '<circle r="16" fill="#ff4d4d" opacity=".3" class="pulse"/>' : '') +
        '<rect x="-9" y="-6" width="14" height="12" rx="2" fill="#03150b" stroke="' + col + '" stroke-width="2"/><path d="M5 -4L10 -7V7L5 4Z" fill="' + col + '"/></g>');
      o.push('<text x="' + c[3] + '" y="' + c[4] + '" class="camt" text-anchor="' + c[5] + '" style="fill:' + (hot ? "#ff8080" : "#ffb870") + '">' + n.toUpperCase() + '</text>');
    });

    // ---- people ----
    Object.keys(inRoom).forEach(function (r) {
      var s = SPOTS[r];
      if (!s) return;
      inRoom[r].forEach(function (n, i) {
        var x = s[0] + i * 70, y = s[1], c = COLORS[n] || ["#9fffcf", "#c8ffe4"];
        o.push('<circle cx="' + x + '" cy="' + y + '" r="16" fill="' + c[0] + '" opacity=".25" class="pulse"/><circle cx="' + x + '" cy="' + y + '" r="8" fill="' + c[0] + '"/>');
        o.push('<text x="' + (x + 14) + '" y="' + (y + 5) + '" class="lab" font-size="12" style="fill:' + c[1] + '">' + esc(String(n).toUpperCase()) + '</text>');
      });
    });

    // ---- table under the basement (inset) ----
    if (inset) {
      var pres0 = st.presence || {};
      o.push('<rect x="430" y="440" width="290" height="208" rx="10" fill="#041d0e" stroke="#1d6b3d"/>');
      var ly = 464;
      o.push('<text x="444" y="' + ly + '" class="lab" font-size="11">DOORS</text>'); ly += 18;
      (doorList.length ? doorList : [{ name: "Looking…" }]).slice(0, 4).forEach(function (d) {
        var c = d.open == null ? "#2a8a55" : d.open ? "#ff4d4d" : "#22e07a";
        o.push('<circle cx="449" cy="' + (ly - 4) + '" r="5" fill="' + c + '"/><text x="460" y="' + ly + '" class="sm" font-size="11"' +
          (d.open ? ' style="fill:#ff8080"' : '') + '>' + esc(d.name) + (d.open ? ' · open' : '') + '</text>');
        ly += 18;
      });
      ly += 8;
      o.push('<text x="444" y="' + ly + '" class="lab" font-size="11">MOTION</text>'); ly += 18;
      (st.motion || []).slice(0, 2).forEach(function (m) {
        var c = !m.online ? "#4b5f55" : m.motion ? "#ffd23d" : "#2a8a55";
        o.push('<rect x="444" y="' + (ly - 9) + '" width="10" height="10" rx="2" fill="' + c + '"/><text x="460" y="' + ly + '" class="sm" font-size="11"' +
          (m.motion && m.online ? ' style="fill:#ffd23d"' : '') + '>' + esc(m.name) + (!m.online ? ' · offline' : m.motion ? ' · motion' : '') + '</text>');
        ly += 18;
      });
      o.push('<line x1="575" y1="452" x2="575" y2="636" stroke="#1d6b3d"/>');
      var ry = 464;
      o.push('<text x="589" y="' + ry + '" class="lab" font-size="11">PEOPLE</text>'); ry += 22;
      ["Dad", "Mom", "Julien", "Vinny"].forEach(function (n) {
        var room = "", c = COLORS[n];
        (st.people || []).forEach(function (p) { if (p.name === n) room = roomOf(p.room); });
        var pr = pres0[n], home = !pr || pr.home !== false;
        var txt = room ? room : pr ? (home ? "home" : "away") + (pr.since ? " · " + ago(pr.since, now) : "") : "—";
        o.push(room ? '<circle cx="594" cy="' + (ry - 4) + '" r="6" fill="' + c[0] + '"/>' : '<circle cx="594" cy="' + (ry - 4) + '" r="6" fill="none" stroke="' + (home ? c[0] : "#2a8a55") + '" stroke-width="2"/>');
        o.push('<text x="606" y="' + ry + '" class="sm" font-size="11">' + n + '</text><text x="606" y="' + (ry + 14) + '" class="sm" font-size="10" style="fill:#6fbf92">' + esc(txt) + '</text>');
        ry += 36;
      });
    }

    // ---- side panel ----
    if (panel) {
      o.push('<rect x="730" y="102" width="240" height="530" rx="10" fill="#041d0e" stroke="#1d6b3d"/>');
      var y = 132;
      o.push('<text x="750" y="' + y + '" class="lab" font-size="13">DOORS</text>');
      y += 22;
      (doorList.length ? doorList : [{ name: "Looking for the sensors…" }]).slice(0, 6).forEach(function (d) {
        var c = d.open == null ? "#2a8a55" : d.open ? "#ff4d4d" : "#22e07a";
        o.push('<circle cx="756" cy="' + y + '" r="6" fill="' + c + '"/><text x="770" y="' + (y + 5) + '" class="sm" font-size="13">' + esc(d.name) + '</text>');
        if (d.open != null) o.push('<text x="950" y="' + (y + 5) + '" class="sm" font-size="12" text-anchor="end" style="fill:' + (d.open ? "#ff8080" : "#8fd9b0") + '">' +
          (d.open ? "open" : "closed") + (d.bat >= 0 && d.bat <= 20 ? " · 🔋" + d.bat + "%" : "") + '</text>');
        y += 24;
      });
      y += 4; o.push('<line x1="750" y1="' + y + '" x2="950" y2="' + y + '" stroke="#1d6b3d"/>'); y += 28;
      o.push('<text x="750" y="' + y + '" class="lab" font-size="13">MOTION</text>'); y += 14;
      (st.motion || []).forEach(function (m) {
        var c = !m.online ? "#4b5f55" : m.motion ? "#ffd23d" : "#2a8a55";
        o.push('<rect x="750" y="' + y + '" width="12" height="12" rx="2" fill="' + c + '"/><text x="770" y="' + (y + 11) + '" class="sm" font-size="13">' + esc(m.name) + '</text>');
        o.push('<text x="950" y="' + (y + 11) + '" class="sm" font-size="12" text-anchor="end"' + (m.motion && m.online ? ' style="fill:#ffd23d"' : '') + '>' +
          (!m.online ? "offline" : m.motion ? "motion" : "still") + '</text>');
        y += 24;
      });
      y += 4; o.push('<line x1="750" y1="' + y + '" x2="950" y2="' + y + '" stroke="#1d6b3d"/>'); y += 28;
      o.push('<text x="750" y="' + y + '" class="lab" font-size="13">PEOPLE</text>'); y += 22;
      var pres = st.presence || {};
      ["Dad", "Mom", "Julien", "Vinny"].forEach(function (n) {
        var room = "", c = COLORS[n];
        (st.people || []).forEach(function (p) { if (p.name === n) room = roomOf(p.room); });
        var pr = pres[n], home = !pr || pr.home !== false;
        var txt = room ? room : pr ? (home ? "home" : "away") + (pr.since ? " · " + ago(pr.since, now) : "") : "—";
        o.push(room ? '<circle cx="756" cy="' + y + '" r="7" fill="' + c[0] + '"/>' : '<circle cx="756" cy="' + y + '" r="7" fill="none" stroke="' + (home ? c[0] : "#2a8a55") + '" stroke-width="2"/>');
        o.push('<text x="770" y="' + (y + 5) + '" class="sm" font-size="13">' + n + '</text><text x="950" y="' + (y + 5) + '" class="sm" font-size="12" text-anchor="end">' + esc(txt) + '</text>');
        y += 26;
      });
    }
    o.push('</svg>');
    return o.join("");
  }

  /** The side panel as plain HTML rows (the phone, where the map runs full width). */
  /** A small padlock just outside the front door: green locked, amber unlocked, nothing when the lock hasn't reported. */
  function lockBadge(lock, green) {
    if (lock !== "locked" && lock !== "unlocked") return "";
    var col = lock === "locked" ? green : "#ffb13d", x = 172, y = 590;
    return '<g transform="translate(' + x + ',' + y + ')"><rect x="-8" y="-1" width="16" height="12" rx="2" fill="' + col + '"/>' +
      '<path d="' + (lock === "locked" ? "M-5 -1V-5a5 5 0 0 1 10 0V-1" : "M-5 -1V-5a5 5 0 0 1 10 0V-8") + '" fill="none" stroke="' + col + '" stroke-width="2.2"/>' +
      '<text x="14" y="9" font-size="11" fill="' + col + '">' + (lock === "locked" ? "Locked" : "Unlocked") + '</text></g>';
  }
  houseMap.rows = function (st) {
    st = st || {};
    var now = st.now || Date.now(), out = { doors: [], motion: [], people: [] };
    (st.doors || []).forEach(function (d) { out.doors.push([d.open ? "🔴" : "🟢", d.name, (d.open ? "open" : "closed") +
      (/front/i.test(d.name) && st.lock === "locked" ? " · 🔒" : /front/i.test(d.name) && st.lock === "unlocked" ? " · 🔓" : "") +
      (d.bat >= 0 && d.bat <= 20 ? " · 🔋" + d.bat + "%" : "")]); });
    (st.motion || []).forEach(function (m) { out.motion.push([!m.online ? "⚪" : m.motion ? "🟡" : "🟢", m.name, !m.online ? "offline" : m.motion ? "motion" : "still"]); });
    var pres = st.presence || {};
    ["Dad", "Mom", "Julien", "Vinny"].forEach(function (n) {
      var room = "";
      (st.people || []).forEach(function (p) { if (p.name === n) room = roomOf(p.room); });
      var pr = pres[n], home = !pr || pr.home !== false;
      out.people.push([room ? "📍" : home ? "🏠" : "🚶", n, room || (pr ? (home ? "home" : "away") + (pr.since ? " · " + ago(pr.since, now) : "") : "—")]);
    });
    return out;
  };

  root.houseMap = houseMap;
})(typeof window !== "undefined" ? window : this);
