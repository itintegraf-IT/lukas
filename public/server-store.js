/* ================================================================
   BOBR – přímé ukládání velkých aplikací (KPI, Tiskové stroje) na server.
   Nahrazuje dřívější zrcadlení localStorage. Data NEjdou do úložiště
   prohlížeče (žádný 5MB limit), ale drží se v paměti a ukládají na server.

   Aplikace se nemění – jen jí "podstrčíme" localStorage, který místo
   prohlížeče čte/píše do paměti a synchronizuje se serverem.

   V HTML se PŘED tímto skriptem nastaví:
     window.BOBR_APP  = "kpi";
     window.BOBR_KEYS = ["igf_"];
     window.BOBR_RESTORE_HIDE = ['...'];   // volitelně
   ================================================================ */
(function () {
  var appKey = window.BOBR_APP;
  var prefixes = window.BOBR_KEYS || [];
  if (!appKey) return;
  function inScope(k){ if(k==null) return false; for (var i=0;i<prefixes.length;i++){ if(String(k).indexOf(prefixes[i])===0) return true; } return false; }

  function syncReq(method, url, body){
    try {
      var x = new XMLHttpRequest();
      x.open(method, url, false);            // synchronně – data musí být dřív, než se aplikace spustí
      x.withCredentials = true;
      if (body != null) x.setRequestHeader("Content-Type", "application/json");
      x.send(body != null ? body : null);
      return { status: x.status, text: x.responseText };
    } catch (e) { return { status: 0, text: "" }; }
  }

  // --- ověření + práva ---
  var meR = syncReq("GET", "/api/me");
  if (meR.status !== 200) { location.replace("index.html"); throw new Error("bobr:no-auth"); }
  var me = JSON.parse(meR.text);
  var perm = (me.permissions || []).filter(function(p){ return p.app_key === appKey; })[0];
  var isAdmin = !!me.is_admin;
  var canView = isAdmin || !!perm;
  if (!canView) {
    document.documentElement.innerHTML = '<body style="font:16px system-ui;padding:24px">Nemáš přístup k této aplikaci. <a href="index.html">Zpět na panel</a></body>';
    throw new Error("bobr:no-access");
  }
  var canEdit = isAdmin || (perm && perm.role === "edit");
  window.BOBR_CAN_EDIT = canEdit;
  window.BOBR_IS_ADMIN = isAdmin;

  // skutečné úložiště prohlížeče (pro klíče mimo tuto aplikaci)
  var real = window.localStorage;

  // --- načtení dat ze serveru do paměti ---
  var mem = {};
  var dataR = syncReq("GET", "/api/data?app=" + encodeURIComponent(appKey));
  var serverData = null;
  if (dataR.status === 200) { try { serverData = JSON.parse(dataR.text).data; } catch (e) {} }

  if (serverData && typeof serverData === "object" && Object.keys(serverData).length) {
    // server má data → použij je
    for (var k in serverData) if (serverData.hasOwnProperty(k)) mem[k] = serverData[k];
  } else if (canEdit) {
    // server je prázdný → vezmi data z tohoto prohlížeče (první migrace / záchrana) a ulož je na server
    for (var i = 0; i < real.length; i++) {
      var rk = real.key(i);
      if (inScope(rk)) mem[rk] = real.getItem(rk);
    }
    if (Object.keys(mem).length) {
      var sr = syncReq("POST", "/api/save", JSON.stringify({ app: appKey, data: mem }));
      if (sr.status < 200 || sr.status >= 300) console.error("BOBR: první uložení na server selhalo, HTTP", sr.status);
    }
  }

  // --- ukládání na server (odloženě po změnách) ---
  var saveTimer = null, barApi = null;
  function setSaveState(s){ if (barApi) barApi.setSaveState(s); }
  function scheduleSave(){
    if (!canEdit) return;
    clearTimeout(saveTimer);
    saveTimer = setTimeout(function(){
      var payload = {};
      for (var k in mem) if (mem.hasOwnProperty(k)) payload[k] = mem[k];
      setSaveState("ukládám…");
      fetch("/api/save", { method:"POST", credentials:"include",
        headers:{ "Content-Type":"application/json" },
        body: JSON.stringify({ app: appKey, data: payload }) })
        .then(function(r){ if (r.ok){ setSaveState("uloženo"); } else { console.error("BOBR: uložení selhalo, HTTP", r.status); setSaveState("⚠ neuloženo ("+r.status+")"); } })
        .catch(function(e){ console.error("BOBR: uložení selhalo:", e); setSaveState("⚠ neuloženo"); });
    }, 600);
  }

  // --- podstrčený localStorage: in-scope klíče do paměti, ostatní do skutečného úložiště ---
  function memKeys(){ return Object.keys(mem); }
  function realKeysOut(){ var a=[]; for (var i=0;i<real.length;i++){ var kk=real.key(i); if(!inScope(kk)) a.push(kk); } return a; }

  var shim = {
    getItem: function(k){ return inScope(k) ? (mem.hasOwnProperty(k) ? mem[k] : null) : real.getItem(k); },
    setItem: function(k, v){ if (inScope(k)) { mem[k] = String(v); scheduleSave(); } else { real.setItem(k, v); } },
    removeItem: function(k){ if (inScope(k)) { delete mem[k]; scheduleSave(); } else { real.removeItem(k); } },
    clear: function(){ for (var k in mem) delete mem[k]; scheduleSave(); },
    key: function(i){ var ks = memKeys().concat(realKeysOut()); return i < ks.length ? ks[i] : null; }
  };
  Object.defineProperty(shim, "length", { get: function(){ return memKeys().length + realKeysOut().length; } });

  try {
    Object.defineProperty(window, "localStorage", { configurable: true, get: function(){ return shim; } });
  } catch (e) { console.error("BOBR: localStorage se nepodařilo podstrčit:", e); }

  // --- sdílený horní pruh BOBR + skrytí obnovy ze zálohy pro neadminy ---
  var rl = isAdmin ? "admin" : (canEdit ? "editace" : "náhled");
  barApi = BOBR.mountBar({ appName: window.BOBR_APP_NAME || "", role: rl });

  var ready = function(fn){ (document.readyState === "loading") ? document.addEventListener("DOMContentLoaded", fn) : fn(); };
  ready(function(){
    if (!isAdmin) {
      (window.BOBR_RESTORE_HIDE || []).forEach(function(sel){
        document.querySelectorAll(sel).forEach(function(el){ el.style.display = "none"; });
      });
    }
    // Režim náhledu: zamkni editační prvky. (Data chrání i server – uložení bez práva edit vrací 403;
    // tohle je proto, aby bylo jasné, že v náhledu editovat nejde, a nešlo to ani zkoušet.)
    if (!canEdit) {
      var st = document.createElement("style");
      st.textContent =
        "body.bobr-ro input,body.bobr-ro select,body.bobr-ro textarea," +
        "body.bobr-ro button,body.bobr-ro [contenteditable='true']" +
        "{pointer-events:none!important;opacity:.6!important;cursor:not-allowed!important}" +
        "#bobr-bar,#bobr-bar *{pointer-events:auto!important;opacity:1!important}";
      document.head.appendChild(st);
      document.body.classList.add("bobr-ro");
      var rb = document.createElement("div");
      rb.textContent = "Režim náhledu — úpravy nejsou povolené.";
      rb.style.cssText = "background:#f6e7cf;color:#7a5b12;padding:8px 14px;text-align:center;" +
        "font:600 13px/1.4 -apple-system,BlinkMacSystemFont,'Segoe UI',system-ui,sans-serif";
      var bar = document.getElementById("bobr-bar");
      if (bar && bar.parentNode) bar.parentNode.insertBefore(rb, bar.nextSibling);
      else document.body.insertBefore(rb, document.body.firstChild);
    }
  });
})();
