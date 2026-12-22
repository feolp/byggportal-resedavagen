'use client';

import React from 'react';
import {
  AlertTriangle,
  Cable,
  CalendarClock,
  CheckCircle2,
  FileCheck2,
  Lock,
  TrendingUp,
  Zap,
} from 'lucide-react';
import { evaluateEventClash } from '@/lib/clash';
import type {
  AtaLog,
  BudgetItem,
  CalendarEvent,
  Drawing,
  RoadClosure,
  Task,
  UserRole,
} from '@/types/portal';

interface OverviewTabProps {
  role: UserRole;
  tasks: Task[];
  events: CalendarEvent[];
  closures: RoadClosure[];
  drawings: Drawing[];
  budgetItems: BudgetItem[];
  ataLogs: AtaLog[];
  onNavigate: (tab: string) => void;
}

export function OverviewTab({
  role,
  tasks,
  events,
  closures,
  drawings,
  budgetItems,
  ataLogs,
  onNavigate,
}: OverviewTabProps) {
  const activeTasks = tasks.filter((t) => t.status === 'in_progress').length;
  const todoTasks = tasks.filter((t) => t.status === 'todo').length;
  const doneTasks = tasks.filter((t) => t.status === 'done').length;
  const activeDrawings = drawings.filter((d) => d.status === 'gallande').length;

  const clashes = events
    .map((ev) => ({ event: ev, clash: evaluateEventClash(ev, closures) }))
    .filter((x) => x.clash !== null);

  const totalBudget = budgetItems.reduce((sum, b) => sum + Number(b.budgeted_sek || 0), 0);
  const totalCommitted = budgetItems.reduce((sum, b) => sum + Number(b.committed_sek || 0), 0);
  const approvedAta = ataLogs
    .filter((a) => a.status === 'godkand')
    .reduce((sum, a) => sum + Number(a.amount_sek || 0), 0);
  const pendingAtaCount = ataLogs.filter((a) => a.status === 'forslag').length;

  const formatSek = (val: number) =>
    new Intl.NumberFormat('sv-SE', { maximumFractionDigits: 0 }).format(val) + ' kr';

  return (
    <div className="space-y-6">
      {/* Kritiska byggplatsnotiser för Velamsund 1:96 */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <div className="p-4 rounded-xl bg-red-50 border border-red-200 flex items-start gap-3">
          <AlertTriangle className="w-5 h-5 text-red-600 shrink-0 mt-0.5" />
          <div className="text-xs text-red-900">
            <p className="font-bold">Varning: Enskilt brunnsvatten otjänligt</p>
            <p className="mt-1">
              SGS-rapport 26412450 / 26412556. Befintlig borrad brunn får ej användas som
              dricksvatten under byggtiden.
            </p>
          </div>
        </div>

        <div className="p-4 rounded-xl bg-amber-50 border border-amber-200 flex items-start gap-3">
          <Cable className="w-5 h-5 text-amber-700 shrink-0 mt-0.5" />
          <div className="text-xs text-amber-950">
            <p className="font-bold">Rivningsregel: Spara aktiv fiberslang</p>
            <p className="mt-1">
              Befintlig fiber ska märkas upp och rullas undan oskadd före maskinrivning (~25 000 kr
              besparing).
            </p>
          </div>
        </div>

        <div className="p-4 rounded-xl bg-blue-50 border border-blue-200 flex items-start gap-3">
          <Zap className="w-5 h-5 text-blue-700 shrink-0 mt-0.5" />
          <div className="text-xs text-blue-950">
            <p className="font-bold">El & Grundläggning (DP 638)</p>
            <p className="mt-1">
              Lägsta grundläggning <strong>+2,7 m (RH2000)</strong>. 16 A fasfördelning + Wi-Fi/RJ45
              fram till fasadmätarskåp (Tibber Pulse).
            </p>
          </div>
        </div>
      </div>

      {/* KPI-kort */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <button
          type="button"
          onClick={() => onNavigate('kanban')}
          className="text-left p-5 bg-white rounded-xl border border-slate-200 shadow-sm hover:border-brand-500 transition"
        >
          <div className="flex items-center justify-between text-slate-500 text-xs font-medium">
            <span>Pågående & Att göra</span>
            <CheckCircle2 className="w-4 h-4 text-brand-600" />
          </div>
          <p className="text-2xl font-bold mt-2 text-slate-900">
            {activeTasks} <span className="text-sm font-normal text-slate-500">pågående</span>
          </p>
          <p className="text-xs text-slate-500 mt-1">
            {todoTasks} att göra • {doneTasks} klara
          </p>
        </button>

        <button
          type="button"
          onClick={() => onNavigate('calendar')}
          className="text-left p-5 bg-white rounded-xl border border-slate-200 shadow-sm hover:border-brand-500 transition"
        >
          <div className="flex items-center justify-between text-slate-500 text-xs font-medium">
            <span>Kalender & Vägstatus</span>
            <CalendarClock className="w-4 h-4 text-amber-600" />
          </div>
          <p className="text-2xl font-bold mt-2 text-slate-900">{clashes.length} krockvarningar</p>
          <p className="text-xs text-slate-500 mt-1">
            {events.length} bokade händelser • {closures.length} VA-avstängningsperiod(er)
          </p>
        </button>

        <button
          type="button"
          onClick={() => onNavigate('drawings')}
          className="text-left p-5 bg-white rounded-xl border border-slate-200 shadow-sm hover:border-brand-500 transition"
        >
          <div className="flex items-center justify-between text-slate-500 text-xs font-medium">
            <span>Gällande bygghandlingar</span>
            <FileCheck2 className="w-4 h-4 text-emerald-600" />
          </div>
          <p className="text-2xl font-bold mt-2 text-slate-900">{activeDrawings} st</p>
          <p className="text-xs text-slate-500 mt-1">
            Äldre revisioner arkiveras automatiskt
          </p>
        </button>

        {role === 'byggherre' ? (
          <button
            type="button"
            onClick={() => onNavigate('economy')}
            className="text-left p-5 bg-emerald-950 text-white rounded-xl border border-emerald-800 shadow-sm hover:bg-emerald-900 transition"
          >
            <div className="flex items-center justify-between text-emerald-200 text-xs font-medium">
              <span>Budget & ÄTA (Privat Ark)</span>
              <TrendingUp className="w-4 h-4 text-emerald-300" />
            </div>
            <p className="text-xl font-bold mt-2">
              {totalBudget > 0 ? formatSek(totalBudget) : 'Ej inmatad'}
            </p>
            <p className="text-xs text-emerald-200 mt-1">
              Upphandlat: {formatSek(totalCommitted)} • ÄTA: {formatSek(approvedAta)} (
              {pendingAtaCount} öppna)
            </p>
          </button>
        ) : (
          <div className="p-5 bg-slate-100 rounded-xl border border-slate-200 flex flex-col justify-between">
            <div className="flex items-center justify-between text-slate-500 text-xs font-medium">
              <span>Behörighetsnivå</span>
              <Lock className="w-4 h-4 text-slate-500" />
            </div>
            <p className="text-base font-bold text-slate-800 mt-2 uppercase">
              {role === 'ka' ? 'Kontrollansvarig (KA)' : 'Entreprenör'}
            </p>
            <p className="text-xs text-slate-500 mt-1">
              Det privata ekonomibladet är isolerat på servernivå.
            </p>
          </div>
        )}
      </div>

      {clashes.length > 0 && (
        <div className="bg-white rounded-xl border border-red-200 p-5 space-y-3">
          <h3 className="text-sm font-bold text-red-700 flex items-center gap-2">
            <AlertTriangle className="w-4 h-4" />
            Aktiva krockvarningar mot Frentab / NVOA vägavstängning
          </h3>
          <ul className="space-y-2">
            {clashes.map(({ event, clash }) => (
              <li
                key={event.id}
                className="p-3 rounded-lg bg-red-50 border border-red-100 text-xs text-red-900 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2"
              >
                <div>
                  <strong>{event.title}</strong> ({new Date(event.starts_at).toLocaleString('sv-SE')}
                  ) — {clash?.reason}
                </div>
                <button
                  type="button"
                  onClick={() => onNavigate('calendar')}
                  className="text-red-700 font-semibold underline shrink-0"
                >
                  Öppna kalender →
                </button>
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}
