import crypto from 'node:crypto';
import {
  VELAMSUND_ROAD_CLOSURES_SEED,
  VELAMSUND_SITE_INFO_SEED,
} from '@/lib/velamsund-seed';
import type {
  AtaLog,
  BudgetItem,
  CalendarEvent,
  CashflowEntry,
  Drawing,
  InitialPortalPayload,
  InspectionPhoto,
  RoadClosure,
  SiteInfoItem,
  Task,
  TaskComment,
  UserRole,
} from '@/types/portal';

export const DEFAULT_DRIFT_ID = '15fEqIatesGHdSt2Ns9CudxLTTsJur0KenfCaXDr5A34';
export const DEFAULT_EKONOMI_ID = '1Y91SWyIcGA1AyG0EVPA6b-47CeBttxplkOXDbghtTSg';
export const DEFAULT_DRIVE_FOLDER_ID = '1kel8QhD1O4VESNQPrrOTcFR-ThC1wH-H';

export function isBackendConnected(): boolean {
  const hasWebhook = Boolean(
    process.env.APPS_SCRIPT_WEBHOOK_URL && process.env.APPS_SCRIPT_SECRET
  );
  const hasServiceAccount = Boolean(
    process.env.GOOGLE_SERVICE_ACCOUNT_EMAIL && process.env.GOOGLE_PRIVATE_KEY
  );
  return hasWebhook || hasServiceAccount;
}

/**
 * Hämtar all portaldata från Google Sheets med strikt server-side RBAC:
 * - Ekonomi-arket läses ALDRIG om role !== 'byggherre'.
 * - Arkiverade ritningar filtreras bort på servern om role === 'entreprenor'.
 */
export async function fetchPortalState(
  role: UserRole,
  userName: string
): Promise<InitialPortalPayload> {
  const includeEconomy = role === 'byggherre';

  if (process.env.APPS_SCRIPT_WEBHOOK_URL && process.env.APPS_SCRIPT_SECRET) {
    const res = await fetch(process.env.APPS_SCRIPT_WEBHOOK_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        secret: process.env.APPS_SCRIPT_SECRET,
        action: 'readAll',
        includeEconomy,
      }),
      cache: 'no-store',
    });
    const json = await res.json();
    if (!json.ok) {
      throw new Error(json.error || 'Kunde inte läsa från Google Sheets Apps Script-bryggan.');
    }
    return normalizePayload(json.data, role, userName, true);
  }

  if (process.env.GOOGLE_SERVICE_ACCOUNT_EMAIL && process.env.GOOGLE_PRIVATE_KEY) {
    const token = await getServiceAccountAccessToken();
    const driftId = process.env.DRIFT_SPREADSHEET_ID || DEFAULT_DRIFT_ID;
    const ekoId = process.env.EKONOMI_SPREADSHEET_ID || DEFAULT_EKONOMI_ID;

    const driftRanges = [
      'Tasks!A1:J500',
      'Comments!A1:E500',
      'Calendar!A1:H500',
      'RoadClosures!A1:G100',
      'Drawings!A1:I500',
      'Photos!A1:H500',
      'SiteInfo!A1:E100',
    ];
    const driftData = await batchGetSheetRanges(driftId, driftRanges, token);

    let ekoData: Record<string, string>[][] = [[], [], []];
    if (includeEconomy) {
      ekoData = await batchGetSheetRanges(
        ekoId,
        ['Budget!A1:H200', 'ATA!A1:H200', 'Cashflow!A1:F200'],
        token
      );
    }

    return normalizePayload(
      {
        tasks: driftData[0],
        comments: driftData[1],
        events: driftData[2],
        closures: driftData[3],
        drawings: driftData[4],
        photos: driftData[5],
        siteInfo: driftData[6],
        budgetItems: ekoData[0],
        ataLogs: ekoData[1],
        cashflowEntries: ekoData[2],
      },
      role,
      userName,
      true
    );
  }

  // Lokalt förhandsgranskningsläge innan Apps Script / Service Account kopplats på
  return normalizePayload(
    {
      tasks: [
        {
          id: 'TSK-001',
          title: 'Märk upp och skydda befintlig fiberslang före rivning',
          description:
            'Aktiv fiber finns indragen — slangen ska märkas upp och sparas vid rivning (~25 000 kr besparing).',
          status: 'todo',
          trade: 'Rivning',
          priority: 1,
          assignee_label: 'Rivningsentreprenör',
          start_date: '2027-01-15',
          due_date: '2027-02-15',
        },
      ],
      comments: [],
      events: [],
      closures: VELAMSUND_ROAD_CLOSURES_SEED.map((c, idx) => ({ ...c, id: `RC-00${idx + 1}` })),
      drawings: [],
      photos: [],
      siteInfo: VELAMSUND_SITE_INFO_SEED.map((s, idx) => ({ ...s, id: `SITE-00${idx + 1}` })),
      budgetItems: [],
      ataLogs: [],
      cashflowEntries: [],
    },
    role,
    userName,
    false
  );
}

