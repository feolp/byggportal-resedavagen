'use client';

import React, { useState } from 'react';
import { DatabaseZap, MapPin, Mic, Shield } from 'lucide-react';
import type { SiteInfoItem, UserRole } from '@/types/portal';

interface SiteInfoTabProps {
  role: UserRole;
  siteInfo: SiteInfoItem[];
  onSeedVelamsund: () => Promise<void>;
}

export function SiteInfoTab({ role, siteInfo, onSeedVelamsund }: SiteInfoTabProps) {
  const [seeding, setSeeding] = useState(false);

  async function handleSeedClick() {
    setSeeding(true);
    try {
      await onSeedVelamsund();
    } finally {
      setSeeding(false);
    }
  }

  return (
    <div className="space-y-6">
      <div className="bg-white p-5 rounded-xl border border-slate-200 flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="p-2.5 rounded-xl bg-emerald-50 text-brand-700">
            <MapPin className="w-5 h-5" />
          </div>
          <div>
            <h2 className="text-base font-bold text-slate-900">
              Byggplats-info & Regler — Resedavägen 3 (Nacka Velamsund 1:96)
            </h2>
            <p className="text-xs text-slate-500">
              Synkas live från fliken <code>SiteInfo</code> i Google Sheets.
            </p>
          </div>
        </div>

        {role === 'byggherre' && siteInfo.length === 0 && (
          <button
            type="button"
            disabled={seeding}
            onClick={handleSeedClick}
            className="inline-flex items-center gap-2 px-4 py-2 bg-brand-600 hover:bg-brand-700 text-white text-xs font-semibold rounded-lg disabled:opacity-50"
          >
            <DatabaseZap className="w-4 h-4" />
            {seeding
              ? 'Laddar in grunddata…'
              : '1-klick: Ladda verifierad grundinfo (Velamsund 1:96)'}
          </button>
        )}
      </div>

      {siteInfo.length === 0 ? (
        <div className="bg-white rounded-xl border border-dashed border-slate-300 p-8 text-center text-sm text-slate-500">
          Ingen byggplatsinformation inladdad ännu. Klicka på knappen ovan för att ladda in
          verifierad grunddata för Velamsund 1:96.
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {siteInfo
            .slice()
            .sort((a, b) => a.sort_order - b.sort_order)
            .map((item) => (
              <div
                key={item.id}
                className={`p-5 rounded-xl border shadow-sm ${
                  item.category === 'varning'
                    ? 'bg-red-50 border-red-200'
                    : 'bg-white border-slate-200'
                }`}
              >
                <span className="text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded bg-slate-100 text-slate-700">
                  {item.category}
                </span>
                <h3 className="text-sm font-bold text-slate-900 mt-2">{item.title}</h3>
                <p className="text-xs text-slate-700 leading-relaxed mt-1.5 whitespace-pre-wrap">
                  {item.content}
                </p>
              </div>
            ))}
        </div>
      )}

      {/* Arbetsflöde på byggplatsen + Behörighetsöversikt */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div className="bg-emerald-950 text-emerald-50 rounded-xl p-5 space-y-2">
          <div className="flex items-center gap-2 text-sm font-bold">
            <Mic className="w-4 h-4 text-emerald-300" />
            Röststyrning direkt från byggplatsen
          </div>
          <p className="text-xs text-emerald-100 leading-relaxed">
            Gå runt på Resedavägen 3 och spela in röstmeddelanden direkt i din{' '}
            <strong>Gemini-chatt i mobilen</strong> (t.ex. nya uppgifter, avklarade moment, ändrade
            leveranstider eller nya ÄTA). Gemini skriver direkt till Google Sheets-databasen och
            denna portal uppdateras automatiskt!
          </p>
        </div>

        <div className="bg-white rounded-xl border border-slate-200 p-5 space-y-2">
          <div className="flex items-center gap-2 text-sm font-bold text-slate-900">
            <Shield className="w-4 h-4 text-brand-600" />
            Behörighetsseparation (Två fysiskt skilda kalkylblad)
          </div>
          <p className="text-xs text-slate-600 leading-relaxed">
            Driftdata (Kanban, Kalender, Ritningar) och Privat Ekonomi (Budget, Kassaflöde, ÄTA)
            ligger i två helt separata Google Sheets. Next.js-servern läser endast Ekonomibladet när
            en verifierad <strong>Byggherre</strong>-session är inloggad.
          </p>
        </div>
      </div>
    </div>
  );
}
