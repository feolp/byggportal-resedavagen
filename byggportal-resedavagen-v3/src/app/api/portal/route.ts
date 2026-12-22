import { cookies } from 'next/headers';
import { NextResponse } from 'next/server';
import { isAuthConfigured, SESSION_COOKIE_NAME, verifySession } from '@/lib/auth';
import { fetchPortalState, mutateSheetsBackend } from '@/lib/sheets-db';

async function resolveCurrentSession() {
  const cookieStore = await cookies();
  const token = cookieStore.get(SESSION_COOKIE_NAME)?.value;
  const session = await verifySession(token);
  if (session) return session;

  if (!isAuthConfigured()) {
    return { role: 'byggherre' as const, name: 'Byggherre (Förhandsgranskning)', exp: Date.now() + 3600000 };
  }
  return null;
}

export async function GET() {
  const session = await resolveCurrentSession();
  if (!session) {
    return NextResponse.json({ error: 'Ej inloggad.' }, { status: 401 });
  }

  try {
    const state = await fetchPortalState(session.role, session.name);
    return NextResponse.json(state);
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Kunde inte hämta data från Google Sheets.' },
      { status: 500 }
    );
  }
}

export async function POST(request: Request) {
  const session = await resolveCurrentSession();
  if (!session) {
    return NextResponse.json({ error: 'Ej inloggad.' }, { status: 401 });
  }

  try {
    const body = await request.json();

    // Strikt server-side RBAC: Ekonomi-arket (Budget, ATA, Cashflow) är 100 % låst till Byggherre
    if (body.workbook === 'ekonomi' && session.role !== 'byggherre') {
      return NextResponse.json(
        { error: 'Åtkomst nekad: Ekonomi och ÄTA är låst till Byggherre.' },
        { status: 403 }
      );
    }

    // Ritningsuppladdning och radering kräver Byggherre eller KA
    if (
      (body.action === 'deleteById' ||
        (body.action === 'uploadDrawingOrPhoto' && body.kind === 'drawing')) &&
      session.role === 'entreprenor'
    ) {
      return NextResponse.json(
        { error: 'Åtkomst nekad för entreprenörsrollen.' },
        { status: 403 }
      );
    }

    const result = await mutateSheetsBackend(body);
    return NextResponse.json(result);
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Kunde inte spara till Google Sheets.' },
      { status: 500 }
    );
  }
}