/**
 * Utför skrivningar mot Google Sheets & Google Drive via antingen Apps Script-bryggan
 * eller direkt Google REST API (Service Account).
 */
export async function mutateSheetsBackend(payload: Record<string, unknown>) {
  if (process.env.APPS_SCRIPT_WEBHOOK_URL && process.env.APPS_SCRIPT_SECRET) {
    const res = await fetch(process.env.APPS_SCRIPT_WEBHOOK_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        secret: process.env.APPS_SCRIPT_SECRET,
        ...payload,
      }),
    });
    const data = await res.json();
    if (!data.ok) throw new Error(data.error || 'Apps Script-skrivning misslyckades.');
    return data;
  }

  if (process.env.GOOGLE_SERVICE_ACCOUNT_EMAIL && process.env.GOOGLE_PRIVATE_KEY) {
    const token = await getServiceAccountAccessToken();
    const workbook = payload.workbook === 'ekonomi'
      ? process.env.EKONOMI_SPREADSHEET_ID || DEFAULT_EKONOMI_ID
      : process.env.DRIFT_SPREADSHEET_ID || DEFAULT_DRIFT_ID;

    if (payload.action === 'appendRow') {
      const tab = String(payload.tab);
      const url = `https://sheets.googleapis.com/v4/spreadsheets/${workbook}/values/${encodeURIComponent(
        `${tab}!A1`
      )}:append?valueInputOption=USER_ENTERED`;
      const res = await fetch(url, {
        method: 'POST',
        headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({ values: [payload.row] }),
      });
      if (!res.ok) throw new Error(`Sheets append misslyckades (${res.status}).`);
      return { ok: true };
    }

    if (payload.action === 'updateById') {
      const tab = String(payload.tab);
      const rows = (await batchGetSheetRanges(workbook, [`${tab}!A1:Z500`], token))[0];
      const headers = Object.keys(rows[0] || {});
      const idx = rows.findIndex((r) => String(r.id) === String(payload.id));
      if (idx < 0) throw new Error('Raden hittades inte i Google Sheet.');
      const rowNum = idx + 2;
      const updates = (payload.updates ?? {}) as Record<string, unknown>;

      for (const [colName, val] of Object.entries(updates)) {
        const colIdx = headers.indexOf(colName);
        if (colIdx >= 0) {
          const colLetter = String.fromCharCode(65 + colIdx);
          const url = `https://sheets.googleapis.com/v4/spreadsheets/${workbook}/values/${encodeURIComponent(
            `${tab}!${colLetter}${rowNum}`
          )}?valueInputOption=USER_ENTERED`;
          await fetch(url, {
            method: 'PUT',
            headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
            body: JSON.stringify({ values: [[val]] }),
          });
        }
      }
      return { ok: true };
    }

    if (payload.action === 'uploadDrawingOrPhoto') {
      let fileId = '';
      let fileUrl = String(payload.externalUrl || '');

      if (payload.base64Data && payload.fileName) {
        const uploaded = await uploadFileToDriveFolder(
          String(payload.fileName),
          String(payload.mimeType || 'application/pdf'),
          String(payload.base64Data),
          token
        );
        fileId = uploaded.id;
        fileUrl = uploaded.webViewLink;
      }

      const driftId = process.env.DRIFT_SPREADSHEET_ID || DEFAULT_DRIFT_ID;
      if (payload.kind === 'drawing') {
        // Arkivera äldre revisioner med samma ritningsnummer
        const existing = (await batchGetSheetRanges(driftId, ['Drawings!A1:I500'], token))[0];
        for (let i = 0; i < existing.length; i++) {
          if (
            String(existing[i].drawing_number).toUpperCase() ===
            String(payload.drawing_number).toUpperCase()
          ) {
            const rowNum = i + 2;
            await fetch(
              `https://sheets.googleapis.com/v4/spreadsheets/${driftId}/values/Drawings!F${rowNum}?valueInputOption=USER_ENTERED`,
              {
                method: 'PUT',
                headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
                body: JSON.stringify({ values: [['arkiverad']] }),
              }
            );
          }
        }
        await mutateSheetsBackend({
          action: 'appendRow',
          workbook: 'drift',
          tab: 'Drawings',
          row: [
            payload.id,
            payload.drawing_number,
            payload.discipline,
            payload.title,
            payload.revision,
            'gallande',
            fileId,
            fileUrl,
            payload.uploaded_at,
          ],
        });
      } else {
        await mutateSheetsBackend({
          action: 'appendRow',
          workbook: 'drift',
          tab: 'Photos',
          row: [
            payload.id,
            payload.checkpoint_code,
            payload.title,
            payload.notes || '',
            fileId,
            fileUrl,
            payload.uploaded_by_name || '',
            payload.uploaded_at,
          ],
        });
      }
      return { ok: true, fileId, fileUrl };
    }
  }

  return { ok: true, demoMode: true };
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
function normalizePayload(raw: any, role: UserRole, userName: string, isConfigured: boolean): InitialPortalPayload {
  const allDrawings: Drawing[] = (raw.drawings || []).map((d: Record<string, unknown>) => ({
    id: String(d.id || ''),
    drawing_number: String(d.drawing_number || ''),
    discipline: String(d.discipline || 'A'),
    title: String(d.title || ''),
    revision: String(d.revision || 'Rev A'),
    status: d.status === 'arkiverad' ? 'arkiverad' : 'gallande',
    storage_path: String(d.drive_url || d.storage_path || ''),
    file_size_bytes: null,
    uploaded_at: String(d.uploaded_at || new Date().toISOString()),
  }));

  // Server-side RBAC: Entreprenörer får ALDRIG arkiverade ritningar i JSON-svaret
  const filteredDrawings =
    role === 'entreprenor' ? allDrawings.filter((d) => d.status === 'gallande') : allDrawings;

  const tasks: Task[] = (raw.tasks || []).map((t: Record<string, unknown>, idx: number) => ({
    id: String(t.id || `TSK-${idx + 1}`),
    title: String(t.title || ''),
    description: t.description ? String(t.description) : null,
    status: (['backlog', 'todo', 'in_progress', 'done'].includes(String(t.status))
      ? t.status
      : 'todo') as Task['status'],
    trade: String(t.trade || 'Övrigt'),
    priority: ([1, 2, 3].includes(Number(t.priority)) ? Number(t.priority) : 2) as 1 | 2 | 3,
    assignee_id: null,
    assignee_label: t.assignee_label ? String(t.assignee_label) : null,
    start_date: t.start_date ? String(t.start_date).slice(0, 10) : null,
    due_date: t.due_date ? String(t.due_date).slice(0, 10) : null,
    position: idx,
  }));

  const comments: TaskComment[] = (raw.comments || []).map((c: Record<string, unknown>) => ({
    id: String(c.id || ''),
    task_id: String(c.task_id || ''),
    author_id: null,
    author_name: String(c.author_name || 'Användare'),
    body: String(c.body || ''),
    created_at: String(c.created_at || new Date().toISOString()),
  }));

  const events: CalendarEvent[] = (raw.events || []).map((ev: Record<string, unknown>) => ({
    id: String(ev.id || ''),
    title: String(ev.title || ''),
    description: ev.description ? String(ev.description) : null,
    event_type: (ev.event_type as CalendarEvent['event_type']) || 'arbete',
    trade: ev.trade ? String(ev.trade) : null,
    starts_at: String(ev.starts_at || ''),
    ends_at: String(ev.ends_at || ev.starts_at || ''),
    requires_heavy_transport:
      ev.requires_heavy_transport === true ||
      String(ev.requires_heavy_transport).toUpperCase() === 'TRUE',
    task_id: null,
  }));

  const closures: RoadClosure[] = (raw.closures || []).map((rc: Record<string, unknown>) => ({
    id: String(rc.id || ''),
    title: String(rc.title || ''),
    source: String(rc.source || 'Frentab / NVOA'),
    active_from: String(rc.active_from || '').slice(0, 10),
    active_to: String(rc.active_to || '').slice(0, 10),
    weekly_rule: String(rc.weekly_rule || 'MON 06:30 - FRI 13:00'),
    notes: rc.notes ? String(rc.notes) : null,
  }));

  const photos: InspectionPhoto[] = (raw.photos || []).map((p: Record<string, unknown>) => ({
    id: String(p.id || ''),
    checkpoint_code: String(p.checkpoint_code || ''),
    title: String(p.title || ''),
    notes: p.notes ? String(p.notes) : null,
    storage_path: String(p.drive_url || p.storage_path || ''),
    task_id: null,
    uploaded_by_name: p.uploaded_by_name ? String(p.uploaded_by_name) : null,
    uploaded_at: String(p.uploaded_at || new Date().toISOString()),
  }));

  const siteInfo: SiteInfoItem[] = (raw.siteInfo || []).map(
    (s: Record<string, unknown>, idx: number) => ({
      id: String(s.id || `SITE-${idx + 1}`),
      category: (s.category as SiteInfoItem['category']) || 'fastighet',
      title: String(s.title || ''),
      content: String(s.content || ''),
      metadata: {},
      sort_order: Number(s.sort_order ?? idx + 1),
    })
  );

  // Server-side RBAC: Tvinga tomma listor om rollen inte är byggherre
  const budgetItems: BudgetItem[] =
    role === 'byggherre'
      ? (raw.budgetItems || []).map((b: Record<string, unknown>) => ({
          id: String(b.id || ''),
          category: String(b.category || ''),
          title: String(b.title || ''),
          budgeted_sek: parseNumber(b.budgeted_sek),
          committed_sek: parseNumber(b.committed_sek),
          actual_sek: parseNumber(b.actual_sek),
          vendor: b.vendor_notes ? String(b.vendor_notes) : null,
          notes: null,
        }))
      : [];

  const ataLogs: AtaLog[] =
    role === 'byggherre'
      ? (raw.ataLogs || []).map((a: Record<string, unknown>) => ({
          id: String(a.id || ''),
          ata_number: String(a.ata_number || ''),
          title: String(a.title || ''),
          description: a.description ? String(a.description) : null,
          contractor: a.contractor ? String(a.contractor) : null,
          amount_sek: parseNumber(a.amount_sek),
          status: (['forslag', 'godkand', 'avslagen'].includes(String(a.status))
            ? a.status
            : 'forslag') as AtaLog['status'],
          budget_item_id: null,
          decided_at: a.decided_at ? String(a.decided_at) : null,
          created_at: new Date().toISOString(),
        }))
      : [];

  const cashflowEntries: CashflowEntry[] =
    role === 'byggherre'
      ? (raw.cashflowEntries || []).map((cf: Record<string, unknown>) => ({
          id: String(cf.id || ''),
          entry_date: String(cf.entry_date || '').slice(0, 10),
          description: String(cf.description || ''),
          amount_sek: parseNumber(cf.amount_sek),
          account_label: String(cf.account_label || 'Kassa'),
          is_forecast: String(cf.is_forecast).toUpperCase() !== 'FALSE',
        }))
      : [];

  return {
    isConfigured,
    profile: {
      id: role,
      role,
      full_name: userName,
      company: null,
      trade: null,
      phone: null,
      email: null,
    },
    profiles: [],
    siteInfo,
    tasks,
    comments,
    events,
    closures,
    drawings: filteredDrawings,
    photos,
    budgetItems,
    ataLogs,
    cashflowEntries,
  };
}

