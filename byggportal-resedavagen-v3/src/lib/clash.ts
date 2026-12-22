import type { CalendarEvent, RoadClosure } from '@/types/portal';

export interface ClashWarning {
  closureTitle: string;
  severity: 'critical' | 'warning';
  reason: string;
}

/**
 * Kontrollerar om ett datum (YYYY-MM-DD) ligger inom ett aktivt vägavstängningsdatum
 * och på en veckodag som träffas av regeln MON 06:30 - FRI 13:00 (måndag–fredag).
 */
export function getDayClosures(dateIso: string, closures: RoadClosure[]): RoadClosure[] {
  const dayObj = new Date(`${dateIso}T12:00:00`);
  const dayOfWeek = dayObj.getDay(); // 0=Sön, 1=Mån ... 5=Fre, 6=Lör
  if (dayOfWeek === 0 || dayOfWeek === 6) {
    return [];
  }
  return closures.filter((c) => dateIso >= c.active_from && dateIso <= c.active_to);
}

/**
 * Utvärderar exakt om en kalenderhändelse krockar med Frentabs sammanhängande
 * vägavstängning (Måndag 06:30 -> Fredag 13:00 i lokal tid).
 */
export function evaluateEventClash(
  event: Pick<CalendarEvent, 'starts_at' | 'ends_at' | 'event_type' | 'requires_heavy_transport'>,
  closures: RoadClosure[]
): ClashWarning | null {
  const start = new Date(event.starts_at);
  const end = new Date(event.ends_at);
  if (Number.isNaN(start.getTime()) || Number.isNaN(end.getTime())) return null;

  const startDateIso = start.toISOString().slice(0, 10);
  const endDateIso = end.toISOString().slice(0, 10);

  for (const closure of closures) {
    if (endDateIso < closure.active_from || startDateIso > closure.active_to) {
      continue;
    }

    // Kontrollera om intervallet infaller under avstängt fönster: Mån 06:30 -> Fre 13:00
    if (overlapsMon0630ToFri1300(start, end)) {
      const isCritical = event.requires_heavy_transport || event.event_type === 'leverans';
      return {
        closureTitle: closure.title,
        severity: isCritical ? 'critical' : 'warning',
        reason: isCritical
          ? `KROCK MED VÄGAVSTÄNGNING: Tung transport/leverans bokad under aktiv avstängning (${closure.weekly_rule}). Samråd krävs med Frentab (omradec@frentab.se) eller flytta till fre efter 13:00.`
          : `Pågående vägarbete (${closure.weekly_rule}): Endast gångpassage till fastigheten och 3 m arbetsyta mot väg nyttjas av entreprenaden.`,
      };
    }
  }

  return null;
}

function overlapsMon0630ToFri1300(start: Date, end: Date): boolean {
  // Stega timvis (eller kontrollera start/slut) över händelsens spann
  const stepMs = 30 * 60 * 1000;
  for (let t = start.getTime(); t <= end.getTime(); t += stepMs) {
    if (isInstantInsideMon0630ToFri1300(new Date(t))) {
      return true;
    }
  }
  return isInstantInsideMon0630ToFri1300(end);
}

function isInstantInsideMon0630ToFri1300(d: Date): boolean {
  const day = d.getDay(); // 0=Sun, 1=Mon, 2=Tue, 3=Wed, 4=Thu, 5=Fri, 6=Sat
  const minutes = d.getHours() * 60 + d.getMinutes();

  if (day === 0 || day === 6) return false; // Helg = öppen väg
  if (day === 1) return minutes >= 6 * 60 + 30; // Måndag från 06:30
  if (day >= 2 && day <= 4) return true; // Tisdag–Torsdag dygnets alla timmar
  if (day === 5) return minutes < 13 * 60; // Fredag fram till 13:00
  return false;
}
