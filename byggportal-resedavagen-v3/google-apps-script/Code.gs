/**
 * Byggportal v3.1 — Google Apps Script Brygga (Valfritt 1-minuts-alternativ till Service Account)
 *
 * Så aktiverar du bryggan utan Google Cloud Console:
 * 1. Öppna "Byggportal Drift — Resedavägen 3" i Google Sheets.
 * 2. Klicka på Tillägg (Extensions) -> Apps Script och klistra in denna fil.
 * 3. Gå till Projektinställningar (kugghjulet) -> Skriptegenskaper (Script Properties)
 *    och lägg till: APPS_SCRIPT_SECRET = valfri-hemlig-nyckel
 * 4. Klicka på Distribuera -> Ny distribution -> Typ: Webbapp
 *    - Kör som: Jag (oscar@tatarna.se)
 *    - Vem har åtkomst: Alla (skyddas av din APPS_SCRIPT_SECRET i varje POST-anrop)
 * 5. Klistra in webbappens URL och APPS_SCRIPT_SECRET i .env.local / Vercel!
 */

const DRIFT_ID = '15fEqIatesGHdSt2Ns9CudxLTTsJur0KenfCaXDr5A34';
const EKONOMI_ID = '1Y91SWyIcGA1AyG0EVPA6b-47CeBttxplkOXDbghtTSg';
const UPLOADS_FOLDER_ID = '1kel8QhD1O4VESNQPrrOTcFR-ThC1wH-H';

function doPost(e) {
  try {
    const secret = PropertiesService.getScriptProperties().getProperty('APPS_SCRIPT_SECRET');
    const body = JSON.parse(e.postData.contents || '{}');

    if (!secret || body.secret !== secret) {
      return jsonResponse({ ok: false, error: 'Unauthorized' });
    }

    const action = body.action;

    if (action === 'readAll') {
      const drift = SpreadsheetApp.openById(DRIFT_ID);
      const result = {
        tasks: readSheetObjects(drift.getSheetByName('Tasks')),
        comments: readSheetObjects(drift.getSheetByName('Comments')),
        events: readSheetObjects(drift.getSheetByName('Calendar')),
        closures: readSheetObjects(drift.getSheetByName('RoadClosures')),
        drawings: readSheetObjects(drift.getSheetByName('Drawings')),
        photos: readSheetObjects(drift.getSheetByName('Photos')),
        siteInfo: readSheetObjects(drift.getSheetByName('SiteInfo')),
        budgetItems: [],
        ataLogs: [],
        cashflowEntries: [],
      };

      // Ekonomi-arket öppnas ENDAST när Next.js-servern har verifierat rollen 'byggherre'
      if (body.includeEconomy === true) {
        const eko = SpreadsheetApp.openById(EKONOMI_ID);
        result.budgetItems = readSheetObjects(eko.getSheetByName('Budget'), 8);
        result.ataLogs = readSheetObjects(eko.getSheetByName('ATA'));
        result.cashflowEntries = readSheetObjects(eko.getSheetByName('Cashflow'));
      }

      return jsonResponse({ ok: true, data: result });
    }

    if (action === 'appendRow') {
      const ss = SpreadsheetApp.openById(body.workbook === 'ekonomi' ? EKONOMI_ID : DRIFT_ID);
      const sheet = ss.getSheetByName(body.tab);
      sheet.appendRow(body.row);
      return jsonResponse({ ok: true });
    }

    if (action === 'updateById') {
      const ss = SpreadsheetApp.openById(body.workbook === 'ekonomi' ? EKONOMI_ID : DRIFT_ID);
      const sheet = ss.getSheetByName(body.tab);
      const values = sheet.getDataRange().getValues();
      const headers = values[0];
      for (let r = 1; r < values.length; r++) {
        if (String(values[r][0]) === String(body.id)) {
          Object.keys(body.updates || {}).forEach(function (colName) {
            const cIdx = headers.indexOf(colName);
            if (cIdx >= 0) {
              sheet.getRange(r + 1, cIdx + 1).setValue(body.updates[colName]);
            }
          });
          return jsonResponse({ ok: true });
        }
      }
      return jsonResponse({ ok: false, error: 'Row not found' });
    }

    if (action === 'deleteById') {
      const ss = SpreadsheetApp.openById(body.workbook === 'ekonomi' ? EKONOMI_ID : DRIFT_ID);
      const sheet = ss.getSheetByName(body.tab);
      const values = sheet.getDataRange().getValues();
      for (let r = values.length - 1; r >= 1; r--) {
        if (String(values[r][0]) === String(body.id)) {
          sheet.deleteRow(r + 1);
          return jsonResponse({ ok: true });
        }
      }
      return jsonResponse({ ok: false, error: 'Row not found' });
    }

    if (action === 'uploadDrawingOrPhoto') {
      const folder = DriveApp.getFolderById(UPLOADS_FOLDER_ID);
      let fileId = '';
      let fileUrl = '';

      if (body.base64Data && body.fileName) {
        const bytes = Utilities.base64Decode(body.base64Data);
        const blob = Utilities.newBlob(bytes, body.mimeType || 'application/pdf', body.fileName);
        const file = folder.createFile(blob);
        file.setSharing(DriveApp.Access.ANYONE_WITH_LINK, DriveApp.Permission.VIEW);
        fileId = file.getId();
        fileUrl = file.getUrl();
      }

      const ss = SpreadsheetApp.openById(DRIFT_ID);
      if (body.kind === 'drawing') {
        const sheet = ss.getSheetByName('Drawings');
        const values = sheet.getDataRange().getValues();
        // Arkivera automatiskt äldre revisioner med samma ritningsnummer
        for (let r = 1; r < values.length; r++) {
          if (String(values[r][1]).toUpperCase() === String(body.drawing_number).toUpperCase()) {
            sheet.getRange(r + 1, 6).setValue('arkiverad');
          }
        }
        sheet.appendRow([
          body.id,
          body.drawing_number,
          body.discipline,
          body.title,
          body.revision,
          'gallande',
          fileId,
          fileUrl,
          body.uploaded_at,
        ]);
      } else {
        const sheet = ss.getSheetByName('Photos');
        sheet.appendRow([
          body.id,
          body.checkpoint_code,
          body.title,
          body.notes || '',
          fileId,
          fileUrl,
          body.uploaded_by_name || '',
          body.uploaded_at,
        ]);
      }

      return jsonResponse({ ok: true, fileId: fileId, fileUrl: fileUrl });
    }

    return jsonResponse({ ok: false, error: 'Unknown action' });
  } catch (err) {
    return jsonResponse({ ok: false, error: String(err) });
  }
}

function readSheetObjects(sheet, maxCols) {
  if (!sheet) return [];
  const values = sheet.getDataRange().getValues();
  if (values.length <= 1) return [];
  const colLimit = maxCols || values[0].length;
  const headers = values[0].slice(0, colLimit).map(String);
  const rows = [];
  for (let r = 1; r < values.length; r++) {
    if (!values[r][0]) continue;
    const obj = {};
    for (let c = 0; c < headers.length; c++) {
      if (headers[c]) obj[headers[c]] = values[r][c];
    }
    rows.push(obj);
  }
  return rows;
}

function jsonResponse(payload) {
  return ContentService.createTextOutput(JSON.stringify(payload)).setMimeType(
    ContentService.MimeType.JSON
  );
}
