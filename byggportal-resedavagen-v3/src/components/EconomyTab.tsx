'use client';

import React, { useState } from 'react';
import { Lock, Plus, ShieldCheck } from 'lucide-react';
import {
  BUDGET_CATEGORIES,
  type AtaLog,
  type AtaStatus,
  type BudgetItem,
  type CashflowEntry,
} from '@/types/portal';

interface EconomyTabProps {
  budgetItems: BudgetItem[];
  ataLogs: AtaLog[];
  cashflowEntries: CashflowEntry[];
  onAddBudgetItem: (item: Omit<BudgetItem, 'id'>) => Promise<void>;
  onAddAta: (ata: Omit<AtaLog, 'id' | 'created_at' | 'decided_at'>) => Promise<void>;
  onUpdateAtaStatus: (id: string, status: AtaStatus) => Promise<void>;
  onAddCashflow: (entry: Omit<CashflowEntry, 'id'>) => Promise<void>;
}

export function EconomyTab({
  budgetItems,
  ataLogs,
  cashflowEntries,
  onAddBudgetItem,
  onAddAta,
  onUpdateAtaStatus,
  onAddCashflow,
}: EconomyTabProps) {
  const [category, setCategory] = useState<string>(BUDGET_CATEGORIES[0]);
  const [budgetTitle, setBudgetTitle] = useState('');
  const [budgetedSek, setBudgetedSek] = useState('');
  const [committedSek, setCommittedSek] = useState('');
  const [actualSek, setActualSek] = useState('');
  const [vendor, setVendor] = useState('');

  const [ataNumber, setAtaNumber] = useState(`ÄTA-00${ataLogs.length + 1}`);
  const [ataTitle, setAtaTitle] = useState('');
  const [ataContractor, setAtaContractor] = useState('');
  const [ataAmount, setAtaAmount] = useState('');

  const [cfDate, setCfDate] = useState(new Date().toISOString().slice(0, 10));
  const [cfDesc, setCfDesc] = useState('');
  const [cfAmount, setCfAmount] = useState('');
  const [cfAccount, setCfAccount] = useState('Likvid Buffert');

  const totalBudget = budgetItems.reduce((s, b) => s + Number(b.budgeted_sek || 0), 0);
  const totalCommitted = budgetItems.reduce((s, b) => s + Number(b.committed_sek || 0), 0);
  const totalActual = budgetItems.reduce((s, b) => s + Number(b.actual_sek || 0), 0);
  const approvedAtaSum = ataLogs
    .filter((a) => a.status === 'godkand')
    .reduce((s, a) => s + Number(a.amount_sek || 0), 0);

  const fmt = (n: number) =>
    new Intl.NumberFormat('sv-SE', { maximumFractionDigits: 0 }).format(n) + ' kr';

  async function handleBudgetSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!budgetTitle.trim()) return;
    await onAddBudgetItem({
      category,
      title: budgetTitle.trim(),
      budgeted_sek: Number(budgetedSek || 0),
      committed_sek: Number(committedSek || 0),
      actual_sek: Number(actualSek || 0),
      vendor: vendor.trim() || null,
      notes: null,
    });
    setBudgetTitle('');
    setBudgetedSek('');
    setCommittedSek('');
    setActualSek('');
    setVendor('');
  }

  async function handleAtaSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!ataTitle.trim()) return;
    await onAddAta({
      ata_number: ataNumber.trim(),
      title: ataTitle.trim(),
      description: null,
      contractor: ataContractor.trim() || null,
      amount_sek: Number(ataAmount || 0),
      status: 'forslag',
      budget_item_id: null,
    });
    setAtaNumber(`ÄTA-00${ataLogs.length + 2}`);
    setAtaTitle('');
    setAtaContractor('');
    setAtaAmount('');
  }

  async function handleCashflowSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!cfDesc.trim()) return;
    await onAddCashflow({
      entry_date: cfDate,
      description: cfDesc.trim(),
      amount_sek: Number(cfAmount || 0),
      account_label: cfAccount,
      is_forecast: true,
    });
    setCfDesc('');
    setCfAmount('');
  }

  return (
    <div className="space-y-6">
      <div className="p-4 rounded-xl bg-emerald-950 text-emerald-50 border border-emerald-800 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2.5 text-xs">
          <Lock className="w-4 h-4 text-emerald-300 shrink-0" />
          <span>
            <strong>Strikt Byggherre-vy:</strong> Läser och skriver mot det separata privata arket{' '}
            <strong>Byggportal Ekonomi (PRIVAT) — Resedavägen 3</strong>. Förmedlas aldrig till KA
            eller entreprenörer.
          </span>
        </div>
        <span className="inline-flex items-center gap-1 text-[11px] px-2.5 py-1 rounded-full bg-emerald-900 text-emerald-200 font-semibold">
          <ShieldCheck className="w-3.5 h-3.5" />
          Server-isolerad ekonomi
        </span>
      </div>

      {/* Ekonomi-KPI:er */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white p-4 rounded-xl border border-slate-200">
          <p className="text-xs text-slate-500">Total Kalkyl / Budget</p>
          <p className="text-xl font-bold text-slate-900 mt-1">{fmt(totalBudget)}</p>
        </div>
        <div className="bg-white p-4 rounded-xl border border-slate-200">
          <p className="text-xs text-slate-500">Upphandlat / Kontrakterat</p>
          <p className="text-xl font-bold text-slate-900 mt-1">{fmt(totalCommitted)}</p>
        </div>
        <div className="bg-white p-4 rounded-xl border border-slate-200">
          <p className="text-xs text-slate-500">Utfall / Fakturerat</p>
          <p className="text-xl font-bold text-slate-900 mt-1">{fmt(totalActual)}</p>
        </div>
        <div className="bg-white p-4 rounded-xl border border-slate-200">
          <p className="text-xs text-slate-500">Godkända ÄTA</p>
          <p className="text-xl font-bold text-amber-700 mt-1">{fmt(approvedAtaSum)}</p>
        </div>
      </div>

      {/* Produktionskostnadskalkyl */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
        <div className="lg:col-span-2 bg-white rounded-xl border border-slate-200 overflow-hidden">
          <div className="p-4 border-b border-slate-200">
            <h3 className="text-sm font-bold text-slate-900">Produktionskostnadskalkyl & Utfall</h3>
          </div>
          {budgetItems.length === 0 ? (
            <p className="p-6 text-xs text-slate-500 text-center">
              Koppla Google Sheets-bryggan i <code>.env.local</code> för att se och redigera dina
              skarpa budgetrader från <strong>Byggportal Ekonomi (PRIVAT)</strong>.
            </p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-xs text-left">
                <thead className="bg-slate-50 text-slate-600 border-b border-slate-200">
                  <tr>
                    <th className="p-3">Kategori / Post</th>
                    <th className="p-3 text-right">Budget</th>
                    <th className="p-3 text-right">Upphandlat</th>
                    <th className="p-3 text-right">Utfall</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {budgetItems.map((b) => (
                    <tr key={b.id}>
                      <td className="p-3">
                        <span className="block font-semibold text-slate-900">{b.title}</span>
                        <span className="text-[11px] text-slate-500">
                          {b.category} {b.vendor ? `• ${b.vendor}` : ''}
                        </span>
                      </td>
                      <td className="p-3 text-right font-medium">{fmt(Number(b.budgeted_sek))}</td>
                      <td className="p-3 text-right">{fmt(Number(b.committed_sek))}</td>
                      <td className="p-3 text-right">{fmt(Number(b.actual_sek))}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>

        <div className="bg-white rounded-xl border border-slate-200 p-5 h-fit">
          <h3 className="text-sm font-bold text-slate-900 mb-3 flex items-center gap-1.5">
            <Plus className="w-4 h-4 text-brand-600" />
            Lägg till budgetpost
          </h3>
          <form onSubmit={handleBudgetSubmit} className="space-y-2.5 text-xs">
            <select
              value={category}
              onChange={(e) => setCategory(e.target.value)}
              className="w-full px-3 py-2 border border-slate-300 rounded-lg bg-white"
            >
              {BUDGET_CATEGORIES.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
            <input
              type="text"
              required
              value={budgetTitle}
              onChange={(e) => setBudgetTitle(e.target.value)}
              placeholder="Post (t.ex. Schakt & L-stöd)"
              className="w-full px-3 py-2 border border-slate-300 rounded-lg"
            />
            <div className="grid grid-cols-3 gap-2">
              <input
                type="number"
                value={budgetedSek}
                onChange={(e) => setBudgetedSek(e.target.value)}
                placeholder="Budget kr"
                className="px-2.5 py-2 border border-slate-300 rounded-lg"
              />
              <input
                type="number"
                value={committedSek}
                onChange={(e) => setCommittedSek(e.target.value)}
                placeholder="Avtalat kr"
                className="px-2.5 py-2 border border-slate-300 rounded-lg"
              />
              <input
                type="number"
                value={actualSek}
                onChange={(e) => setActualSek(e.target.value)}
                placeholder="Utfall kr"
                className="px-2.5 py-2 border border-slate-300 rounded-lg"
              />
            </div>
            <input
              type="text"
              value={vendor}
              onChange={(e) => setVendor(e.target.value)}
              placeholder="Leverantör / Notering (valfritt)"
              className="w-full px-3 py-2 border border-slate-300 rounded-lg"
            />
            <button
              type="submit"
              className="w-full py-2 bg-brand-600 hover:bg-brand-700 text-white font-semibold rounded-lg"
            >
              Spara i Ekonomibladet
            </button>
          </form>
        </div>
      </div>

      {/* ÄTA-logg & Kassaflöde */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <div className="bg-white rounded-xl border border-slate-200 p-5 space-y-4">
          <h3 className="text-sm font-bold text-slate-900">ÄTA-logg (Ändrings- & Tilläggsarbeten)</h3>
          <form onSubmit={handleAtaSubmit} className="grid grid-cols-1 sm:grid-cols-4 gap-2 text-xs">
            <input
              type="text"
              required
              value={ataNumber}
              onChange={(e) => setAtaNumber(e.target.value)}
              className="px-2.5 py-2 border border-slate-300 rounded-lg"
            />
            <input
              type="text"
              required
              value={ataTitle}
              onChange={(e) => setAtaTitle(e.target.value)}
              placeholder="Beskrivning av ÄTA"
              className="sm:col-span-2 px-2.5 py-2 border border-slate-300 rounded-lg"
            />
            <input
              type="number"
              required
              value={ataAmount}
              onChange={(e) => setAtaAmount(e.target.value)}
              placeholder="Belopp kr"
              className="px-2.5 py-2 border border-slate-300 rounded-lg"
            />
            <input
              type="text"
              value={ataContractor}
              onChange={(e) => setAtaContractor(e.target.value)}
              placeholder="Entreprenör"
              className="sm:col-span-3 px-2.5 py-2 border border-slate-300 rounded-lg"
            />
            <button
              type="submit"
              className="py-2 bg-slate-900 text-white font-semibold rounded-lg"
            >
              Registrera ÄTA
            </button>
          </form>

          <div className="divide-y divide-slate-100 text-xs">
            {ataLogs.map((a) => (
              <div key={a.id} className="py-2.5 flex items-center justify-between gap-2">
                <div>
                  <span className="font-mono font-bold text-slate-700 mr-2">{a.ata_number}</span>
                  <strong className="text-slate-900">{a.title}</strong>
                  {a.contractor && <span className="text-slate-500"> ({a.contractor})</span>}
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <span className="font-bold">{fmt(Number(a.amount_sek))}</span>
                  <select
                    value={a.status}
                    onChange={(e) => onUpdateAtaStatus(a.id, e.target.value as AtaStatus)}
                    className="px-2 py-1 border border-slate-300 rounded bg-white font-semibold"
                  >
                    <option value="forslag">Förslag</option>
                    <option value="godkand">Godkänd</option>
                    <option value="avslagen">Avslagen</option>
                  </select>
                </div>
              </div>
            ))}
          </div>
        </div>

        <div className="bg-white rounded-xl border border-slate-200 p-5 space-y-4">
          <h3 className="text-sm font-bold text-slate-900">Likviditet & Kassaflödesplan</h3>
          <form onSubmit={handleCashflowSubmit} className="grid grid-cols-1 sm:grid-cols-4 gap-2 text-xs">
            <input
              type="date"
              required
              value={cfDate}
              onChange={(e) => setCfDate(e.target.value)}
              className="px-2.5 py-2 border border-slate-300 rounded-lg"
            />
            <input
              type="text"
              required
              value={cfDesc}
              onChange={(e) => setCfDesc(e.target.value)}
              placeholder="Händelse / Lyft / Faktura"
              className="sm:col-span-2 px-2.5 py-2 border border-slate-300 rounded-lg"
            />
            <input
              type="number"
              required
              value={cfAmount}
              onChange={(e) => setCfAmount(e.target.value)}
              placeholder="+/- kr"
              className="px-2.5 py-2 border border-slate-300 rounded-lg"
            />
            <select
              value={cfAccount}
              onChange={(e) => setCfAccount(e.target.value)}
              className="sm:col-span-3 px-2.5 py-2 border border-slate-300 rounded-lg bg-white"
            >
              <option value="Kassa">Kassa</option>
              <option value="Byggkreditiv">Byggkreditiv</option>
              <option value="Likvid Buffert">Likvid Buffert (orörd reserv inför mark/VA)</option>
            </select>
            <button
              type="submit"
              className="py-2 bg-slate-900 text-white font-semibold rounded-lg"
            >
              Lägg till
            </button>
          </form>

          <div className="divide-y divide-slate-100 text-xs">
            {cashflowEntries.map((cf) => (
              <div key={cf.id} className="py-2.5 flex items-center justify-between">
                <div>
                  <span className="text-slate-500 mr-2">{cf.entry_date}</span>
                  <strong className="text-slate-900">{cf.description}</strong>
                  <span className="ml-2 px-1.5 py-0.5 rounded bg-slate-100 text-slate-600 text-[10px]">
                    {cf.account_label}
                  </span>
                </div>
                <span
                  className={`font-bold ${
                    Number(cf.amount_sek) >= 0 ? 'text-emerald-700' : 'text-red-700'
                  }`}
                >
                  {fmt(Number(cf.amount_sek))}
                </span>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
