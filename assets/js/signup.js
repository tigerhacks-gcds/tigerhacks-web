/* TigerHacks sign-up form. Sends to the Google Apps Script in signup-config.js. */
(function () {
  "use strict";
  var form = document.getElementById("signup-form");
  if (!form) return;
  var URL = window.TH_SIGNUP_URL || "";
  var MAX = 4, START = 3;
  var list = document.getElementById("students");
  var addBtn = document.getElementById("add-student");
  var errBox = document.getElementById("form-error");
  var submitBtn = document.getElementById("submit-btn");
  var done = document.getElementById("signup-done");

  if (!URL) {
    form.hidden = true;
    document.getElementById("signup-closed").hidden = false;
    return;
  }

  function studentRow(n) {
    var li = document.createElement("li");
    li.className = "student";
    var req = n === 1 ? ' required' : '';
    var star = n === 1 ? ' <b aria-hidden="true">*</b>' : '';
    li.innerHTML =
      '<div class="student__head"><span>Student ' + n + '</span>' +
      (n > 1 ? '<button class="text-btn text-btn--quiet" type="button" data-remove>Remove</button>' : '') + '</div>' +
      '<div class="field-row field-row--student">' +
      '<label class="field"><span>Name' + star + '</span><input name="s_name" maxlength="200"' + req + '></label>' +
      '<label class="field"><span>Grade' + star + '</span><select name="s_grade"' + req + '><option value="">Pick</option><option>9</option><option>10</option><option>11</option><option>12</option><option>Other</option></select></label>' +
      '<label class="field"><span>Email' + star + '</span><input name="s_email" type="email" maxlength="200"' + req + '></label>' +
      '<label class="field"><span>Phone</span><input name="s_phone" type="tel" maxlength="40"></label>' +
      '</div>';
    return li;
  }
  function renumber() {
    var rows = list.querySelectorAll(".student");
    rows.forEach(function (li, i) { li.querySelector(".student__head span").textContent = "Student " + (i + 1); });
    addBtn.hidden = rows.length >= MAX;
  }
  function addStudent() {
    var n = list.children.length + 1;
    if (n > MAX) return;
    list.appendChild(studentRow(n));
    renumber();
  }
  for (var i = 0; i < START; i++) addStudent();
  addBtn.addEventListener("click", function () {
    addStudent();
    var last = list.lastElementChild.querySelector("input");
    if (last) last.focus();
  });
  list.addEventListener("click", function (e) {
    var b = e.target.closest("[data-remove]");
    if (!b) return;
    b.closest(".student").remove();
    renumber();
  });

  var c2 = form.querySelector('[data-chaperone="1"]');
  var addC = document.getElementById("add-chaperone");
  addC.addEventListener("click", function () {
    c2.hidden = false; addC.hidden = true;
    c2.querySelector("input").focus();
  });

  var emailRe = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
  function val(root, name) { var el = root.querySelector('[name="' + name + '"]'); return el ? el.value.trim() : ""; }
  function mark(el, bad) { el.setAttribute("aria-invalid", bad ? "true" : "false"); }
  function showError(msg, el) {
    errBox.textContent = msg; errBox.hidden = false;
    if (el) el.focus(); else errBox.scrollIntoView({ block: "center" });
  }

  function collect() {
    form.querySelectorAll("[aria-invalid]").forEach(function (el) { el.removeAttribute("aria-invalid"); });
    var data = {
      action: "register",
      school: val(form, "school"),
      team: val(form, "team"),
      chaperones: [],
      students: [],
      dietary: val(form, "dietary"),
      notes: val(form, "notes"),
      website: val(form, "website")
    };
    var problem = null;
    function need(el, ok, msg) { if (!ok && !problem) problem = { el: el, msg: msg }; if (!ok) mark(el, true); }

    need(form.school, !!data.school, "Add your school.");
    need(form.team, !!data.team, "Add a team name.");

    form.querySelectorAll("[data-chaperone]").forEach(function (row, i) {
      var c = { name: val(row, "c_name"), email: val(row, "c_email"), phone: val(row, "c_phone") };
      if (i === 0 || c.name || c.email || c.phone) {
        if (i === 0 || !row.hidden) {
          need(row.querySelector('[name="c_name"]'), !!c.name, i ? "Add the second chaperone's name, or clear that row." : "Add the chaperone's name.");
          need(row.querySelector('[name="c_email"]'), emailRe.test(c.email), "Check the chaperone's email.");
          if (i === 0) need(row.querySelector('[name="c_phone"]'), c.phone.replace(/\D/g, "").length >= 7, "Add the chaperone's phone number.");
        }
      }
      data.chaperones.push(c);
    });

    list.querySelectorAll(".student").forEach(function (li, i) {
      var s = { name: val(li, "s_name"), grade: val(li, "s_grade"), email: val(li, "s_email"), phone: val(li, "s_phone") };
      var used = s.name || s.email || s.phone || s.grade;
      if (i === 0 || used) {
        var label = "Student " + (i + 1);
        need(li.querySelector('[name="s_name"]'), !!s.name, label + " needs a name.");
        need(li.querySelector('[name="s_grade"]'), !!s.grade, label + " needs a grade.");
        need(li.querySelector('[name="s_email"]'), emailRe.test(s.email), label + " needs a valid email.");
        data.students.push(s);
      }
    });
    return { data: data, problem: problem };
  }

  form.addEventListener("submit", function (e) {
    e.preventDefault();
    errBox.hidden = true;
    var r = collect();
    if (r.problem) { showError(r.problem.msg, r.problem.el); return; }
    submitBtn.disabled = true;
    submitBtn.textContent = "Sending…";
    fetch(URL, { method: "POST", headers: { "Content-Type": "text/plain;charset=utf-8" }, body: JSON.stringify(r.data) })
      .then(function (res) { return res.json(); })
      .then(function (out) {
        if (!out.ok) throw new Error(out.error || "Something went wrong.");
        form.hidden = true;
        var n = r.data.students.length;
        document.getElementById("done-summary").textContent =
          r.data.team + " from " + r.data.school + ", " + n + (n === 1 ? " student" : " students") + ". We'll email " + r.data.chaperones[0].email + " with updates.";
        done.hidden = false;
        done.focus();
        window.scrollTo({ top: done.getBoundingClientRect().top + window.scrollY - 100 });
      })
      .catch(function (err) {
        showError((err && err.message && err.message !== "Failed to fetch" ? err.message + " " : "We couldn't send that. ") + "If it keeps happening, email tigerhacks@gcds.net.");
      })
      .then(function () { submitBtn.disabled = false; submitBtn.textContent = "Sign up my team"; });
  });

  document.getElementById("signup-again").addEventListener("click", function () {
    form.reset();
    while (list.children.length) list.lastElementChild.remove();
    for (var i = 0; i < START; i++) addStudent();
    c2.hidden = true; addC.hidden = false;
    done.hidden = true; form.hidden = false;
    form.school.focus();
  });
})();
