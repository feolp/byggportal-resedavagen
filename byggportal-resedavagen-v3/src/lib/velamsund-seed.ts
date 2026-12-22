import type { RoadClosure, SiteInfoItem } from '@/types/portal';

/**
 * Verifierad byggplats- och fastighetsdata för Resedavägen 3 (Nacka Velamsund 1:96).
 * Används av 1-klicksknappen i Byggplats-modulen samt som förhandsgranskningsdata.
 * Innehåller INGEN privat bank-, låne- eller kassaflödesdata.
 */
export const VELAMSUND_SITE_INFO_SEED: Omit<SiteInfoItem, 'id'>[] = [
  {
    category: 'fastighet',
    title: 'Fastighet & Byggrätt (DP 638)',
    content:
      'Resedavägen 3, 132 50 Saltsjö-Boo (Nacka Velamsund 1:96). Tomtyta: 2 536 m². Friliggande huvudbyggnad: max 140 m² BYA vid 8,0 m nockhöjd, alternativt max 180 m² BYA vid 6,5 m nockhöjd. Komplementbyggnader: totalt max 70 m² (största enskilda max 40 m², nockhöjd 4,5 m). Lägsta grundläggningsnivå mot översvämning: +2,7 m (RH2000).',
    metadata: {
      fastighetsbeteckning: 'Nacka Velamsund 1:96',
      tomtyta_kvm: 2536,
      detaljplan: 'DP 638',
      min_grundlaggning_rh2000: 2.7,
    },
    sort_order: 1,
  },
  {
    category: 'va_vag',
    title: 'Kommunalt VA & Vägavstängning (Område C – Sommarbo)',
    content:
      'Utbyggs av Nacka Vatten och Avfall (PL Emma Nilsson, BL Jimmy With) med Frentab Entreprenad (PC Daniel Englund, AL Erik Lundell, omradec@frentab.se, jour 070-329 60 59). Resedavägen preliminärt planerad till november 2027. Under aktivt vägarbete är gatan avstängd vardagar mån 06:30 – fre 13:00 (öppen helger) och ca 3 m in på tomten mot väg nyttjas tillfälligt. Samråd med STvF och Frentab krävs vid bygglov under pågående arbete.',
    metadata: {
      entreprenor: 'Frentab Entreprenad',
      email: 'omradec@frentab.se',
      jour: '070-329 60 59',
      avstangning: 'Mån 06:30 – Fre 13:00',
    },
    sort_order: 2,
  },
  {
    category: 'varning',
    title: 'VARNING: Enskilt vatten i befintlig borrad brunn',
    content:
      'Provtagning (SGS rapport 26412450 / 26412556, 2026-09-16) för befintlig borrad brunn är noterad som OTJÄNLIGT. Får ej användas som dricksvatten på byggarbetsplatsen.',
    metadata: {
      status: 'otjanligt',
      rapport: 'SGS 26412450 / 26412556',
      datum: '2026-09-16',
    },
    sort_order: 3,
  },
  {
    category: 'el_fiber',
    title: 'Befintlig fiber & Elkrav (Boo Energi / Tibber)',
    content:
      '1) Aktiv fiber finns indragen — slangen SKA märkas upp och sparas vid rivning (~25 000 kr besparing). 2) Elkrav nybyggnation: 16 A fasfördelning + Wi-Fi/nätverk fram till fasadmätarskåp (för HAN-port / Tibber Pulse / lastbalansering). Nätägare: Boo Energi (08-747 51 70, kundservice@booenergi.se).',
    metadata: {
      spara_fiber: true,
      elnat: 'Boo Energi',
      krav: '16 A fasfördelning + Wi-Fi/nätverk till fasadmätarskåp',
    },
    sort_order: 4,
  },
  {
    category: 'kontakt',
    title: 'Vägsamfällighet (STvF, Nacka Velamsund GA:2)',
    content:
      'Sommarbo-Tegelö vägsamfällighetsförening (stvf.styrelse@gmail.com). Utdebitering 13 500 kr/år (2026–2027: 6 500 kr drift + 7 000 kr VS/belysning) samt slitageavgift på 8 000 kr vid nybyggnation. Resedavägen planeras även öppnas upp ned mot Rosenvägen.',
    metadata: {
      ga: 'Nacka Velamsund GA:2',
      email: 'stvf.styrelse@gmail.com',
      slitageavgift_kr: 8000,
    },
    sort_order: 5,
  },
];

export const VELAMSUND_ROAD_CLOSURES_SEED: Omit<RoadClosure, 'id'>[] = [
  {
    title: 'Preliminärt VA- & vägarbete Resedavägen (Område C)',
    source: 'Frentab Entreprenad / NVOA',
    active_from: '2027-11-01',
    active_to: '2027-11-30',
    weekly_rule: 'MON 06:30 - FRI 13:00',
    notes:
      'Vägen avstängd sammanhängande mån 06:30 – fre 13:00 (öppen fre 13:00 – mån 06:30). Endast gångpassage; ca 3 m in på tomten nyttjas tillfälligt mot väg.',
  },
];
