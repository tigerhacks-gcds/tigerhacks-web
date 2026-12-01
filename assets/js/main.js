/* TigerHacks — site interactions. No dependencies. */
(function () {
  "use strict";

  var doc = document.documentElement;
  var body = document.body;

  function $(sel, root) { return (root || document).querySelector(sel); }
  function $$(sel, root) { return Array.prototype.slice.call((root || document).querySelectorAll(sel)); }

  /* ---------- Header state ---------- */
  var header = $(".site-header");
  if (header) {
    var onScroll = function () { header.classList.toggle("is-scrolled", window.scrollY > 24); };
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
  }

  /* ---------- Mobile menu ---------- */
  var toggle = $(".menu-toggle");
  var menu = $("#mobile-menu");
  if (toggle && menu) {
    var setMenu = function (open) {
      body.classList.toggle("menu-open", open);
      toggle.setAttribute("aria-expanded", String(open));
      toggle.setAttribute("aria-label", open ? "Close menu" : "Open menu");
      menu.setAttribute("aria-hidden", String(!open));
      if (open) { var first = $("a", menu); if (first) first.focus({ preventScroll: true }); }
    };
    toggle.addEventListener("click", function () { setMenu(!body.classList.contains("menu-open")); });
    document.addEventListener("keydown", function (e) {
      if (e.key === "Escape" && body.classList.contains("menu-open")) { setMenu(false); toggle.focus(); }
    });
    $$("a", menu).forEach(function (a) { a.addEventListener("click", function () { setMenu(false); }); });
    window.addEventListener("resize", function () { if (window.innerWidth >= 960) setMenu(false); });
  }

  /* ---------- Lightbox ---------- */
  var gallery = $(".gallery");
  var box = $("#lightbox");
  if (gallery && box && typeof box.showModal === "function") {
    var links = $$("a.exhibit", gallery);
    var img = $("img", box);
    var cap = $("figcaption", box);
    var index = 0;
    var show = function (i) {
      index = (i + links.length) % links.length;
      var a = links[index];
      img.src = a.getAttribute("href");
      img.alt = $("img", a).alt;
      cap.textContent = ($(".exhibit__tag", a) ? $(".exhibit__tag", a).textContent : "") + "   (" + (index + 1) + " of " + links.length + ")";
    };
    links.forEach(function (a, i) {
      a.addEventListener("click", function (e) {
        e.preventDefault();
        show(i);
        box.showModal();
      });
    });
    $(".lightbox__close", box).addEventListener("click", function () { box.close(); });
    $(".lightbox__prev", box).addEventListener("click", function () { show(index - 1); });
    $(".lightbox__next", box).addEventListener("click", function () { show(index + 1); });
    box.addEventListener("click", function (e) { if (e.target === box || e.target.tagName === "FIGURE") box.close(); });
    box.addEventListener("keydown", function (e) {
      if (e.key === "ArrowLeft") show(index - 1);
      if (e.key === "ArrowRight") show(index + 1);
    });
    var touchX = null;
    box.addEventListener("touchstart", function (e) { touchX = e.touches[0].clientX; }, { passive: true });
    box.addEventListener("touchend", function (e) {
      if (touchX === null) return;
      var dx = e.changedTouches[0].clientX - touchX;
      if (Math.abs(dx) > 50) show(index + (dx < 0 ? 1 : -1));
      touchX = null;
    });
  }

  /* ---------- Results: year tabs ---------- */
  var tablist = $("[role=tablist]");
  if (tablist) {
    var tabs = $$("[role=tab]", tablist);
    var pill = $(".tabs__pill", tablist);
    var movePill = function (tab) {
      if (!pill) return;
      pill.style.width = tab.offsetWidth + "px";
      pill.style.transform = "translateX(" + tab.offsetLeft + "px)";
    };
    var select = function (tab, focus) {
      tabs.forEach(function (t) {
        var on = t === tab;
        t.setAttribute("aria-selected", String(on));
        t.tabIndex = on ? 0 : -1;
        var panel = document.getElementById(t.getAttribute("aria-controls"));
        if (panel) panel.hidden = !on;
      });
      movePill(tab);
      if (focus) tab.focus();
      if (history.replaceState) history.replaceState(null, "", "#" + tab.getAttribute("data-year"));
    };
    tabs.forEach(function (tab, i) {
      tab.addEventListener("click", function () { select(tab); });
      tab.addEventListener("keydown", function (e) {
        var n = null;
        if (e.key === "ArrowRight") n = tabs[(i + 1) % tabs.length];
        if (e.key === "ArrowLeft") n = tabs[(i - 1 + tabs.length) % tabs.length];
        if (e.key === "Home") n = tabs[0];
        if (e.key === "End") n = tabs[tabs.length - 1];
        if (n) { e.preventDefault(); select(n, true); }
      });
    });
    var initial = tabs.filter(function (t) { return "#" + t.getAttribute("data-year") === location.hash; })[0] || tabs[0];
    select(initial);
    window.addEventListener("resize", function () { movePill(tabs.filter(function (t) { return t.getAttribute("aria-selected") === "true"; })[0]); });
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(function () { movePill(tabs.filter(function (t) { return t.getAttribute("aria-selected") === "true"; })[0]); });
  }

  /* ---------- Results: search ---------- */
  var search = $("#results-search");
  if (search) {
    var rows = $$(".results-table tbody tr");
    rows.forEach(function (row) {
      $$("td", row).forEach(function (td) { td.setAttribute("data-text", td.textContent); });
    });
    var escapeHtml = function (s) { return s.replace(/[&<>"]/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]; }); };
    var status = $("#results-status");
    search.addEventListener("input", function () {
      var q = search.value.trim().toLowerCase();
      var counts = {};
      rows.forEach(function (row) {
        var panel = row.closest(".year-panel").id;
        var hit = !q || row.textContent.toLowerCase().indexOf(q) !== -1;
        row.hidden = !hit;
        if (hit) counts[panel] = (counts[panel] || 0) + 1;
        $$("td", row).forEach(function (td) {
          var t = td.getAttribute("data-text");
          if (!q) { td.textContent = t; return; }
          var idx = t.toLowerCase().indexOf(q);
          td.innerHTML = idx === -1 ? escapeHtml(t) : escapeHtml(t.slice(0, idx)) + "<mark>" + escapeHtml(t.slice(idx, idx + q.length)) + "</mark>" + escapeHtml(t.slice(idx + q.length));
        });
      });
      $$(".year-panel").forEach(function (panel) {
        var empty = $(".no-match", panel);
        if (empty) empty.hidden = !q || !!counts[panel.id];
      });
      if (status) {
        if (!q) status.textContent = "";
        else {
          var parts = $$("[role=tab]").map(function (t) { return t.getAttribute("data-year") + ": " + (counts["year-" + t.getAttribute("data-year")] || 0); });
          status.textContent = "Matches by year — " + parts.join(" · ");
        }
      }
    });
  }

  /* ---------- Problems: lazy-load PDF previews ---------- */
  $$("details[data-pdf]").forEach(function (d) {
    d.addEventListener("toggle", function () {
      if (!d.open || $("iframe", d)) return;
      var wrap = document.createElement("div");
      wrap.className = "pdf-frame";
      var frame = document.createElement("iframe");
      frame.src = d.getAttribute("data-pdf");
      frame.title = d.getAttribute("data-title") || "Problem set preview";
      frame.loading = "lazy";
      wrap.appendChild(frame);
      d.appendChild(wrap);
    });
  });

  /* ---------- Footer year ---------- */
  $$("[data-year-now]").forEach(function (el) { el.textContent = new Date().getFullYear(); });
})();