function parseNumber(val: unknown): number {
  if (typeof val === 'number') return val;
  if (!val) return 0;
  const cleaned = String(val).replace(/[^0-9.-]/g, '');
  const n = Number(cleaned);
  return Number.isFinite(n) ? n : 0;
}

async function getServiceAccountAccessToken(): Promise<string> {
  const email = process.env.GOOGLE_SERVICE_ACCOUNT_EMAIL!;
  const privateKey = process.env.GOOGLE_PRIVATE_KEY!.replace(/\\n/g, '\n');
  const now = Math.floor(Date.now() / 1000);

  const header = Buffer.from(JSON.stringify({ alg: 'RS256', typ: 'JWT' })).toString('base64url');
  const claim = Buffer.from(
    JSON.stringify({
      iss: email,
      scope:
        'https://www.googleapis.com/auth/spreadsheets https://www.googleapis.com/auth/drive.file',
      aud: 'https://oauth2.googleapis.com/token',
      iat: now,
      exp: now + 3600,
    })
  ).toString('base64url');

  const signer = crypto.createSign('RSA-SHA256');
  signer.update(`${header}.${claim}`);
  const signature = signer.sign(privateKey, 'base64url');

  const res = await fetch('https://oauth2.googleapis.com/token', {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({
      grant_type: 'urn:ietf:params:oauth:grant-type:jwt-bearer',
      assertion: `${header}.${claim}.${signature}`,
    }),
  });
  const data = await res.json();
  if (!res.ok || !data.access_token) {
    throw new Error('Kunde inte autentisera Google Service Account.');
  }
  return data.access_token as string;
}

