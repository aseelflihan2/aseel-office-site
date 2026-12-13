/**
 * Aseel office site - Apps Script web app (source copy).
 *
 * This is a cleaned copy of a working private web app: an owner-only page that
 * reads a Google Sheet and shows the current state of a small task operation
 * (who leads, which experts are involved, what is queued, and each status with
 * the time it was last verified).
 *
 * Before you can run it you must:
 *   1. Create a spreadsheet with the two tabs described in README.md.
 *   2. Put its ID in SHEET_ID below.
 *   3. Put the owner's Google address in OWNER_EMAIL below.
 *   4. Deploy as a web app: Execute as "Me", access "Only myself".
 */

var SHEET_ID = 'PUT_YOUR_SPREADSHEET_ID_HERE';
var OWNER_EMAIL = 'owner@example.com';

// Experts shown in the room. `account` is free text for the owner's own notes.
var TEAM = [
  { id: 'gemini', name: 'جيمناي', role: 'القائد والحكم', group: 'القائد', account: '' },
  { id: 'claude', name: 'كلود', role: 'المساعد الأول: الدقة والالتزام', group: 'المساعدون', account: '' },
  { id: 'chatgpt', name: 'تشات جيبتي', role: 'المساعد الثاني: الجودة والنتيجة', group: 'المساعدون', account: '' },
  { id: 'muse', name: 'ماوس', role: 'المدقق', group: 'فريق التنفيذ', account: '' }
];

var INSTRUCTIONS = [
  'ثماني مراحل، وبين كل مرحلتين بوابة لا تُعبر إلا بموافقة المالك.',
  'لا نشر ولا إنتاج قبل كلمة «انشر»، و«جيد» على تصميم ليست موافقة نشر.',
  'لا شيء من بيانات العمل يظهر لغير صاحب الحساب.'
];

// ---------------------------------------------------------------- access ---

function ownerOk_() {
  var email = '';
  try { email = Session.getActiveUser().getEmail() || ''; } catch (err) { email = ''; }
  return email.trim().toLowerCase() === String(OWNER_EMAIL).trim().toLowerCase();
}

function doGet(e) {
  var action = e && e.parameter ? e.parameter.action : '';
  if (action === 'state') {
    if (!ownerOk_()) return json_({ ok: false, error: 'unauthorized' });
    return json_(state_());
  }
  if (!ownerOk_()) {
    return HtmlService.createHtmlOutput('<p dir="rtl" style="font-family:sans-serif">هذه الصفحة لصاحب الحساب وحده.</p>');
  }
  return HtmlService.createHtmlOutputFromFile('office')
    .setTitle('خط عمل أسيل')
    .addMetaTag('viewport', 'width=device-width, initial-scale=1');
}

// ----------------------------------------------------------- sheet helpers ---

function json_(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj))
    .setMimeType(ContentService.MimeType.JSON);
}

function sheet_(name) {
  return SpreadsheetApp.openById(SHEET_ID).getSheetByName(name);
}

function rows_(name) {
  var sh = sheet_(name);
  var values = sh.getDataRange().getValues();
  if (values.length < 2) return [];
  var head = values[0].map(function (h) { return String(h).trim().toLowerCase(); });
  var out = [];
  for (var i = 1; i < values.length; i++) {
    var row = values[i];
    if (String(row.join('')).trim() === '') continue;
    var obj = {};
    for (var j = 0; j < head.length; j++) obj[head[j]] = row[j];
    out.push(obj);
  }
  return out;
}

function iso_(v) {
  if (!v) return '';
  if (v instanceof Date) return v.toISOString();
  var d = new Date(v);
  return isNaN(d.getTime()) ? '' : d.toISOString();
}

function newId_() {
  return 'r' + new Date().getTime().toString(36) + Math.random().toString(36).slice(2, 7);
}

