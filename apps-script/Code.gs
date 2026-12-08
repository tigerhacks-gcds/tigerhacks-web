/**
 * TigerHacks registration backend (Google Apps Script).
 *
 * Saves sign-ups from the website into the "TigerHacks 2026 Registrations"
 * Google Sheet (SHEET_ID below), and gives the organizer page the list
 * after checking the password.
 *
 * Setup (once):
 *   1. Open this script at script.google.com (or paste it into a new one).
 *   2. Run setup() once and approve the permissions.
 *   3. Project Settings > Script Properties > add ORGANIZER_PASSWORD.
 *   4. Deploy > New deployment > Web app.
 *      Execute as: Me. Who has access: Anyone.
 *   5. Put the web app URL in assets/js/signup-config.js on the site.
 */

var SHEET_ID = '1WbbH04fCy-WZOUj5k8cq1gdiEoRc96yr4x5kO-UlbnE';
var MAX_STUDENTS = 6;   // student column groups in the sheet (left at 6 so old rows line up)
var MAX_TEAM_SIZE = 4;  // most students allowed on one team
var MAIN_TAB = 'Registrations';
var BACKUP_TAB = 'Backup (do not edit)';

function book_() { return SpreadsheetApp.openById(SHEET_ID); }

function headers_() {
  var h = [
    'Submitted at', 'School', 'Team name',
    'Chaperone name', 'Chaperone email', 'Chaperone phone',
    'Second chaperone name', 'Second chaperone email', 'Second chaperone phone',
    'Number of students'
  ];
  for (var i = 1; i <= MAX_STUDENTS; i++) {
    h.push('Student ' + i + ' name', 'Student ' + i + ' grade', 'Student ' + i + ' email', 'Student ' + i + ' phone');
  }
  h.push('Dietary restrictions', 'Anything else');
  return h;
}

function setup() {
  var ss = book_();
  [MAIN_TAB, BACKUP_TAB].forEach(function (name) { tab_(ss, name); });
  var first = ss.getSheets()[0];
  if (first.getName() !== MAIN_TAB && first.getName() !== BACKUP_TAB && first.getLastRow() === 0) {
    ss.deleteSheet(first);
  }
}

function tab_(ss, name) {
  var sh = ss.getSheetByName(name) || ss.insertSheet(name);
  if (sh.getLastRow() === 0) {
    var h = headers_();
    sh.getRange(1, 1, 1, h.length).setValues([h]).setFontWeight('bold');
    sh.setFrozenRows(1);
  }
  return sh;
}

function doGet() {
  return json_({ ok: true, message: 'TigerHacks registration endpoint is running.' });
}

function doPost(e) {
  var data;
  try { data = JSON.parse(e.postData.contents); } catch (err) { return json_({ ok: false, error: 'Bad request.' }); }
  if (data.action === 'register') return register_(data);
  if (data.action === 'list') return list_(data);
  return json_({ ok: false, error: 'Unknown action.' });
}

/* ---------- Sign-ups ---------- */

function clean_(v, max) {
  v = String(v == null ? '' : v).trim().slice(0, max || 200);
  // Stop anything from being read as a spreadsheet formula.
  if (/^[=+\-@]/.test(v)) v = "'" + v;
  return v;
}

function isEmail_(v) { return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v); }

function register_(d) {
  // Honeypot: real people never fill the hidden "website" field.
  if (d.website) return json_({ ok: true });

  var school = clean_(d.school), team = clean_(d.team);
  var c1 = d.chaperones && d.chaperones[0] || {}, c2 = d.chaperones && d.chaperones[1] || {};
  var c1n = clean_(c1.name), c1e = clean_(c1.email), c1p = clean_(c1.phone, 40);
  var c2n = clean_(c2.name), c2e = clean_(c2.email), c2p = clean_(c2.phone, 40);

  if (!school || !team) return json_({ ok: false, error: 'Please fill in your school and team name.' });
  if (!c1n || !isEmail_(c1e) || !c1p) return json_({ ok: false, error: 'Please fill in the chaperone\'s name, email and phone.' });
  if (c2e && !isEmail_(c2e)) return json_({ ok: false, error: 'The second chaperone\'s email doesn\'t look right.' });

  var students = (d.students || []).map(function (s) {
    return { name: clean_(s.name), grade: clean_(s.grade, 10), email: clean_(s.email), phone: clean_(s.phone, 40) };
  }).filter(function (s) { return s.name || s.email || s.phone; });
  if (!students.length) return json_({ ok: false, error: 'Please add at least one student.' });
  if (students.length > MAX_TEAM_SIZE) return json_({ ok: false, error: 'Teams can have at most ' + MAX_TEAM_SIZE + ' students. Register a second team for the rest.' });
  for (var i = 0; i < students.length; i++) {
    var s = students[i];
    if (!s.name || !s.grade || !isEmail_(s.email)) {
      return json_({ ok: false, error: 'Student ' + (i + 1) + ' needs a name, grade and email.' });
    }
  }

  var stamp = Utilities.formatDate(new Date(), 'America/New_York', 'yyyy-MM-dd h:mm a');
  var row = [stamp, school, team, c1n, c1e, c1p, c2n, c2e, c2p, students.length];
  for (var j = 0; j < MAX_STUDENTS; j++) {
    var st = students[j] || {};
    row.push(st.name || '', st.grade || '', st.email || '', st.phone || '');
  }
  row.push(clean_(d.dietary, 1000), clean_(d.notes, 1000));

  var lock = LockService.getScriptLock();
  lock.waitLock(15000);
  try {
    var ss = book_();
    tab_(ss, MAIN_TAB).appendRow(row);
    tab_(ss, BACKUP_TAB).appendRow(row);
  } finally {
    lock.releaseLock();
  }
  return json_({ ok: true });
}

/* ---------- Organizer list ---------- */

function list_(d) {
  var real = PropertiesService.getScriptProperties().getProperty('ORGANIZER_PASSWORD');
  if (!real) return json_({ ok: false, error: 'No organizer password is set yet.' });
  if (String(d.password || '') !== real) {
    Utilities.sleep(1200);
    return json_({ ok: false, error: 'Wrong password.' });
  }
  var ss = book_();
  var sh = tab_(ss, MAIN_TAB);
  var values = sh.getDataRange().getDisplayValues();
  return json_({
    ok: true,
    headers: values[0] || headers_(),
    rows: values.slice(1),
    sheetUrl: ss.getUrl()
  });
}

function json_(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj)).setMimeType(ContentService.MimeType.JSON);
}