async function batchGetSheetRanges(
  spreadsheetId: string,
  ranges: string[],
  token: string
): Promise<Record<string, string>[][]> {
  const params = new URLSearchParams({ valueRenderOption: 'UNFORMATTED_VALUE' });
  for (const r of ranges) params.append('ranges', r);

  const res = await fetch(
    `https://sheets.googleapis.com/v4/spreadsheets/${spreadsheetId}/values:batchGet?${params.toString()}`,
    { headers: { Authorization: `Bearer ${token}` }, cache: 'no-store' }
  );
  const data = await res.json();
  if (!res.ok) throw new Error(`Kunde inte läsa Google Sheet (${res.status}).`);

  return (data.valueRanges || []).map((vr: { values?: unknown[][] }) => {
    const rows = vr.values || [];
    if (rows.length <= 1) return [];
    const headers = rows[0].map((h) => String(h));
    return rows
      .slice(1)
      .filter((r) => r[0] !== undefined && r[0] !== '')
      .map((r) => {
        const obj: Record<string, string> = {};
        headers.forEach((h, idx) => {
          if (h) obj[h] = r[idx] !== undefined ? String(r[idx]) : '';
        });
        return obj;
      });
  });
}

async function uploadFileToDriveFolder(
  fileName: string,
  mimeType: string,
  base64Data: string,
  token: string
): Promise<{ id: string; webViewLink: string }> {
  const folderId = process.env.DRIVE_UPLOADS_FOLDER_ID || DEFAULT_DRIVE_FOLDER_ID;
  const boundary = `byggportal_${Date.now()}`;
  const metadata = JSON.stringify({ name: fileName, parents: [folderId] });
  const fileBuffer = Buffer.from(base64Data, 'base64');

  const multipartBody = Buffer.concat([
    Buffer.from(
      `--${boundary}\r\nContent-Type: application/json; charset=UTF-8\r\n\r\n${metadata}\r\n--${boundary}\r\nContent-Type: ${mimeType}\r\n\r\n`
    ),
    fileBuffer,
    Buffer.from(`\r\n--${boundary}--`),
  ]);

  const res = await fetch(
    'https://www.googleapis.com/upload/drive/v3/files?uploadType=multipart&fields=id,webViewLink',
    {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${token}`,
        'Content-Type': `multipart/related; boundary=${boundary}`,
      },
      body: multipartBody,
    }
  );
  const data = await res.json();
  if (!res.ok || !data.id) throw new Error('Uppladdning till Google Drive misslyckades.');
  return {
    id: data.id,
    webViewLink: data.webViewLink || `https://drive.google.com/file/d/${data.id}/view`,
  };
}
