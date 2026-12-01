/* TigerHacks organizer page: log in, see sign-ups, download CSV. */
(function () {
  "use strict";
  var URL = window.TH_SIGNUP_URL || "";
  var loginForm = document.getElementById("login-form");
  if (!loginForm) return;
  var loginErr = document.getElementById("login-error");
  var loginBtn = document.getElementById("login-btn");
  var roster = document.getElementById("roster");
  var teamsEl = document.getElementById("teams");
  var search = document.getElementById("roster-search");
  var KEY = "th-organizer";
  var state = { password: "", headers: [], rows: [] };

  function store(v) { try { v ? sessionStorage.setItem(KEY, v) : sessionStorage.removeItem(KEY); } catch (e) {} }
  function stored() { try { return sessionStorage.getItem(KEY) || ""; } catch (e) { return ""; } }
  function esc(s) { return String(s).replace(/[&<>"']/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]; }); }

  function fetchList(password) {
    if (!URL) return Promise.reject(new Error("The sign-up backend isn't connected yet."));
    return fetch(URL, { method: "POST", headers: { "Content-Type": "text/plain;charset=utf-8" }, body: JSON.stringify({ action: "list", password: password }) })
      .then(function (r) { return r.json(); })
      .then(function (out) { if (!out.ok) throw new Error(out.error || "Couldn't load sign-ups."); return out; });
  }

  function col(name) { return state.headers.indexOf(name); }
  function get(row, name) { var i = col(name); return i < 0 ? "" : (row[i] || ""); }

  function render() {
    var q = search.value.trim().toLowerCase();
    var shown = 0, students = 0;
    var html = state.rows.map(function (row, idx) {
      if (q && row.join(" ").toLowerCase().indexOf(q) === -1) return "";
      shown++;
      var n = parseInt(get(row, "Number of students"), 10) || 0;
      students += n;
      var kids = "";
      for (var i = 1; i <= 6; i++) {
        var nm = get(row, "Student " + i + " name");
        if (!nm) continue;
        kids += "<tr><td>" + esc(nm) + "</td><td>" + esc(get(row, "Student " + i + " grade")) + "</td><td>" + esc(get(row, "Student " + i + " email")) + "</td><td>" + esc(get(row, "Student " + i + " phone")) + "</td></tr>";
      }
      var chap = "<li>" + esc(get(row, "Chaperone name")) + " · " + esc(get(row, "Chaperone email")) + " · " + esc(get(row, "Chaperone phone")) + "</li>";
      if (get(row, "Second chaperone name") || get(row, "Second chaperone email")) {
        chap += "<li>" + esc(get(row, "Second chaperone name")) + " · " + esc(get(row, "Second chaperone email")) + " · " + esc(get(row, "Second chaperone phone")) + "</li>";
      }
      var diet = get(row, "Dietary restrictions"), notes = get(row, "Anything else");
      return '<article class="team-card">' +
        '<header><div><h2>' + esc(get(row, "Team name")) + '</h2><p>' + esc(get(row, "School")) + '</p></div><span class="team-card__n">#' + (idx + 1) + ' · ' + esc(get(row, "Submitted at")) + '</span></header>' +
        '<h3>Chaperones</h3><ul class="chaps">' + chap + '</ul>' +
        '<h3>Students (' + n + ')</h3><div class="table-wrap"><table class="results-table"><thead><tr><th>Name</th><th>Grade</th><th>Email</th><th>Phone</th></tr></thead><tbody>' + kids + '</tbody></table></div>' +
        (diet ? '<p class="team-card__note"><strong>Dietary:</strong> ' + esc(diet) + '</p>' : '') +
        (notes ? '<p class="team-card__note"><strong>Notes:</strong> ' + esc(notes) + '</p>' : '') +
        '</article>';
    }).join("");
    teamsEl.innerHTML = html;
    document.getElementById("roster-empty").hidden = state.rows.length > 0;
    var total = state.rows.length;
    document.getElementById("roster-count").textContent = q
      ? shown + " of " + total + " teams match"
      : total + (total === 1 ? " team" : " teams") + ", " + students + (students === 1 ? " student" : " students");
  }

  function show(out) {
    state.headers = out.headers || [];
    state.rows = out.rows || [];
    var link = document.getElementById("sheet-link");
    if (out.sheetUrl) { link.href = out.sheetUrl; link.hidden = false; }
    loginForm.hidden = true;
    roster.hidden = false;
    render();
  }

  function login(password) {
    loginErr.hidden = true;
    loginBtn.disabled = true; loginBtn.textContent = "Checking…";
    return fetchList(password).then(function (out) {
      state.password = password; store(password); show(out);
    }).catch(function (err) {
      store("");
      loginErr.textContent = err.message === "Failed to fetch" ? "Couldn't reach the sign-up sheet. Try again." : err.message;
      loginErr.hidden = false;
      loginForm.hidden = false; roster.hidden = true;
    }).then(function () { loginBtn.disabled = false; loginBtn.textContent = "Log in"; });
  }

  loginForm.addEventListener("submit", function (e) {
    e.preventDefault();
    var pw = loginForm.password.value;
    if (pw) login(pw);
  });
  search.addEventListener("input", render);
  document.getElementById("refresh-btn").addEventListener("click", function () { login(state.password); });
  document.getElementById("logout-btn").addEventListener("click", function () {
    state = { password: "", headers: [], rows: [] }; store("");
    teamsEl.innerHTML = ""; roster.hidden = true; loginForm.hidden = false;
    loginForm.reset(); loginForm.password.focus();
  });

  document.getElementById("csv-btn").addEventListener("click", function () {
    function cell(v) { v = String(v == null ? "" : v); return /[",\n\r]/.test(v) ? '"' + v.replace(/"/g, '""') + '"' : v; }
    var lines = [state.headers].concat(state.rows).map(function (r) { return r.map(cell).join(","); });
    var blob = new Blob(["﻿" + lines.join("\r\n")], { type: "text/csv;charset=utf-8" });
    var a = document.createElement("a");
    a.href = window.URL.createObjectURL(blob);
    a.download = "tigerhacks-signups-" + new Date().toISOString().slice(0, 10) + ".csv";
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(function () { window.URL.revokeObjectURL(a.href); }, 1000);
  });

  var saved = stored();
  if (saved) login(saved);
})();
