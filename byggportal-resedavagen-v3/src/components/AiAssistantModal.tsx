'use client';

import React, { useState } from 'react';
import { Bot, Mic, MicOff, Plus, Sparkles, X } from 'lucide-react';
import type { CalendarEvent, RoadClosure, Task, UserRole } from '@/types/portal';

interface SuggestedTask {
  title: string;
  description: string;
  trade: string;
  priority: 1 | 2 | 3;
  due_date: string | null;
}

interface AiAssistantModalProps {
  role: UserRole;
  tasks: Task[];
  events: CalendarEvent[];
  closures: RoadClosure[];
  onClose: () => void;
  onAddKanbanTask: (task: Omit<Task, 'id' | 'position'>) => Promise<void>;
}

export function AiAssistantModal({
  role,
  tasks,
  events,
  closures,
  onClose,
  onAddKanbanTask,
}: AiAssistantModalProps) {
  const [mode, setMode] = useState<'voice_to_kanban' | 'clash_analysis' | 'review_quote_ata'>(
    'voice_to_kanban'
  );
  const [input, setInput] = useState('');
  const [listening, setListening] = useState(false);
  const [loading, setLoading] = useState(false);
  const [analysisText, setAnalysisText] = useState<string | null>(null);
  const [suggestedTasks, setSuggestedTasks] = useState<SuggestedTask[]>([]);
  const [error, setError] = useState<string | null>(null);

  function toggleSpeechDictation() {
    const SpeechRecognitionCtor =
      (window as unknown as { SpeechRecognition?: new () => unknown; webkitSpeechRecognition?: new () => unknown })
        .SpeechRecognition ||
      (window as unknown as { webkitSpeechRecognition?: new () => unknown }).webkitSpeechRecognition;

    if (!SpeechRecognitionCtor) {
      setError('Din webbläsare saknar stöd för röstinmatning — skriv eller klistra in texten nedan.');
      return;
    }

    if (listening) {
      setListening(false);
      return;
    }

    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const recognition: any = new SpeechRecognitionCtor();
    recognition.lang = 'sv-SE';
    recognition.interimResults = false;
    setListening(true);
    recognition.onresult = (event: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => {
      const transcript = event.results?.[0]?.[0]?.transcript ?? '';
      setInput((prev) => (prev ? `${prev} ${transcript}` : transcript));
      setListening(false);
    };
    recognition.onerror = () => setListening(false);
    recognition.onend = () => setListening(false);
    recognition.start();
  }

  async function handleRunAi(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setAnalysisText(null);
    setSuggestedTasks([]);

    const effectiveInput =
      mode === 'clash_analysis' && !input.trim()
        ? 'Analysera aktuella kalenderbokningar, vägavstängningar och Kanban-kort efter krockar.'
        : input.trim();

    if (!effectiveInput) return;

    const contextSummary =
      mode === 'clash_analysis'
        ? JSON.stringify({
            tasks: tasks.map((t) => ({
              title: t.title,
              status: t.status,
              trade: t.trade,
              due_date: t.due_date,
            })),
            events: events.map((ev) => ({
              title: ev.title,
              type: ev.event_type,
              starts_at: ev.starts_at,
              heavy: ev.requires_heavy_transport,
            })),
            closures,
          })
        : undefined;

    setLoading(true);
    try {
      const res = await fetch('/api/ai', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ mode, input: effectiveInput, contextSummary }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error ?? 'Kunde inte kontakta AI-Projektledaren.');
      }

      if (mode === 'voice_to_kanban') {
        setAnalysisText(data.summary ?? null);
        setSuggestedTasks(data.suggestedTasks ?? []);
      } else {
        setAnalysisText(data.analysis ?? '');
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Ett fel uppstod.');
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="fixed inset-0 z-50 bg-slate-900/60 flex items-center justify-center p-4">
      <div className="bg-white rounded-2xl max-w-2xl w-full shadow-2xl overflow-hidden max-h-[90vh] flex flex-col">
        <div className="bg-brand-700 text-white p-5 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="p-2 bg-white/10 rounded-xl">
              <Bot className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-base font-bold">AI-Projektledare (Server-side API)</h3>
              <p className="text-xs text-emerald-100">
                Förankrad i DP 638, Velamsund 1:96 & Frentabs VA-tider • Inga API-nycklar i klienten
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg hover:bg-white/10 transition"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-5 space-y-4 overflow-y-auto">
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => setMode('voice_to_kanban')}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold ${
                mode === 'voice_to_kanban'
                  ? 'bg-brand-600 text-white'
                  : 'bg-slate-100 text-slate-700'
              }`}
            >
              🎙️ Röst / Fältnotis → Kanban
            </button>
            <button
              type="button"
              onClick={() => setMode('clash_analysis')}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold ${
                mode === 'clash_analysis'
                  ? 'bg-brand-600 text-white'
                  : 'bg-slate-100 text-slate-700'
              }`}
            >
              ⚠️ Krockanalys (Kalender & Väg)
            </button>
            {role === 'byggherre' && (
              <button
                type="button"
                onClick={() => setMode('review_quote_ata')}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold ${
                  mode === 'review_quote_ata'
                    ? 'bg-emerald-950 text-white'
                    : 'bg-slate-100 text-slate-700'
                }`}
              >
                🔒 Offert- & ÄTA-granskning (Byggherre)
              </button>
            )}
          </div>

          <form onSubmit={handleRunAi} className="space-y-3">
            <div className="relative">
              <textarea
                rows={4}
                value={input}
                onChange={(e) => setInput(e.target.value)}
                placeholder={
                  mode === 'voice_to_kanban'
                    ? 'Diktera eller skriv t.ex.: "Elektrikern måste dra 16A och nätverkskabel fram till fasadmätarskåpet innan vi stänger schakten på fredag…"'
                    : mode === 'review_quote_ata'
                      ? 'Klistra in offerttext eller ÄTA-krav från entreprenör för granskning…'
                      : 'Valfri fråga inför krockanalys (lämna tomt för att granska hela kalendern & Kanban direkt)…'
                }
                className="w-full p-3.5 text-sm border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-brand-500"
              />
              {mode === 'voice_to_kanban' && (
                <button
                  type="button"
                  onClick={toggleSpeechDictation}
                  className={`absolute right-3 bottom-3 p-2 rounded-lg text-xs font-semibold inline-flex items-center gap-1 ${
                    listening
                      ? 'bg-red-600 text-white animate-pulse'
                      : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                  }`}
                >
                  {listening ? <MicOff className="w-4 h-4" /> : <Mic className="w-4 h-4" />}
                  {listening ? 'Lyssnar…' : 'Diktera'}
                </button>
              )}
            </div>

            <button
              type="submit"
              disabled={loading}
              className="w-full py-2.5 px-4 bg-brand-600 hover:bg-brand-700 text-white text-xs font-semibold rounded-xl inline-flex items-center justify-center gap-2 disabled:opacity-50"
            >
              <Sparkles className="w-4 h-4" />
              {loading ? 'AI-Projektledaren analyserar…' : 'Kör analys via /api/ai'}
            </button>
          </form>

          {error && (
            <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-xs text-red-700">
              {error}
            </div>
          )}

          {analysisText && (
            <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 text-xs text-slate-800 whitespace-pre-wrap leading-relaxed">
              {analysisText}
            </div>
          )}

          {suggestedTasks.length > 0 && (
            <div className="space-y-2">
              <h4 className="text-xs font-bold uppercase text-slate-500">
                Föreslagna Kanban-kort (klicka för att lägga in direkt)
              </h4>
              {suggestedTasks.map((st, idx) => (
                <div
                  key={idx}
                  className="p-3 rounded-xl border border-emerald-200 bg-emerald-50/50 flex items-center justify-between gap-3"
                >
                  <div className="text-xs">
                    <span className="font-bold text-brand-700 mr-2">[{st.trade}]</span>
                    <strong className="text-slate-900">{st.title}</strong>
                    <p className="text-slate-600 mt-0.5">{st.description}</p>
                  </div>
                  <button
                    type="button"
                    onClick={async () => {
                      await onAddKanbanTask({
                        title: st.title,
                        description: st.description,
                        status: 'todo',
                        trade: st.trade,
                        priority: st.priority ?? 2,
                        assignee_id: null,
                        assignee_label: null,
                        start_date: null,
                        due_date: st.due_date ?? null,
                      });
                      setSuggestedTasks((prev) => prev.filter((_, i) => i !== idx));
                    }}
                    className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-brand-600 text-white text-xs font-semibold shrink-0"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    Lägg till
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
