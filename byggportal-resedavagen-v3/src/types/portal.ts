export type UserRole = 'byggherre' | 'ka' | 'entreprenor';
export type TaskStatus = 'backlog' | 'todo' | 'in_progress' | 'done';
export type DrawingStatus = 'gallande' | 'arkiverad';
export type AtaStatus = 'forslag' | 'godkand' | 'avslagen';

export const TRADES = [
  'Rivning',
  'Mark/VA',
  'Grund',
  'Stomme',
  'El',
  'VVS',
  'KA',
  'Övrigt',
] as const;

export const KANBAN_COLUMNS: { id: TaskStatus; label: string; accent: string }[] = [
  { id: 'backlog', label: 'Backlog / Planering', accent: 'border-slate-300' },
  { id: 'todo', label: 'Att göra', accent: 'border-amber-400' },
  { id: 'in_progress', label: 'Pågående', accent: 'border-blue-500' },
  { id: 'done', label: 'Klart / Kontrollerat', accent: 'border-emerald-500' },
];

export const DISCIPLINES = ['A', 'K', 'VVS', 'EL', 'Mark', 'Kontrollplan'] as const;

export const BUDGET_CATEGORIES = [
  'Tomt & Lagfart',
  'Rivning & Återvinning',
  'Mark, Sprängning & VA',
  'Grundläggning (+2,7m RH2000)',
  'Husleverans & Stomme',
  'El, Fiber & Smart styrning',
  'VVS & Värme',
  'Bygglov, KA & Avgifter',
  'Likvid Buffert',
] as const;

export interface Profile {
  id: string;
  role: UserRole;
  full_name: string;
  company: string | null;
  trade: string | null;
  phone: string | null;
  email: string | null;
  created_at?: string;
}

export interface SiteInfoItem {
  id: string;
  category: 'fastighet' | 'va_vag' | 'el_fiber' | 'varning' | 'kontakt';
  title: string;
  content: string;
  metadata: Record<string, unknown>;
  sort_order: number;
  updated_at?: string;
}

export interface Task {
  id: string;
  title: string;
  description: string | null;
  status: TaskStatus;
  trade: string;
  priority: 1 | 2 | 3;
  assignee_id: string | null;
  assignee_label: string | null;
  start_date: string | null;
  due_date: string | null;
  position: number;
  created_at?: string;
}

export interface TaskComment {
  id: string;
  task_id: string;
  author_id: string | null;
  author_name: string;
  body: string;
  created_at: string;
}

export interface CalendarEvent {
  id: string;
  title: string;
  description: string | null;
  event_type: 'arbete' | 'leverans' | 'besiktning' | 'mote' | 'milstolpe';
  trade: string | null;
  starts_at: string;
  ends_at: string;
  requires_heavy_transport: boolean;
  task_id: string | null;
}

export interface RoadClosure {
  id: string;
  title: string;
  source: string;
  active_from: string; // YYYY-MM-DD
  active_to: string;   // YYYY-MM-DD
  weekly_rule: string; // e.g. 'MON 06:30 - FRI 13:00'
  notes: string | null;
}

export interface Drawing {
  id: string;
  drawing_number: string;
  discipline: string;
  title: string;
  revision: string;
  status: DrawingStatus;
  storage_path: string;
  file_size_bytes: number | null;
  uploaded_at: string;
}

export interface InspectionPhoto {
  id: string;
  checkpoint_code: string;
  title: string;
  notes: string | null;
  storage_path: string;
  task_id: string | null;
  uploaded_by_name: string | null;
  uploaded_at: string;
}

export interface BudgetItem {
  id: string;
  category: string;
  title: string;
  budgeted_sek: number;
  committed_sek: number;
  actual_sek: number;
  vendor: string | null;
  notes: string | null;
}

export interface AtaLog {
  id: string;
  ata_number: string;
  title: string;
  description: string | null;
  contractor: string | null;
  amount_sek: number;
  status: AtaStatus;
  budget_item_id: string | null;
  decided_at: string | null;
  created_at: string;
}

export interface CashflowEntry {
  id: string;
  entry_date: string;
  description: string;
  amount_sek: number;
  account_label: string;
  is_forecast: boolean;
}

export interface InitialPortalPayload {
  isConfigured: boolean;
  profile: Profile;
  profiles: Profile[];
  siteInfo: SiteInfoItem[];
  tasks: Task[];
  comments: TaskComment[];
  events: CalendarEvent[];
  closures: RoadClosure[];
  drawings: Drawing[];
  photos: InspectionPhoto[];
  budgetItems: BudgetItem[];
  ataLogs: AtaLog[];
  cashflowEntries: CashflowEntry[];
}
