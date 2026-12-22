'use client';

import React, { useState } from 'react';
import { Camera, ExternalLink, FileText, Link2, ShieldCheck, Upload } from 'lucide-react';
import {
  DISCIPLINES,
  type Drawing,
  type InspectionPhoto,
  type UserRole,
} from '@/types/portal';

interface DrawingsTabProps {
  role: UserRole;
  drawings: Drawing[];
  photos: InspectionPhoto[];
  onUploadDrawing: (
    meta: {
      drawing_number: string;
      discipline: string;
      title: string;
      revision: string;
      externalUrl?: string;
    },
    file: File | null
  ) => Promise<void>;
  onUploadPhoto: (
    meta: { checkpoint_code: string; title: string; notes: string; externalUrl?: string },
    file: File | null
  ) => Promise<void>;
}

export function DrawingsTab({
  role,
  drawings,
  photos,
  onUploadDrawing,
  onUploadPhoto,
}: DrawingsTabProps) {
  const [subTab, setSubTab] = useState<'drawings' | 'photos'>('drawings');
  const [showArchived, setShowArchived] = useState(false);
  const [toast, setToast] = useState<string | null>(null);
  const [uploading, setUploading] = useState(false);

  // Formulär: Ny ritningsrevision
  const [drawingNumber, setDrawingNumber] = useState('A-101');
  const [discipline, setDiscipline] = useState<string>('A');
  const [drawingTitle, setDrawingTitle] = useState('');
  const [revision, setRevision] = useState('Rev A');
  const [drawingUrl, setDrawingUrl] = useState('');
  const [drawingFile, setDrawingFile] = useState<File | null>(null);

  // Formulär: Kontrollplansfoto
  const [checkpointCode, setCheckpointCode] = useState('KP-RIV-01');
  const [photoTitle, setPhotoTitle] = useState('');
  const [photoNotes, setPhotoNotes] = useState('');
  const [photoUrl, setPhotoUrl] = useState('');
  const [photoFile, setPhotoFile] = useState<File | null>(null);

  const visibleDrawings = drawings.filter((d) => {
    if (role === 'entreprenor') return d.status === 'gallande';
    return showArchived ? true : d.status === 'gallande';
  });

  function safeOpenUrl(rawUrl: string) {
    try {
      const parsed = new URL(rawUrl);
      if (parsed.protocol === 'https:' || parsed.protocol === 'http:') {
        window.open(parsed.toString(), '_blank', 'noopener,noreferrer');
      }
    } catch {
      setToast('Ingen giltig Drive-länk registrerad för denna post ännu.');
    }
  }

  async function handleDrawingSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!drawingNumber.trim() || !drawingTitle.trim()) return;
    setUploading(true);
    try {
      await onUploadDrawing(
        {
          drawing_number: drawingNumber.trim().toUpperCase(),
          discipline,
          title: drawingTitle.trim(),
          revision: revision.trim(),
          externalUrl: drawingUrl.trim() || undefined,
        },
        drawingFile
      );
      setDrawingTitle('');
      setDrawingUrl('');
      setDrawingFile(null);
      setToast(
        `Ritning ${drawingNumber.toUpperCase()} (${revision}) sparad som GÄLLANDE BYGGHANDLING i Google Sheets & Drive — äldre revisioner har arkiverats automatiskt.`
      );
    } finally {
      setUploading(false);
    }
  }

  async function handlePhotoSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!checkpointCode.trim() || !photoTitle.trim()) return;
    setUploading(true);
    try {
      await onUploadPhoto(
        {
          checkpoint_code: checkpointCode.trim().toUpperCase(),
          title: photoTitle.trim(),
          notes: photoNotes.trim(),
          externalUrl: photoUrl.trim() || undefined,
        },
        photoFile
      );
      setPhotoTitle('');
      setPhotoNotes('');
      setPhotoUrl('');
      setPhotoFile(null);
      setToast('Kontrollplansfoto registrerat i Google Sheets & Drive.');
    } finally {
      setUploading(false);
    }
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3 bg-white p-4 rounded-xl border border-slate-200">
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setSubTab('drawings')}
            className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-semibold ${
              subTab === 'drawings'
                ? 'bg-brand-600 text-white'
                : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
            }`}
          >
            <FileText className="w-4 h-4" />
            Ritningsbank ({drawings.filter((d) => d.status === 'gallande').length} gällande)
          </button>
          <button
            type="button"
            onClick={() => setSubTab('photos')}
            className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-semibold ${
              subTab === 'photos'
                ? 'bg-brand-600 text-white'
                : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
            }`}
          >
            <Camera className="w-4 h-4" />
            Kontrollplansfoton ({photos.length})
          </button>
        </div>

        {subTab === 'drawings' && (role === 'byggherre' || role === 'ka') && (
          <label className="flex items-center gap-2 text-xs text-slate-600 cursor-pointer">
            <input
              type="checkbox"
              checked={showArchived}
              onChange={(e) => setShowArchived(e.target.checked)}
              className="rounded border-slate-300"
            />
            Visa arkiverade revisioner (filtreras bort på servern för entreprenörer)
          </label>
        )}
      </div>

      {toast && (
        <div className="p-3.5 rounded-xl bg-emerald-50 border border-emerald-200 text-xs text-emerald-900 font-medium">
          {toast}
        </div>
      )}

      {subTab === 'drawings' ? (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
          <div className="lg:col-span-2 bg-white rounded-xl border border-slate-200 overflow-hidden">
            <div className="p-4 border-b border-slate-200 flex items-center justify-between">
              <h3 className="text-sm font-bold text-slate-900">
                Bygghandlingar (Google Drive + Sheets-register)
              </h3>
              <span className="text-[11px] text-emerald-700 bg-emerald-50 px-2.5 py-1 rounded-full font-semibold inline-flex items-center gap-1">
                <ShieldCheck className="w-3.5 h-3.5" />
                Endast GÄLLANDE för byggare
              </span>
            </div>

            {visibleDrawings.length === 0 ? (
              <div className="p-8 text-center text-xs text-slate-500">
                Inga ritningar uppladdade ännu. Ladda upp här eller be Gemini i chatten lägga upp en
                ritning direkt i Google Sheetet!
              </div>
            ) : (
              <div className="divide-y divide-slate-200">
                {visibleDrawings.map((d) => (
                  <div
                    key={d.id}
                    className={`p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${
                      d.status === 'arkiverad' ? 'bg-slate-50 opacity-70' : 'bg-white'
                    }`}
                  >
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-xs font-mono font-bold px-2 py-0.5 rounded bg-slate-900 text-white">
                          {d.drawing_number}
                        </span>
                        <span className="text-xs font-semibold px-2 py-0.5 rounded bg-slate-100 text-slate-700">
                          {d.discipline} • {d.revision}
                        </span>
                        {d.status === 'gallande' ? (
                          <span className="text-[10px] font-bold px-2 py-0.5 rounded bg-emerald-100 text-emerald-800">
                            GÄLLANDE BYGGHANDLING
                          </span>
                        ) : (
                          <span className="text-[10px] font-bold px-2 py-0.5 rounded bg-slate-200 text-slate-600">
                            ARKIVERAD REVISION
                          </span>
                        )}
                      </div>
                      <p className="text-sm font-semibold text-slate-900 mt-1.5">{d.title}</p>
                      <p className="text-[11px] text-slate-500 mt-0.5">
                        Registrerad {d.uploaded_at.slice(0, 10)}
                      </p>
                    </div>

                    {d.storage_path && (
                      <button
                        type="button"
                        onClick={() => safeOpenUrl(d.storage_path)}
                        className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-brand-600 hover:bg-brand-700 text-white text-xs font-semibold shrink-0"
                      >
                        <ExternalLink className="w-3.5 h-3.5" />
                        Öppna i Drive
                      </button>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>

          {(role === 'byggherre' || role === 'ka') && (
            <div className="bg-white rounded-xl border border-slate-200 p-5 h-fit space-y-4">
              <h3 className="text-sm font-bold text-slate-900 flex items-center gap-2">
                <Upload className="w-4 h-4 text-brand-600" />
                Ny ritningsrevision (Google Drive)
              </h3>
              <form onSubmit={handleDrawingSubmit} className="space-y-3">
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      Ritningsnr
                    </label>
                    <input
                      type="text"
                      required
                      value={drawingNumber}
                      onChange={(e) => setDrawingNumber(e.target.value)}
                      placeholder="A-101"
                      className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      Disciplin
                    </label>
                    <select
                      value={discipline}
                      onChange={(e) => setDiscipline(e.target.value)}
                      className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white"
                    >
                      {DISCIPLINES.map((disc) => (
                        <option key={disc} value={disc}>
                          {disc}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Benämning
                  </label>
                  <input
                    type="text"
                    required
                    value={drawingTitle}
                    onChange={(e) => setDrawingTitle(e.target.value)}
                    placeholder="t.ex. Situationsplan & Grundläggning +2,7m"
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Revision
                  </label>
                  <input
                    type="text"
                    required
                    value={revision}
                    onChange={(e) => setRevision(e.target.value)}
                    placeholder="Rev B"
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Ladda upp PDF (sparas i Drive-mappen)
                  </label>
                  <input
                    type="file"
                    accept="application/pdf,image/*"
                    onChange={(e) => setDrawingFile(e.target.files?.[0] ?? null)}
                    className="w-full text-xs text-slate-600"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1 flex items-center gap-1">
                    <Link2 className="w-3.5 h-3.5" />
                    Eller klistra in befintlig Google Drive-länk
                  </label>
                  <input
                    type="url"
                    value={drawingUrl}
                    onChange={(e) => setDrawingUrl(e.target.value)}
                    placeholder="https://drive.google.com/file/d/..."
                    className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg"
                  />
                </div>
                <button
                  type="submit"
                  disabled={uploading}
                  className="w-full py-2.5 px-4 bg-brand-600 hover:bg-brand-700 text-white text-xs font-semibold rounded-lg disabled:opacity-50"
                >
                  {uploading ? 'Sparar till Drive & Sheets…' : 'Publicera som GÄLLANDE BYGGHANDLING'}
                </button>
              </form>
            </div>
          )}
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
          <div className="lg:col-span-2 bg-white rounded-xl border border-slate-200 p-5">
            <h3 className="text-sm font-bold text-slate-900 mb-4">
              Dokumenterade kontrollpunkter & foton (Google Drive)
            </h3>
            {photos.length === 0 ? (
              <p className="text-xs text-slate-500 py-6 text-center">
                Inga kontrollplansfoton registrerade ännu (t.ex. uppmärkt fiberslang före rivning,
                schaktbotten eller armering).
              </p>
            ) : (
              <div className="space-y-3">
                {photos.map((p) => (
                  <div
                    key={p.id}
                    className="p-3.5 rounded-lg border border-slate-200 flex items-center justify-between gap-3"
                  >
                    <div>
                      <span className="text-[10px] font-mono font-bold px-2 py-0.5 rounded bg-blue-100 text-blue-900">
                        {p.checkpoint_code}
                      </span>
                      <p className="text-sm font-semibold text-slate-900 mt-1">{p.title}</p>
                      {p.notes && <p className="text-xs text-slate-600 mt-0.5">{p.notes}</p>}
                    </div>
                    {p.storage_path && (
                      <button
                        type="button"
                        onClick={() => safeOpenUrl(p.storage_path)}
                        className="px-3 py-1.5 rounded-lg bg-slate-900 text-white text-xs font-semibold shrink-0"
                      >
                        Visa foto
                      </button>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="bg-white rounded-xl border border-slate-200 p-5 h-fit space-y-3">
            <h3 className="text-sm font-bold text-slate-900">Ladda upp egenkontroll / foto</h3>
            <form onSubmit={handlePhotoSubmit} className="space-y-3">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Kontrollpunkt
                </label>
                <input
                  type="text"
                  required
                  value={checkpointCode}
                  onChange={(e) => setCheckpointCode(e.target.value)}
                  placeholder="KP-RIV-01"
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Rubrik</label>
                <input
                  type="text"
                  required
                  value={photoTitle}
                  onChange={(e) => setPhotoTitle(e.target.value)}
                  placeholder="t.ex. Fiberslang uppmärkt och skyddad"
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Notering</label>
                <textarea
                  rows={2}
                  value={photoNotes}
                  onChange={(e) => setPhotoNotes(e.target.value)}
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                />
              </div>
              <input
                type="file"
                accept="image/*,application/pdf"
                onChange={(e) => setPhotoFile(e.target.files?.[0] ?? null)}
                className="w-full text-xs text-slate-600"
              />
              <input
                type="url"
                value={photoUrl}
                onChange={(e) => setPhotoUrl(e.target.value)}
                placeholder="Eller klistra in Google Drive-länk"
                className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg"
              />
              <button
                type="submit"
                disabled={uploading}
                className="w-full py-2.5 px-4 bg-brand-600 hover:bg-brand-700 text-white text-xs font-semibold rounded-lg disabled:opacity-50"
              >
                {uploading ? 'Sparar…' : 'Spara kontrollfoto'}
              </button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
