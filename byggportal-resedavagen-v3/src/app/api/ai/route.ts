import { cookies } from 'next/headers';
import { NextResponse } from 'next/server';
import { z } from 'zod';
import { isAuthConfigured, SESSION_COOKIE_NAME, verifySession } from '@/lib/auth';
import { TRADES } from '@/types/portal';

const AiRequestSchema = z.object({
  mode: z.enum(['voice_to_kanban', 'review_quote_ata', 'clash_analysis']),
  input: z.string().min(2).max(12000),
  contextSummary: z.string().max(8000).optional(),
});

const RESEDAVAGEN_SYSTEM_CONTEXT = `Du är AI-Projektledare för byggprojektet på Resedavägen 3, 132 50 Saltsjö-Boo (Nacka Velamsund 1:96).
Svara alltid på saklig, tydlig svenska.

Verifierade projektfakta att ta hänsyn till:
- Detaljplan DP 638: Tomt 2 536 m². Friliggande huvudbyggnad max 140 m² BYA vid 8,0 m nockhöjd ELLER max 180 m² BYA vid 6,5 m nockhöjd. Komplementbyggnader max 70 m² totalt (största max 40 m², nockhöjd 4,5 m). Lägsta grundläggningsnivå mot översvämning: +2,7 m (RH2000).
- VA & Väg (Område C – Sommarbo): Nacka Vatten och Avfall + Frentab Entreprenad (omradec@frentab.se, jour 070-329 60 59). Preliminärt arbete på Resedavägen november 2027. Under aktivt arbete är vägen avstängd sammanhängande MÅN 06:30 – FRE 13:00 (öppen helger) och ca 3 m in på tomten mot väg nyttjas tillfälligt.
- Kritiska byggplatsregler:
  1) Befintlig borrad brunn har otjänligt vatten (SGS rapport 26412450 / 26412556).
  2) Aktiv fiber finns indragen — slangen SKA märkas upp och sparas vid rivning (~25 000 kr besparing).
  3) Elkrav nybyggnation (Boo Energi): 16 A fasfördelning + Wi-Fi/nätverk fram till fasadmätarskåp för Tibber Pulse / lastbalansering.
  4) Vägsamfällighet STvF (Velamsund GA:2): Slitageavgift 8 000 kr vid nybyggnation.`;

