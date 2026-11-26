// Copy the configured file supplied in .local/google-script into the Sheet's Apps Script editor.
// Authorization and setup are performed once by the Sheet owner.
const SPREADSHEET_ID = '1KnLborNATNS_fSNv4WITgwoUrdMXBySDk5mffbdZlfw';
const TAB_NAME = 'التسجيلات';
const SYNC_URL = 'https://proglobal-solutions.com/api/sheet-sync.php';
const SYNC_KEY = 'REPLACE_WITH_PRIVATE_SYNC_KEY';

function setup() {
  const sheet = SpreadsheetApp.openById(SPREADSHEET_ID).getSheetByName(TAB_NAME);
  if (!sheet) throw new Error('Registration sheet is missing.');
  syncRegistrations();
  if (!ScriptApp.getProjectTriggers().some(trigger => trigger.getHandlerFunction() === 'syncRegistrations')) {
    ScriptApp.newTrigger('syncRegistrations').timeBased().everyMinutes(1).create();
  }
}

function syncRegistrations() {
  const lock = LockService.getScriptLock();
  if (!lock.tryLock(20000)) return;
  try {
    const sheet = SpreadsheetApp.openById(SPREADSHEET_ID).getSheetByName(TAB_NAME);
    if (!sheet) throw new Error('Registration sheet is missing.');
    const pending = callServer_({action: 'pending'});
    const records = pending.registrations;
    if (!Array.isArray(records)) throw new Error('Invalid registration response.');
    if (!records.length) return;
    const lastRow = sheet.getLastRow();
    const existing = new Set(lastRow > 1 ? sheet.getRange(2, 1, lastRow - 1, 1).getValues().flat().map(String) : []);
    const rows = [];
    const ids = [];
    records.forEach(record => {
      if (!record || typeof record.id !== 'string' || !record.data) throw new Error('Invalid registration.');
      ids.push(record.id);
      if (existing.has(record.id)) return;
      existing.add(record.id);
      const data = record.data;
      const experiences = {beginner:'مبتدئ',intermediate:'متوسط',advanced:'متقدم',professional:'محترف'};
      const interests = {int_robot:'روبوت التداول',int_indicator:'المؤشر الاحترافي',int_toby:'روبوت توبي',int_smc:'دورة SMC',int_liquidity:'تحليل السيولة'};
      rows.push([
        safeText_(record.id), new Date(record.created_at), safeText_(data.name),
        safeText_(data.email), safeText_(data.phone), safeText_(data.country),
        safeText_(experiences[data.experience] || ''),
        safeText_((data.interests || []).map(value => interests[value] || value).join('، ')),
        safeText_(data.language), safeText_('https://proglobal-solutions.com' + data.source),
      ]);
    });
    if (rows.length) {
      const first = sheet.getLastRow() + 1;
      const required = first + rows.length - 1;
      if (required > sheet.getMaxRows()) sheet.insertRowsAfter(sheet.getMaxRows(), required - sheet.getMaxRows());
      const range = sheet.getRange(first, 1, rows.length, 10);
      range.setNumberFormat('@');
      range.setValues(rows);
      sheet.getRange(first, 2, rows.length, 1).setNumberFormat('yyyy-mm-dd hh:mm:ss');
      SpreadsheetApp.flush();
    }
    // Retrying after an acknowledgment failure finds existing IDs and never inserts duplicates.
    callServer_({action:'ack', ids:ids});
  } finally {
    lock.releaseLock();
  }
}

function callServer_(data) {
  const payload = JSON.stringify(Object.assign({}, data, {timestamp:Math.floor(Date.now() / 1000)}));
  const signature = Utilities.computeHmacSha256Signature(payload, SYNC_KEY, Utilities.Charset.UTF_8)
    .map(byte => ('0' + ((byte + 256) % 256).toString(16)).slice(-2)).join('');
  const response = UrlFetchApp.fetch(SYNC_URL, {
    method:'post', contentType:'application/json', payload:payload,
    headers:{'X-ProGlobal-Signature':signature}, muteHttpExceptions:true,
    followRedirects:false,
  });
  if (response.getResponseCode() !== 200) throw new Error('Registration synchronization failed: ' + response.getResponseCode());
  const result = JSON.parse(response.getContentText());
  if (result.ok !== true) throw new Error('Registration synchronization was not confirmed.');
  return result;
}

function safeText_(value) {
  const text = String(value == null ? '' : value);
  return /^[=+@-]/.test(text) ? "'" + text : text;
}
