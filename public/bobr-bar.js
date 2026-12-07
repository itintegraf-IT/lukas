/* ================================================================
   BOBR – sdílený horní pruh pro všechny aplikace.
   Je v NORMÁLNÍM TOKU stránky (ne plovoucí), vložený jako první prvek
   <body>, takže aplikaci posune o svou výšku dolů a nic nepřekrývá.
   Při odrolování zmizí a případná přilepená hlavička aplikace se
   přilepí k hornímu okraji jako obvykle.

   Použití:
     var bar = BOBR.mountBar({ appName:"KPI", role:"editace" });
     bar.setSaveState("uloženo");   // volitelné (jen aplikace ukládající na server)
   ================================================================ */
(function () {
  window.BOBR = window.BOBR || {};

  BOBR.mountBar = function (opts) {
    opts = opts || {};
    var appName = opts.appName || "";
    var role = opts.role || "";

    var bar = document.createElement("div");
    bar.id = "bobr-bar";
    bar.style.cssText =
      "box-sizing:border-box;display:flex;align-items:center;justify-content:space-between;" +
      "gap:12px;width:100%;height:42px;padding:0 14px;background:#15171b;color:#e8eaef;" +
      "border-bottom:1px solid #2b2f38;font:13px/1 -apple-system,BlinkMacSystemFont,'Segoe UI',system-ui,sans-serif;" +
      "position:relative;z-index:2147483646";

    var roleHtml = role
      ? '<span style="font:700 10px/1 ui-monospace,monospace;letter-spacing:.12em;text-transform:uppercase;' +
        'color:#9aa1ae;border:1px solid #323743;border-radius:5px;padding:4px 7px">' + role + "</span>"
      : "";

    bar.innerHTML =
      '<div style="display:flex;align-items:center;gap:12px;min-width:0">' +
        '<a href="index.html" style="display:inline-flex;align-items:center;gap:6px;text-decoration:none;' +
          'color:#e8eaef;font-weight:600;white-space:nowrap">&larr;&nbsp;BOBR</a>' +
        (appName ? '<span style="color:#9aa1ae;overflow:hidden;text-overflow:ellipsis;white-space:nowrap">' + appName + "</span>" : "") +
      "</div>" +
      '<div style="display:flex;align-items:center;gap:10px;flex:0 0 auto">' +
        '<span id="bobr-save" style="font-size:12px;color:#5dcaa5"></span>' +
        roleHtml +
        '<button id="bobr-logout" style="background:transparent;border:1px solid #323743;color:#9aa1ae;' +
          'border-radius:6px;padding:6px 11px;cursor:pointer;font:13px system-ui">Odhlásit</button>' +
      "</div>";

    var mount = function () {
      document.body.insertBefore(bar, document.body.firstChild);
      document.getElementById("bobr-logout").onclick = function () {
        fetch("/api/logout", { method: "POST", credentials: "include" })
          .catch(function () {})
          .then(function () { location.replace("index.html"); });
      };
    };
    (document.readyState === "loading")
      ? document.addEventListener("DOMContentLoaded", mount)
      : mount();

    return {
      el: bar,
      setSaveState: function (s) {
        var el = document.getElementById("bobr-save");
        if (!el) return;
        el.textContent = s || "";
        el.style.color = (String(s).indexOf("neuloženo") >= 0) ? "#ff6b6b" : "#5dcaa5";
      }
    };
  };
})();