function append_(author, text, kind, extra) {
  var sh = sheet_('Chat');
  var head = sh.getDataRange().getValues()[0].map(function (h) { return String(h).trim().toLowerCase(); });
  var id = newId_();
  var values = {
    time: new Date(),
    msg_id: id,
    author: author,
    author_source: (extra && extra.source) || '',
    text: text,
    kind: kind || 'message',
    reply_to: (extra && extra.replyTo) || '',
    expert_id: (extra && extra.expertId) || '',
    account: (extra && extra.account) || ''
  };
  sh.appendRow(head.map(function (h) { return values[h] === undefined ? '' : values[h]; }));
  return id;
}

function findAttempt_(key) {
  if (!key) return '';
  var rows = rows_('Chat');
  for (var i = 0; i < rows.length; i++) {
    if (String(rows[i].msg_id || '') === String(key)) return String(rows[i].msg_id);
  }
  return '';
}

// ------------------------------------------------------------- read model ---

function state_() {
  var chat = rows_('Chat').map(function (r) {
    return {
      id: String(r.msg_id || (String(r.time) + '|' + String(r.author))),
      source: String(r.author_source || ''),
      at: iso_(r.time),
      author: String(r.author || ''),
      text: String(r.text || ''),
      kind: String(r.kind || 'message'),
      replyTo: String(r.reply_to || ''),
      expertId: String(r.expert_id || ''),
      account: String(r.account || '')
    };
  });
  var notes = chat.filter(function (m) { return m.kind === 'note'; });
  var durable = chat.filter(function (m) { return m.kind === 'instruction'; })
    .map(function (m) { return { id: m.id, at: m.at, text: m.text }; });
  var log = chat.filter(function (m) { return m.kind === 'log' || m.kind === 'relay-sent' || m.kind === 'relay-failed'; });
  var st = rows_('State');
  var t = st[0] || {};
  return {
    ok: true,
    serverTime: new Date().toISOString(),
    task: {
      id: String(t.task_id || ''),
      title: String(t.title || ''),
      channel: String(t.channel || ''),
      platform: String(t.platform || ''),
      stage: Number(t.stage || 0),
      stageName: String(t.stage_name || ''),
      status: String(t.status || ''),
      waitingOn: String(t.waiting_on || ''),
      lastUpdate: iso_(t.last_update)
    },
    chat: [],
    chatEnabled: false,
    chatNotice: 'المحادثة الجديدة غير مفعّلة مؤقتاً: لا تُحفظ رسائل جديدة ولا تُرسل. التعليمات الدائمة تعمل.',
    notes: notes.map(function (n) { return { id: n.id, at: n.at, text: n.text }; }),
    durable: durable,
    log: log.map(function (l) { return { id: l.id, at: l.at, kind: 'سجل', text: l.text }; }),
    instructions: INSTRUCTIONS.map(function (text, i) { return { id: 'ins-' + i, at: '', text: text }; }),
    team: TEAM,
    relay: { lastCheck: iso_(t.relay_last_check), note: String(t.relay_last_check_note || '') },
    counts: { notes: notes.length, log: log.length }
  };
}

function getState() {
  if (!ownerOk_()) throw new Error('unauthorized');
  return state_();
}

/**
 * Everything the office page draws. One read, no polling: the page calls this
 * once when it opens, and again only when the owner reloads.
 */
