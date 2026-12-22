import { cookies } from 'next/headers';
import { NextResponse } from 'next/server';
import { z } from 'zod';
import {
  matchAccessCodeToRole,
  SESSION_COOKIE_NAME,
  signSession,
} from '@/lib/auth';

const LoginSchema = z.object({
  accessCode: z.string().min(1).max(128),
  displayName: z.string().min(1).max(80).default('Användare'),
});

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const parsed = LoginSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: 'Ange namn och åtkomstkod.' }, { status: 400 });
    }

    const role = matchAccessCodeToRole(parsed.data.accessCode);
    if (!role) {
      return NextResponse.json({ error: 'Felaktig åtkomstkod.' }, { status: 401 });
    }

    const exp = Date.now() + 30 * 24 * 60 * 60 * 1000; // 30 dygn
    const token = await signSession({
      role,
      name: parsed.data.displayName.trim(),
      exp,
    });

    const cookieStore = await cookies();
    cookieStore.set(SESSION_COOKIE_NAME, token, {
      httpOnly: true,
      sameSite: 'lax',
      secure: process.env.NODE_ENV === 'production',
      path: '/',
      maxAge: 30 * 24 * 60 * 60,
    });

    return NextResponse.json({ ok: true, role });
  } catch {
    return NextResponse.json({ error: 'Inloggningen misslyckades.' }, { status: 500 });
  }
}

export async function DELETE() {
  const cookieStore = await cookies();
  cookieStore.delete(SESSION_COOKIE_NAME);
  return NextResponse.json({ ok: true });
}
