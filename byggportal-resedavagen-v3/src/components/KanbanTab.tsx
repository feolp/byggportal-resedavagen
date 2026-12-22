'use client';

import React, { useState } from 'react';
import { GripVertical, MessageSquare, Plus, Trash2 } from 'lucide-react';
import {
  KANBAN_COLUMNS,
  TRADES,
  type Task,
  type TaskComment,
  type TaskStatus,
  type UserRole,
} from '@/types/portal';

interface KanbanTabProps {
  role: UserRole;
  tasks: Task[];
  comments: TaskComment[];
  onCreateTask: (task: Omit<Task, 'id' | 'position'>) => Promise<void>;
  onMoveTask: (taskId: string, status: TaskStatus) => Promise<void>;
  onDeleteTask: (taskId: string) => Promise<void>;
  onAddComment: (taskId: string, body: string) => Promise<void>;
}

export function KanbanTab({
  role,
  tasks,
  comments,
  onCreateTask,
  onMoveTask,
  onDeleteTask,
  onAddComment,
}: KanbanTabProps) {
  const [tradeFilter, setTradeFilter] = useState<string>('ALLA');
  const [showNewModal, setShowNewModal] = useState(false);
  const [selectedTask, setSelectedTask] = useState<Task | null>(null);
  const [draggedTaskId, setDraggedTaskId] = useState<string | null>(null);

  // Ny uppgift-formulär
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [trade, setTrade] = useState<string>('Rivning');
  const [priority, setPriority] = useState<1 | 2 | 3>(2);
  const [dueDate, setDueDate] = useState('');
  const [assigneeLabel, setAssigneeLabel] = useState('');
  const [commentBody, setCommentBody] = useState('');

  const filteredTasks =
    tradeFilter === 'ALLA' ? tasks : tasks.filter((t) => t.trade === tradeFilter);

  async function handleCreateSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!title.trim()) return;
    await onCreateTask({
      title: title.trim(),
      description: description.trim() || null,
      status: 'todo',
      trade,
      priority,
      assignee_id: null,
      assignee_label: assigneeLabel.trim() || null,
      start_date: null,
      due_date: dueDate || null,
    });
    setTitle('');
    setDescription('');
    setDueDate('');
    setAssigneeLabel('');
    setShowNewModal(false);
  }

  async function handleCommentSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!selectedTask || !commentBody.trim()) return;
    await onAddComment(selectedTask.id, commentBody.trim());
    setCommentBody('');
  }

  const priorityBadge = (p: 1 | 2 | 3) => {
    if (p === 1) return <span className="px-2 py-0.5 rounded bg-red-100 text-red-800 text-[10px] font-bold">HÖG</span>;
    if (p === 3) return <span className="px-2 py-0.5 rounded bg-slate-100 text-slate-600 text-[10px] font-semibold">LÅG</span>;
    return <span className="px-2 py-0.5 rounded bg-amber-100 text-amber-800 text-[10px] font-semibold">NORMAL</span>;
  };

  return (
    <div className="space-y-4">
      {/* Verktygsrad: Yrkesfilter + Ny uppgift */}
      <div className="flex flex-wrap items-center justify-between gap-3 bg-white p-4 rounded-xl border border-slate-200">
        <div className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            onClick={() => setTradeFilter('ALLA')}
            className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition ${
              tradeFilter === 'ALLA'
                ? 'bg-brand-600 text-white'
                : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
            }`}
          >
            Alla yrken ({tasks.length})
          </button>
          {TRADES.map((t) => (
            <button
              key={t}
              type="button"
              onClick={() => setTradeFilter(t)}
              className={`px-3 py-1.5 rounded-lg text-xs font-medium transition ${
                tradeFilter === t
                  ? 'bg-brand-600 text-white'
                  : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
              }`}
            >
              {t}
            </button>
          ))}
        </div>

        {(role === 'byggherre' || role === 'ka') && (
          <button
            type="button"
            onClick={() => setShowNewModal(true)}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-brand-600 hover:bg-brand-700 text-white text-xs font-semibold rounded-lg"
          >
            <Plus className="w-4 h-4" />
            Ny uppgift
          </button>
        )}
      </div>

      {/* 4 Kanban-kolumner med dra-och-släpp + mobilvänlig statusväljare */}
      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-4">
        {KANBAN_COLUMNS.map((col) => {
          const colTasks = filteredTasks.filter((t) => t.status === col.id);
          return (
            <div
              key={col.id}
              onDragOver={(e) => e.preventDefault()}
              onDrop={() => {
                if (draggedTaskId) {
                  onMoveTask(draggedTaskId, col.id);
                  setDraggedTaskId(null);
                }
              }}
              className={`bg-slate-100/90 rounded-xl p-3 border-t-4 ${col.accent} min-h-[420px] flex flex-col`}
            >
              <div className="flex items-center justify-between mb-3 px-1">
                <h3 className="text-xs font-bold uppercase tracking-wider text-slate-700">
                  {col.label}
                </h3>
                <span className="text-xs font-bold px-2 py-0.5 rounded-full bg-white text-slate-700 border border-slate-200">
                  {colTasks.length}
                </span>
              </div>

              <div className="space-y-2.5 flex-1">
                {colTasks.length === 0 ? (
                  <div className="border border-dashed border-slate-300 rounded-lg p-6 text-center text-xs text-slate-400">
                    Inga kort här. Dra hit ett kort eller skapa en ny uppgift.
                  </div>
                ) : (
                  colTasks.map((task) => {
                    const taskCommentsCount = comments.filter((c) => c.task_id === task.id).length;
                    return (
                      <div
                        key={task.id}
                        draggable
                        onDragStart={() => setDraggedTaskId(task.id)}
                        className="bg-white rounded-lg p-3.5 shadow-sm border border-slate-200 hover:border-brand-500 transition cursor-grab active:cursor-grabbing"
                      >
                        <div className="flex items-center justify-between gap-2 mb-1.5">
                          <span className="px-2 py-0.5 rounded bg-emerald-50 text-brand-700 text-[10px] font-semibold">
                            {task.trade}
                          </span>
                          <div className="flex items-center gap-1">
                            {priorityBadge(task.priority)}
                            <GripVertical className="w-3.5 h-3.5 text-slate-300" />
                          </div>
                        </div>

                        <button
                          type="button"
                          onClick={() => setSelectedTask(task)}
                          className="text-left w-full"
                        >
                          <h4 className="text-sm font-semibold text-slate-900 hover:text-brand-600">
                            {task.title}
                          </h4>
                          {task.description && (
                            <p className="text-xs text-slate-500 line-clamp-2 mt-1">
                              {task.description}
                            </p>
                          )}
                        </button>

                        <div className="flex items-center justify-between mt-3 pt-2 border-t border-slate-100 text-[11px] text-slate-500">
                          <div className="flex items-center gap-2">
                            {task.due_date && <span>📅 {task.due_date}</span>}
                            <button
                              type="button"
                              onClick={() => setSelectedTask(task)}
                              className="inline-flex items-center gap-1 hover:text-brand-600"
                            >
                              <MessageSquare className="w-3.5 h-3.5" />
                              {taskCommentsCount}
                            </button>
                          </div>

                          {/* Mobilvänlig snabbstatus */}
                          <select
                            aria-label="Ändra kolumn"
                            value={task.status}
                            onChange={(e) => onMoveTask(task.id, e.target.value as TaskStatus)}
                            className="text-[11px] bg-slate-50 border border-slate-200 rounded px-1.5 py-0.5"
                          >
                            {KANBAN_COLUMNS.map((c) => (
                              <option key={c.id} value={c.id}>
                                {c.label}
                              </option>
                            ))}
                          </select>
                        </div>
                      </div>
                    );
                  })
                )}
              </div>
            </div>
          );
        })}
      </div>

      {/* Modal: Skapa ny uppgift */}
      {showNewModal && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-lg w-full p-6 space-y-4 shadow-xl">
            <h3 className="text-base font-bold text-slate-900">Ny Kanban-uppgift</h3>
            <form onSubmit={handleCreateSubmit} className="space-y-3">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Rubrik</label>
                <input
                  type="text"
                  required
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="t.ex. Märk upp och skydda befintlig fiberslang före rivning"
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Beskrivning / Kontrollkrav
                </label>
                <textarea
                  rows={3}
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="Detaljer, mått eller hänvisning till ritning/kontrollpunkt…"
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                />
              </div>
              <div className="grid grid-cols-3 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Yrke</label>
                  <select
                    value={trade}
                    onChange={(e) => setTrade(e.target.value)}
                    className="w-full px-2.5 py-2 text-sm border border-slate-300 rounded-lg bg-white"
                  >
                    {TRADES.map((t) => (
                      <option key={t} value={t}>
                        {t}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Prioritet
                  </label>
                  <select
                    value={priority}
                    onChange={(e) => setPriority(Number(e.target.value) as 1 | 2 | 3)}
                    className="w-full px-2.5 py-2 text-sm border border-slate-300 rounded-lg bg-white"
                  >
                    <option value={1}>1 – Hög</option>
                    <option value={2}>2 – Normal</option>
                    <option value={3}>3 – Låg</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Slutdatum
                  </label>
                  <input
                    type="date"
                    value={dueDate}
                    onChange={(e) => setDueDate(e.target.value)}
                    className="w-full px-2.5 py-2 text-sm border border-slate-300 rounded-lg"
                  />
                </div>
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Ansvarig / Entreprenör (valfritt)
                </label>
                <input
                  type="text"
                  value={assigneeLabel}
                  onChange={(e) => setAssigneeLabel(e.target.value)}
                  placeholder="t.ex. Elektriker / Markentreprenör"
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                />
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowNewModal(false)}
                  className="px-4 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-100 rounded-lg"
                >
                  Avbryt
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 text-xs font-semibold bg-brand-600 text-white rounded-lg hover:bg-brand-700"
                >
                  Spara kort
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal: Kortdetaljer & Kommentarer */}
      {selectedTask && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-lg w-full p-6 space-y-4 shadow-xl max-h-[88vh] overflow-y-auto">
            <div className="flex items-start justify-between gap-3">
              <div>
                <span className="px-2 py-0.5 rounded bg-emerald-50 text-brand-700 text-xs font-semibold">
                  {selectedTask.trade}
                </span>
                <h3 className="text-lg font-bold text-slate-900 mt-1">{selectedTask.title}</h3>
              </div>
              {(role === 'byggherre' || role === 'ka') && (
                <button
                  type="button"
                  onClick={async () => {
                    await onDeleteTask(selectedTask.id);
                    setSelectedTask(null);
                  }}
                  className="p-2 text-red-600 hover:bg-red-50 rounded-lg"
                  title="Ta bort kort"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              )}
            </div>

            {selectedTask.description && (
              <p className="text-sm text-slate-700 whitespace-pre-wrap bg-slate-50 p-3 rounded-lg border border-slate-100">
                {selectedTask.description}
              </p>
            )}

            <div className="space-y-2 pt-2 border-t border-slate-200">
              <h4 className="text-xs font-bold uppercase text-slate-500">Fältkommentarer</h4>
              <div className="space-y-2 max-h-48 overflow-y-auto">
                {comments
                  .filter((c) => c.task_id === selectedTask.id)
                  .map((c) => (
                    <div key={c.id} className="p-2.5 bg-slate-50 rounded-lg text-xs">
                      <div className="flex justify-between text-slate-500 mb-1">
                        <strong className="text-slate-800">{c.author_name}</strong>
                        <span>{new Date(c.created_at).toLocaleString('sv-SE')}</span>
                      </div>
                      <p className="text-slate-700">{c.body}</p>
                    </div>
                  ))}
              </div>

              <form onSubmit={handleCommentSubmit} className="flex gap-2 pt-2">
                <input
                  type="text"
                  value={commentBody}
                  onChange={(e) => setCommentBody(e.target.value)}
                  placeholder="Skriv en kommentar eller avvikelsenotering…"
                  className="flex-1 px-3 py-2 text-xs border border-slate-300 rounded-lg"
                />
                <button
                  type="submit"
                  className="px-3.5 py-2 bg-brand-600 text-white text-xs font-semibold rounded-lg"
                >
                  Skicka
                </button>
              </form>
            </div>

            <div className="flex justify-end pt-2">
              <button
                type="button"
                onClick={() => setSelectedTask(null)}
                className="px-4 py-2 text-xs font-semibold bg-slate-100 hover:bg-slate-200 rounded-lg"
              >
                Stäng
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