export async function POST(request: Request) {
  try {
    const json = await request.json();
    const parsed = AiRequestSchema.safeParse(json);
    if (!parsed.success) {
      return NextResponse.json(
        { error: 'Ogiltigt anrop till AI-Projektledaren.', details: parsed.error.flatten() },
        { status: 400 }
      );
    }

    const { mode, input, contextSummary } = parsed.data;

    // Server-side autentisering och RBAC
    const cookieStore = await cookies();
    const session = await verifySession(cookieStore.get(SESSION_COOKIE_NAME)?.value);

    if (isAuthConfigured() && !session) {
      return NextResponse.json({ error: 'Ej inloggad.' }, { status: 401 });
    }

    if (mode === 'review_quote_ata' && session && session.role !== 'byggherre') {
      return NextResponse.json(
        { error: 'Åtkomst nekad: Offert- och ÄTA-granskning är låst till Byggherre.' },
        { status: 403 }
      );
    }

    const apiKey = process.env.GEMINI_API_KEY;
    const model = process.env.GEMINI_MODEL || 'gemini-2.5-flash';

    if (!apiKey) {
      return NextResponse.json(buildFallbackResponse(mode, input));
    }

    const modeInstruction = getModeInstruction(mode);
    const fullPrompt = `${modeInstruction}\n\n${
      contextSummary ? `Aktuell projektkontext:\n${contextSummary}\n\n` : ''
    }Användarens indata:\n${input}`;

    const geminiUrl = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(
      model
    )}:generateContent`;

    const response = await fetch(geminiUrl, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-goog-api-key': apiKey,
      },
      body: JSON.stringify({
        systemInstruction: { parts: [{ text: RESEDAVAGEN_SYSTEM_CONTEXT }] },
        contents: [{ role: 'user', parts: [{ text: fullPrompt }] }],
        generationConfig:
          mode === 'voice_to_kanban'
            ? { responseMimeType: 'application/json', temperature: 0.2 }
            : { temperature: 0.3 },
      }),
    });

    if (!response.ok) {
      return NextResponse.json(
        { error: `Gemini API returnerade status ${response.status}.` },
        { status: 502 }
      );
    }

    const data = await response.json();
    const rawText: string =
      data?.candidates?.[0]?.content?.parts?.map((p: { text?: string }) => p.text ?? '').join('') ||
      '';

    if (mode === 'voice_to_kanban') {
      try {
        const parsedTasks = JSON.parse(rawText);
        return NextResponse.json({
          mode,
          summary: parsedTasks.summary ?? 'Föreslagna uppgifter skapade från röst-/fältanteckning.',
          suggestedTasks: Array.isArray(parsedTasks.tasks) ? parsedTasks.tasks : [],
        });
      } catch {
        return NextResponse.json({ mode, summary: rawText, suggestedTasks: [] });
      }
    }

    return NextResponse.json({ mode, analysis: rawText });
  } catch {
    return NextResponse.json({ error: 'Internt fel i AI-Projektledaren.' }, { status: 500 });
  }
}

function getModeInstruction(mode: 'voice_to_kanban' | 'review_quote_ata' | 'clash_analysis'): string {
  if (mode === 'voice_to_kanban') {
    return `Omvandla fält-/röstanteckningen till strukturerade Kanban-kort.
Returnera ENDAST giltig JSON enligt formatet:
{
  "summary": "Kort sammanfattning på en mening",
  "tasks": [
    {
      "title": "Kort tydlig rubrik",
      "description": "Konkret beskrivning inkl. eventuella kontrollkrav",
      "trade": "En av: ${TRADES.join(', ')}",
      "priority": 1,
      "due_date": "YYYY-MM-DD eller null"
    }
  ]
}
(priority: 1 = Hög, 2 = Normal, 3 = Låg).`;
  }

  if (mode === 'review_quote_ata') {
    return `Granska offerten eller ÄTA-underlaget ur Byggherrens perspektiv:
1. Kontrollera om omfattningen krockar med eller täcks av normal total-/utförandeentreprenad (dubbeldebitering?).
2. Kontrollera mot Resedavägen 3:s specifika regler (+2,7 m RH2000 grundläggning, sparad fiberslang vid rivning, 16 A + nätverk till fasadmätarskåp, Frentabs VA-avstängning mån 06:30–fre 13:00).
3. Lista konkreta kontrollfrågor att ställa till entreprenören innan godkännande.`;
  }

  return `Genomför en krock- och riskanalys av planerade kalenderhändelser och uppgifter:
1. Identifiera krockar med Frentabs sammanhängande vägavstängning (måndag 06:30 – fredag 13:00 under aktiv VA-period) och 3-meterszonen mot väg.
2. Identifiera logiska beroendekrockar i byggordningen.
3. Ge konkreta åtgärdsförslag på datum eller samråd.`;
}

function buildFallbackResponse(
  mode: 'voice_to_kanban' | 'review_quote_ata' | 'clash_analysis',
  input: string
) {
  if (mode === 'voice_to_kanban') {
    const lower = input.toLowerCase();
    const detectedTrade =
      lower.includes('fiber') || lower.includes('riv')
        ? 'Rivning'
        : lower.includes('el') || lower.includes('tibber') || lower.includes('mätarskåp')
          ? 'El'
          : lower.includes('va') || lower.includes('schakt') || lower.includes('mark')
            ? 'Mark/VA'
            : lower.includes('grund')
              ? 'Grund'
              : 'Övrigt';

    return {
      mode,
      demoFallback: true,
      summary:
        'Lokalt läge (lägg in GEMINI_API_KEY i .env.local för portal-AI, eller spela in röst direkt i Gemini-chatten för att uppdatera Google Sheets live!).',
      suggestedTasks: [
        {
          title: input.slice(0, 72) + (input.length > 72 ? '…' : ''),
          description: `Skapad från röst-/fältnotering: "${input}"`,
          trade: detectedTrade,
          priority: lower.includes('akut') || lower.includes('viktigt') ? 1 : 2,
          due_date: null,
        },
      ],
    };
  }

  if (mode === 'review_quote_ata') {
    return {
      mode,
      demoFallback: true,
      analysis: `### Kontrollchecklista för Offert / ÄTA (Resedavägen 3)
*(Sätt \`GEMINI_API_KEY\` i \`.env.local\` för fullständig Gemini-analys direkt i portalen, eller klistra in offerten i Gemini-chatten!)*

* **DP 638 & Grund:** Kontrollera att lägsta grundläggningsnivå **+2,7 m (RH2000)** ingår.
* **Rivning & Fiber:** Bekräfta att aktiv fiberslang märks upp och sparas (~25 000 kr besparing).
* **El & Mätarskåp:** Bekräfta att **16 A fasfördelning + Wi-Fi/nätverk till fasadmätarskåpet** ingår för Tibber Pulse.
* **VA-avstängning:** Säkerställ att inga stillestånds-ÄTA kan debiteras p.g.a. Frentabs aviserade vägavstängning **mån 06:30 – fre 13:00**.`,
    };
  }

  return {
    mode,
    demoFallback: true,
    analysis: `### Krockkontroll mot Resedavägen 3
* **Vägavstängning Frentab/NVOA:** Tunga transporter under aktiv VA-period (prel. nov 2027) måste planeras **fredag efter kl. 13:00** eller samordnas med Frentab (\`omradec@frentab.se\`).
* **3-meterszon mot väg:** Håll 3 meter från fastighetsgräns mot Resedavägen fri från upplag under VA-entreprenaden.`,
  };
}