function getOfficeState() {
  if (!ownerOk_()) throw new Error('unauthorized');
  var rows = rows_('Chat');
  var st = rows_('State');
  var t = st[0] || {};

  var log = [];
  var expertLast = {};
  for (var i = 0; i < rows.length; i++) {
    var r = rows[i];
    var kind = String(r.kind || '');
    var at = iso_(r.time);
    var eid = String(r.expert_id || '');
    var ms = at ? new Date(at).getTime() : 0;
    if ((kind === 'relay-sent' || kind === 'relay-failed') && eid) {
      if (!expertLast[eid] || ms > expertLast[eid].ms) {
        expertLast[eid] = { ms: ms, at: at, ok: kind === 'relay-sent' };
      }
    }
    if (kind === 'log' || kind === 'relay-sent' || kind === 'relay-failed' ||
        kind === 'instruction' || kind === 'note') {
      log.push({ at: at, ms: ms, kind: kind, text: String(r.text || ''), expertId: eid });
    }
  }
  log.sort(function (a, b) { return b.ms - a.ms; });

  var experts = TEAM.map(function (e) {
    var L = expertLast[e.id] || null;
    return {
      id: e.id, name: e.name, role: e.role, group: e.group,
      account: String(e.account || ''), optional: !!e.optional,
      lastAt: L ? L.at : '', lastOk: L ? L.ok : null
    };
  });

  var labels = { log: 'منفّذ', 'relay-sent': 'منفّذ', 'relay-failed': 'فشل', instruction: 'تعليمات', note: 'ملاحظة' };
  var metas = {
    log: 'سجل تنفيذ', 'relay-sent': 'إرسال إلى خبير', 'relay-failed': 'فشل إرسال',
    instruction: 'تعليمات دائمة', note: 'ملاحظة'
  };
  var statuses = { log: 'done', 'relay-sent': 'done', 'relay-failed': 'failed', instruction: 'durable', note: 'durable' };

  var queue = [];
  var waiting = String(t.waiting_on || '').trim();
  if (waiting) {
    queue.push({
      status: 'waiting', statusLabel: 'بانتظار', title: 'بانتظار: ' + waiting,
      meta: 'حقل الانتظار في ورقة الحالة', at: iso_(t.last_update)
    });
  }
  for (var j = 0; j < log.length && j < 8; j++) {
    var L2 = log[j];
    queue.push({
      status: statuses[L2.kind] || 'done',
      statusLabel: labels[L2.kind] || 'سجل',
      title: L2.text.slice(0, 140),
      meta: metas[L2.kind] || 'سجل',
      at: L2.at
    });
  }

  return {
    serverTime: new Date().toISOString(),
    task: {
      title: String(t.title || ''), status: String(t.status || ''),
      stage: Number(t.stage || 0), stageName: String(t.stage_name || ''),
      waitingOn: waiting, lastUpdate: iso_(t.last_update),
      channel: String(t.channel || ''), platform: String(t.platform || '')
    },
    relay: { lastCheck: iso_(t.relay_last_check), note: String(t.relay_last_check_note || '') },
    experts: experts,
    queue: queue,
    counts: { log: log.length, rows: rows.length },
    instructions: INSTRUCTIONS,
    chatEnabled: false,
    chatNotice: 'المحادثة المؤقتة غير مفعّلة: لا تُحفظ رسائل ولا تُرسل حتى تفتحها بنفسك.'
  };
}

// ------------------------------------------------------------ write model ---

/**
 * The temporary chat is deliberately disabled. The page cannot record a
 * message, and this function refuses even if the page is tampered with.
 */
function sendChat(text, clientId) {
  if (!ownerOk_()) throw new Error('unauthorized');
  throw new Error('chat-disabled');
}

function sendChatLegacy_(text, clientId) {
  if (!ownerOk_()) throw new Error('unauthorized');
  var t = String(text || '').trim();
  if (!t) throw new Error('empty');
  var key = String(clientId || '');
  var lock = LockService.getScriptLock();
  lock.waitLock(20000);
  try {
    var existing = findAttempt_(key);
    if (existing) return { ok: true, id: existing, duplicate: true };
    return { ok: true, id: append_('owner', t, 'message', { source: 'owner', clientId: key }) };
  } finally {
    lock.releaseLock();
  }
}

function sendInstruction(text) {
  if (!ownerOk_()) throw new Error('unauthorized');
  var t = String(text || '').trim();
  if (!t) throw new Error('empty');
  return { ok: true, id: append_('owner', t, 'instruction', { source: 'owner' }) };
}

function addNote(text) {
  if (!ownerOk_()) throw new Error('unauthorized');
  var t = String(text || '').trim();
  if (!t) throw new Error('empty');
  return { ok: true, id: append_('owner', t, 'note', { source: 'owner' }) };
}

function addLog(text) {
  if (!ownerOk_()) throw new Error('unauthorized');
  var t = String(text || '').trim();
  if (!t) throw new Error('empty');
  return { ok: true, id: append_('owner', t, 'log', { source: 'owner' }) };
}
