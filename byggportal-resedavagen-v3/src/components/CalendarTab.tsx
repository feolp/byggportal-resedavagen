'use client';

import React, { useMemo, useState } from 'react';
import { AlertTriangle, ChevronLeft, ChevronRight, Plus, Truck } from 'lucide-react';
import { evaluateEventClash, getDayClosures } from '@/lib/clash';
import { TRADES, type CalendarEvent, type RoadClosure, type UserRole } from '@/types/portal';

interface CalendarTabProps {
  role: UserRole;
  events: CalendarEvent[];
  closures: RoadClosure[];
  onCreateEvent: (ev: Omit<CalendarEvent, 'id'>) => Promise<void>;
}

const WEEKDAYS = ['Mån', 'Tis', 'Ons', 'Tor', 'Fre', 'Lör', 'Sön'];

export function CalendarTab({ role, events, closures, onCreateEvent }: CalendarTabProps) {
  const [cursor, setCursor] = useState(() => {
    const now = new Date();
    return { year: now.getFullYear(), month: now.getMonth() }; // 0-indexad månad
  });
  const [showModal, setShowModal] = useState(false);

  const [title, setTitle] = useState('');
  const [eventType, setEventType] = useState<CalendarEvent['event_type']>('leverans');
  const [trade, setTrade] = useState<string>('Mark/VA');
  const [startsAt, setStartsAt] = useState('2027-11-03T08:00');
  const [endsAt, setEndsAt] = useState('2027-11-03T11:00');
  const [heavyTransport, setHeavyTransport] = useState(true);

  const daysGrid = useMemo(() => {
    const firstDay = new Date(cursor.year, cursor.month, 1);
    const lastDay = new Date(cursor.year, cursor.month + 1, 0);
    // Måndag = 0 ... Söndag = 6
    const startOffset = (firstDay.getDay() + 6) % 7;
    const cells: { dateIso: string | null; dayNumber: number | null }[] = [];

    for (let i = 0; i < startOffset; i++) {
      cells.push({ dateIso: null, dayNumber: null });
    }
    for (let d = 1; d <= lastDay.getDate(); d++) {
      const mm = String(cursor.month + 1).padStart(2, '0');
      const dd = String(d).padStart(2, '0');
      cells.push({ dateIso: `${cursor.year}-${mm}-${dd}`, dayNumber: d });
    }
    return cells;
  }, [cursor]);

  const monthLabel = new Date(cursor.year, cursor.month, 1).toLocaleDateString('sv-SE', {
    month: 'long',
    year: 'numeric',
  });

  function stepMonth(delta: number) {
    setCursor((prev) => {
      const next = new Date(prev.year, prev.month + delta, 1);
      return { year: next.getFullYear(), month: next.getMonth() };
    });
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!title.trim()) return;
    await onCreateEvent({
      title: title.trim(),
      description: null,
      event_type: eventType,
      trade,
      starts_at: new Date(startsAt).toISOString(),
      ends_at: new Date(endsAt).toISOString(),
      requires_heavy_transport: heavyTransport,
      task_id: null,
    });
    setTitle('');
    setShowModal(false);
  }

  const previewClash = evaluateEventClash(
    {
      starts_at: new Date(startsAt).toISOString(),
      ends_at: new Date(endsAt).toISOString(),
      event_type: eventType,
      requires_heavy_transport: heavyTransport,
    },
    closures
  );

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3 bg-white p-4 rounded-xl border border-slate-200">
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => stepMonth(-1)}
            className="p-2 rounded-lg border border-slate-200 hover:bg-slate-50"
          >
            <ChevronLeft className="w-4 h-4" />
          </button>
          <h2 className="text-base font-bold capitalize min-w-[170px] text-center">{monthLabel}</h2>
          <button
            type="button"
            onClick={() => stepMonth(1)}
            className="p-2 rounded-lg border border-slate-200 hover:bg-slate-50"
          >
            <ChevronRight className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={() => setCursor({ year: 2027, month: 10 })}
            className="ml-2 px-3 py-1.5 text-xs font-semibold bg-amber-50 text-amber-900 border border-amber-200 rounded-lg hover:bg-amber-100"
          >
            Hoppa till VA-avstängning (Nov 2027)
          </button>
        </div>

        {(role === 'byggherre' || role === 'ka') && (
          <button
            type="button"
            onClick={() => setShowModal(true)}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-brand-600 hover:bg-brand-700 text-white text-xs font-semibold rounded-lg"
          >
            <Plus className="w-4 h-4" />
            Boka leverans / händelse
          </button>
        )}
      </div>

      {/* Månadsgrid */}
      <div className="bg-white rounded-xl border border-slate-200 overflow-hidden">
        <div className="grid grid-cols-7 bg-slate-100 border-b border-slate-200">
          {WEEKDAYS.map((day) => (
            <div key={day} className="py-2.5 text-center text-xs font-bold text-slate-600">
              {day}
            </div>
          ))}
        </div>

        <div className="grid grid-cols-7 divide-x divide-y divide-slate-200">
          {daysGrid.map((cell, idx) => {
            if (!cell.dateIso) {
              return <div key={`empty-${idx}`} className="min-h-[115px] bg-slate-50/60" />;
            }

            const dayClosures = getDayClosures(cell.dateIso, closures);
            const dayEvents = events.filter(
              (ev) => ev.starts_at.slice(0, 10) === cell.dateIso
            );

            return (
              <div
                key={cell.dateIso}
                className={`min-h-[115px] p-2 flex flex-col gap-1 ${
                  dayClosures.length > 0 ? 'bg-amber-50/40' : 'bg-white'
                }`}
              >
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-slate-700">{cell.dayNumber}</span>
                  {dayClosures.length > 0 && (
                    <span
                      title="Resedavägen avstängd mån 06:30 – fre 13:00 (Frentab/NVOA)"
                      className="text-[10px] px-1.5 py-0.5 rounded bg-red-100 text-red-800 font-semibold"
                    >
                      Väg avstängd
                    </span>
                  )}
                </div>

                <div className="space-y-1 mt-1">
                  {dayEvents.map((ev) => {
                    const clash = evaluateEventClash(ev, closures);
                    return (
                      <div
                        key={ev.id}
                        title={clash?.reason ?? ev.title}
                        className={`p-1.5 rounded text-[11px] leading-tight border ${
                          clash?.severity === 'critical'
                            ? 'bg-red-100 border-red-300 text-red-900 font-semibold'
                            : 'bg-emerald-50 border-emerald-200 text-slate-800'
                        }`}
                      >
                        <div className="flex items-center gap-1">
                          {ev.requires_heavy_transport && <Truck className="w-3 h-3 shrink-0" />}
                          <span className="truncate">{ev.title}</span>
                        </div>
                        {clash && (
                          <span className="block text-[10px] text-red-700 mt-0.5">
                            ⚠️ Krock med vägarbete
                          </span>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Modal: Boka händelse med direkt krockförhandsvisning */}
      {showModal && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-lg w-full p-6 space-y-4 shadow-xl">
            <h3 className="text-base font-bold text-slate-900">Boka kalenderhändelse / leverans</h3>
            <form onSubmit={handleSubmit} className="space-y-3">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Rubrik</label>
                <input
                  type="text"
                  required
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="t.ex. Kranbilsleverans takstolar / KA-besiktning grund"
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Typ</label>
                  <select
                    value={eventType}
                    onChange={(e) => setEventType(e.target.value as CalendarEvent['event_type'])}
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white"
                  >
                    <option value="leverans">Leverans</option>
                    <option value="arbete">Arbetsmoment</option>
                    <option value="besiktning">KA / Besiktning</option>
                    <option value="mote">Byggmöte / Samråd</option>
                    <option value="milstolpe">Milstolpe</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Yrke</label>
                  <select
                    value={trade}
                    onChange={(e) => setTrade(e.target.value)}
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white"
                  >
                    {TRADES.map((t) => (
                      <option key={t} value={t}>
                        {t}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Start</label>
                  <input
                    type="datetime-local"
                    required
                    value={startsAt}
                    onChange={(e) => setStartsAt(e.target.value)}
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Slut</label>
                  <input
                    type="datetime-local"
                    required
                    value={endsAt}
                    onChange={(e) => setEndsAt(e.target.value)}
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                  />
                </div>
              </div>

              <label className="flex items-center gap-2 text-xs font-medium text-slate-700 pt-1">
                <input
                  type="checkbox"
                  checked={heavyTransport}
                  onChange={(e) => setHeavyTransport(e.target.checked)}
                  className="rounded border-slate-300"
                />
                Kräver fordonsframkomlighet / tung transport på Resedavägen
              </label>

              {previewClash && (
                <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-xs text-red-900 flex items-start gap-2">
                  <AlertTriangle className="w-4 h-4 text-red-600 shrink-0 mt-0.5" />
                  <span>{previewClash.reason}</span>
                </div>
              )}

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowModal(false)}
                  className="px-4 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-100 rounded-lg"
                >
                  Avbryt
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 text-xs font-semibold bg-brand-600 text-white rounded-lg hover:bg-brand-700"
                >
                  Spara i kalender
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
