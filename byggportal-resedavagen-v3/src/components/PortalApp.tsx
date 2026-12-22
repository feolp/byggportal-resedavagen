'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import {
  Bot,
  Building2,
  Calendar,
  FileStack,
  KanbanSquare,
  LayoutDashboard,
  Lock,
  LogOut,
  MapPin,
  RefreshCw,
} from 'lucide-react';
import {
  VELAMSUND_ROAD_CLOSURES_SEED,
  VELAMSUND_SITE_INFO_SEED,
} from '@/lib/velamsund-seed';
import type {
  AtaLog,
  AtaStatus,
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
  TaskStatus,
  UserRole,
} from '@/types/portal';
import { AiAssistantModal } from './AiAssistantModal';
import { CalendarTab } from './CalendarTab';
import { DrawingsTab } from './DrawingsTab';
import { EconomyTab } from './EconomyTab';
import { KanbanTab } from './KanbanTab';
import { OverviewTab } from './OverviewTab';
import { SiteInfoTab } from './SiteInfoTab';

export function PortalApp({ initial }: { initial: InitialPortalPayload }) {
  const router = useRouter();
  const [activeTab, setActiveTab] = useState<string>('overview');
  const [showAi, setShowAi] = useState(false);
  const [syncing, setSyncing] = useState(false);

  const [previewRole, setPreviewRole] = useState<UserRole>(initial.profile.role);
  const role: UserRole = initial.isConfigured ? initial.profile.role : previewRole;

  const [siteInfo, setSiteInfo] = useState<SiteInfoItem[]>(initial.siteInfo);
  const [tasks, setTasks] = useState<Task[]>(initial.tasks);
  const [comments, setComments] = useState<TaskComment[]>(initial.comments);
  const [events, setEvents] = useState<CalendarEvent[]>(initial.events);
  const [closures, setClosures] = useState<RoadClosure[]>(initial.closures);
  const [drawings, setDrawings] = useState<Drawing[]>(initial.drawings);
  const [photos, setPhotos] = useState<InspectionPhoto[]>(initial.photos);
  const [budgetItems, setBudgetItems] = useState<BudgetItem[]>(initial.budgetItems);
  const [ataLogs, setAtaLogs] = useState<AtaLog[]>(initial.ataLogs);
  const [cashflowEntries, setCashflowEntries] = useState<CashflowEntry[]>(
    initial.cashflowEntries
  );

  useEffect(() => {
    if (role !== 'byggherre' && activeTab === 'economy') {
      setActiveTab('overview');
    }
  }, [role, activeTab]);

  const refreshFromSheets = useCallback(async () => {
    if (!initial.isConfigured) return;
    setSyncing(true);
    try {
      const res = await fetch('/api/portal', { cache: 'no-store' });
      if (!res.ok) return;
      const fresh: InitialPortalPayload = await res.json();
      setSiteInfo(fresh.siteInfo);
      setTasks(fresh.tasks);
      setComments(fresh.comments);
      setEvents(fresh.events);
      setClosures(fresh.closures);
      setDrawings(fresh.drawings);
      setPhotos(fresh.photos);
      setBudgetItems(fresh.budgetItems);
      setAtaLogs(fresh.ataLogs);
      setCashflowEntries(fresh.cashflowEntries);
    } finally {
      setSyncing(false);
    }
  }, [initial.isConfigured]);

  // Automatisk bakgrundssynk var 20:e sekund så röständringar via Gemini-chatten syns direkt
  useEffect(() => {
    if (!initial.isConfigured) return;
    const timer = setInterval(() => {
      if (document.visibilityState === 'visible') {
        refreshFromSheets();
      }
    }, 20000);
    return () => clearInterval(timer);
  }, [initial.isConfigured, refreshFromSheets]);

  async function postPortalMutation(body: Record<string, unknown>) {
    if (!initial.isConfigured) return { ok: true };
    const res = await fetch('/api/portal', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data.error ?? 'Kunde inte spara till Google Sheets.');
    return data;
  }

  async function handleCreateTask(newTask: Omit<Task, 'id' | 'position'>) {
    const id = `TSK-${Date.now().toString().slice(-5)}`;
    const today = new Date().toISOString().slice(0, 10);
    const created: Task = { ...newTask, id, position: tasks.length };
    setTasks((prev) => [...prev, created]);

    await postPortalMutation({
      action: 'appendRow',
      workbook: 'drift',
      tab: 'Tasks',
      row: [
        id,
        newTask.title,
        newTask.description ?? '',
        newTask.status,
        newTask.trade,
        newTask.priority,
        newTask.assignee_label ?? '',
        newTask.start_date ?? '',
        newTask.due_date ?? '',
        today,
      ],
    });
  }

  async function handleMoveTask(taskId: string, status: TaskStatus) {
    setTasks((prev) => prev.map((t) => (t.id === taskId ? { ...t, status } : t)));
    await postPortalMutation({
      action: 'updateById',
      workbook: 'drift',
      tab: 'Tasks',
      id: taskId,
      updates: { status, updated_at: new Date().toISOString().slice(0, 10) },
    });
  }

  async function handleDeleteTask(taskId: string) {
    setTasks((prev) => prev.filter((t) => t.id !== taskId));
    await postPortalMutation({
      action: 'deleteById',
      workbook: 'drift',
      tab: 'Tasks',
      id: taskId,
    });
  }

  async function handleAddComment(taskId: string, body: string) {
    const id = `CMT-${Date.now().toString().slice(-5)}`;
    const createdAt = new Date().toISOString();
    const authorName = initial.profile.full_name || 'Användare';
    setComments((prev) => [
      ...prev,
      { id, task_id: taskId, author_id: null, author_name: authorName, body, created_at: createdAt },
    ]);
    await postPortalMutation({
      action: 'appendRow',
      workbook: 'drift',
      tab: 'Comments',
      row: [id, taskId, authorName, body, createdAt],
    });
  }

  async function handleCreateEvent(ev: Omit<CalendarEvent, 'id'>) {
    const id = `EVT-${Date.now().toString().slice(-5)}`;
    setEvents((prev) => [...prev, { ...ev, id }]);
    await postPortalMutation({
      action: 'appendRow',
      workbook: 'drift',
      tab: 'Calendar',
      row: [
        id,
        ev.title,
        ev.event_type,
        ev.trade ?? '',
        ev.starts_at,
        ev.ends_at,
        ev.requires_heavy_transport ? 'TRUE' : '',
        ev.description ?? '',
      ],
    });
  }

  async function fileToBase64(file: File): Promise<string> {
    const buf = await file.arrayBuffer();
    const bytes = new Uint8Array(buf);
    let binary = '';
    for (let i = 0; i < bytes.length; i++) {
      binary += String.fromCharCode(bytes[i]);
    }
    return btoa(binary);
  }

  async function handleUploadDrawing(
    meta: {
      drawing_number: string;
      discipline: string;
      title: string;
      revision: string;
      externalUrl?: string;
    },
    file: File | null
  ) {
    const id = `DRW-${Date.now().toString().slice(-5)}`;
    const uploadedAt = new Date().toISOString();
    const base64Data = file ? await fileToBase64(file) : undefined;

    const res = await postPortalMutation({
      action: 'uploadDrawingOrPhoto',
      kind: 'drawing',
      id,
      ...meta,
      fileName: file ? `${meta.drawing_number}_${meta.revision}_${file.name}` : undefined,
      mimeType: file?.type,
      base64Data,
      uploaded_at: uploadedAt,
    });

    const resolvedUrl = String(res.fileUrl || meta.externalUrl || '');
    setDrawings((prev) => [
      {
        id,
        drawing_number: meta.drawing_number,
        discipline: meta.discipline,
        title: meta.title,
        revision: meta.revision,
        status: 'gallande',
        storage_path: resolvedUrl,
        file_size_bytes: file?.size ?? null,
        uploaded_at: uploadedAt,
      },
      ...prev.map((d) =>
        d.drawing_number === meta.drawing_number ? { ...d, status: 'arkiverad' as const } : d
      ),
    ]);
  }

  async function handleUploadPhoto(
    meta: { checkpoint_code: string; title: string; notes: string; externalUrl?: string },
    file: File | null
  ) {
    const id = `PHO-${Date.now().toString().slice(-5)}`;
    const uploadedAt = new Date().toISOString();
    const base64Data = file ? await fileToBase64(file) : undefined;

    const res = await postPortalMutation({
      action: 'uploadDrawingOrPhoto',
      kind: 'photo',
      id,
      ...meta,
      fileName: file ? `${meta.checkpoint_code}_${file.name}` : undefined,
      mimeType: file?.type,
      base64Data,
      uploaded_by_name: initial.profile.full_name,
      uploaded_at: uploadedAt,
    });

    const resolvedUrl = String(res.fileUrl || meta.externalUrl || '');
    setPhotos((prev) => [
      {
        id,
        checkpoint_code: meta.checkpoint_code,
        title: meta.title,
        notes: meta.notes || null,
        storage_path: resolvedUrl,
        task_id: null,
        uploaded_by_name: initial.profile.full_name,
        uploaded_at: uploadedAt,
      },
      ...prev,
    ]);
  }

  async function handleSeedVelamsund() {
    const seededInfo = VELAMSUND_SITE_INFO_SEED.map((s, idx) => ({
      ...s,
      id: `SITE-00${idx + 1}`,
    }));
    setSiteInfo(seededInfo);
    setClosures(
      VELAMSUND_ROAD_CLOSURES_SEED.map((c, idx) => ({ ...c, id: `RC-00${idx + 1}` }))
    );

    for (const item of seededInfo) {
      await postPortalMutation({
        action: 'appendRow',
        workbook: 'drift',
        tab: 'SiteInfo',
        row: [item.id, item.category, item.title, item.content, item.sort_order],
      });
    }
  }

  async function handleAddBudgetItem(item: Omit<BudgetItem, 'id'>) {
    const id = `BDG-${Date.now().toString().slice(-5)}`;
    setBudgetItems((prev) => [...prev, { ...item, id }]);
    await postPortalMutation({
      action: 'appendRow',
      workbook: 'ekonomi',
      tab: 'Budget',
      row: [
        id,
        item.category,
        item.title,
        item.budgeted_sek,
        item.committed_sek,
        item.actual_sek,
        item.budgeted_sek - item.actual_sek,
        item.vendor ?? '',
      ],
    });
  }

  async function handleAddAta(ata: Omit<AtaLog, 'id' | 'created_at' | 'decided_at'>) {
    const id = `ATA-${Date.now().toString().slice(-5)}`;
    const now = new Date().toISOString();
    setAtaLogs((prev) => [{ ...ata, id, decided_at: null, created_at: now }, ...prev]);
    await postPortalMutation({
      action: 'appendRow',
      workbook: 'ekonomi',
      tab: 'ATA',
      row: [
        id,
        ata.ata_number,
        ata.title,
        ata.contractor ?? '',
        ata.amount_sek,
        ata.status,
        '',
        ata.description ?? '',
      ],
    });
  }

  async function handleUpdateAtaStatus(id: string, status: AtaStatus) {
    const decided_at = status === 'forslag' ? '' : new Date().toISOString().slice(0, 10);
    setAtaLogs((prev) =>
      prev.map((a) => (a.id === id ? { ...a, status, decided_at: decided_at || null } : a))
    );
    await postPortalMutation({
      action: 'updateById',
      workbook: 'ekonomi',
      tab: 'ATA',
      id,
      updates: { status, decided_at },
    });
  }

  async function handleAddCashflow(entry: Omit<CashflowEntry, 'id'>) {
    const id = `CF-${Date.now().toString().slice(-5)}`;
    setCashflowEntries((prev) => [...prev, { ...entry, id }]);
    await postPortalMutation({
      action: 'appendRow',
      workbook: 'ekonomi',
      tab: 'Cashflow',
      row: [
        id,
        entry.entry_date,
        entry.description,
        entry.amount_sek,
        entry.account_label,
        entry.is_forecast ? 'TRUE' : 'FALSE',
      ],
    });
  }

  async function handleSignOut() {
    await fetch('/api/auth', { method: 'DELETE' });
    router.push('/login');
  }

  const navItems = [
    { id: 'overview', label: 'Översikt', icon: LayoutDashboard },
    { id: 'kanban', label: 'Kanban', icon: KanbanSquare },
    { id: 'calendar', label: 'Kalender & Väg', icon: Calendar },
    { id: 'drawings', label: 'Ritningsbank', icon: FileStack },
    { id: 'site', label: 'Byggplats & Regler', icon: MapPin },
    ...(role === 'byggherre'
      ? [{ id: 'economy', label: 'Ekonomi & ÄTA', icon: Lock }]
      : []),
  ];

  return (
    <div className="min-h-screen flex flex-col">
      <header className="bg-brand-900 text-white border-b border-emerald-900 sticky top-0 z-30">
        <div className="max-w-7xl mx-auto px-4 py-3 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="p-2 rounded-xl bg-emerald-800/60">
              <Building2 className="w-5 h-5 text-emerald-200" />
            </div>
            <div>
              <h1 className="text-sm sm:text-base font-bold leading-tight">
                Byggportal — Resedavägen 3
              </h1>
              <p className="text-[11px] text-emerald-200">
                Nacka Velamsund 1:96 • Google Sheets & Drive Live-Sync
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {!initial.isConfigured && (
              <div className="flex items-center gap-1.5 bg-amber-500/20 border border-amber-400/40 px-2.5 py-1 rounded-lg text-xs">
                <span className="text-amber-200 font-medium">Förhandsgranska roll:</span>
                <select
                  value={previewRole}
                  onChange={(e) => setPreviewRole(e.target.value as UserRole)}
                  className="bg-transparent text-white font-bold focus:outline-none"
                >
                  <option value="byggherre" className="text-slate-900">
                    Byggherre
                  </option>
                  <option value="ka" className="text-slate-900">
                    KA
                  </option>
                  <option value="entreprenor" className="text-slate-900">
                    Entreprenör
                  </option>
                </select>
              </div>
            )}

            {initial.isConfigured && (
              <button
                type="button"
                onClick={refreshFromSheets}
                disabled={syncing}
                className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-white/10 hover:bg-white/20 text-xs font-semibold transition"
                title="Hämta senaste röständringar från Google Sheets"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${syncing ? 'animate-spin' : ''}`} />
                Synka
              </button>
            )}

            <button
              type="button"
              onClick={() => setShowAi(true)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-slate-950 text-xs font-bold transition"
            >
              <Bot className="w-4 h-4" />
              AI-Projektledare
            </button>

            <span className="px-2.5 py-1 rounded-lg bg-white/10 text-xs font-semibold">
              {initial.profile.full_name} ({role.toUpperCase()})
            </span>

            <button
              type="button"
              onClick={handleSignOut}
              className="p-1.5 rounded-lg hover:bg-white/10 text-emerald-200"
              title="Logga ut"
            >
              <LogOut className="w-4 h-4" />
            </button>
          </div>
        </div>

        <div className="max-w-7xl mx-auto px-4 flex overflow-x-auto gap-1 pt-1">
          {navItems.map((item) => {
            const Icon = item.icon;
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setActiveTab(item.id)}
                className={`inline-flex items-center gap-1.5 px-4 py-2.5 text-xs font-semibold border-b-2 whitespace-nowrap transition ${
                  active
                    ? 'border-emerald-400 text-white bg-white/5'
                    : 'border-transparent text-emerald-200/80 hover:text-white'
                }`}
              >
                <Icon className="w-4 h-4" />
                {item.label}
              </button>
            );
          })}
        </div>
      </header>

      {!initial.isConfigured && (
        <div className="bg-amber-50 border-b border-amber-200 px-4 py-2 text-center text-xs text-amber-900">
          <strong>Förhandsgranskningsläge:</strong> Fyll i <code>.env.local</code> (t.ex.{' '}
          <code>APPS_SCRIPT_WEBHOOK_URL</code> från <code>google-apps-script/Code.gs</code>) för att
          koppla ihop sidan live med dina skapade Google Sheets!
        </div>
      )}

      <main className="max-w-7xl w-full mx-auto px-4 py-6 flex-1">
        {activeTab === 'overview' && (
          <OverviewTab
            role={role}
            tasks={tasks}
            events={events}
            closures={closures}
            drawings={drawings}
            budgetItems={role === 'byggherre' ? budgetItems : []}
            ataLogs={role === 'byggherre' ? ataLogs : []}
            onNavigate={setActiveTab}
          />
        )}

        {activeTab === 'kanban' && (
          <KanbanTab
            role={role}
            tasks={tasks}
            comments={comments}
            onCreateTask={handleCreateTask}
            onMoveTask={handleMoveTask}
            onDeleteTask={handleDeleteTask}
            onAddComment={handleAddComment}
          />
        )}

        {activeTab === 'calendar' && (
          <CalendarTab
            role={role}
            events={events}
            closures={closures}
            onCreateEvent={handleCreateEvent}
          />
        )}

        {activeTab === 'drawings' && (
          <DrawingsTab
            role={role}
            drawings={drawings}
            photos={photos}
            onUploadDrawing={handleUploadDrawing}
            onUploadPhoto={handleUploadPhoto}
          />
        )}

        {activeTab === 'site' && (
          <SiteInfoTab
            role={role}
            siteInfo={siteInfo}
            onSeedVelamsund={handleSeedVelamsund}
          />
        )}

        {activeTab === 'economy' && role === 'byggherre' && (
          <EconomyTab
            budgetItems={budgetItems}
            ataLogs={ataLogs}
            cashflowEntries={cashflowEntries}
            onAddBudgetItem={handleAddBudgetItem}
            onAddAta={handleAddAta}
            onUpdateAtaStatus={handleUpdateAtaStatus}
            onAddCashflow={handleAddCashflow}
          />
        )}
      </main>

      {showAi && (
        <AiAssistantModal
          role={role}
          tasks={tasks}
          events={events}
          closures={closures}
          onClose={() => setShowAi(false)}
          onAddKanbanTask={handleCreateTask}
        />
      )}
    </div>
  );
}
