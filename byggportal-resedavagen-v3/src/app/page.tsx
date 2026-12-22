import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';
import { PortalApp } from '@/components/PortalApp';
import { isAuthConfigured, SESSION_COOKIE_NAME, verifySession } from '@/lib/auth';
import { fetchPortalState } from '@/lib/sheets-db';

export const dynamic = 'force-dynamic';

export default async function HomePage() {
  const cookieStore = await cookies();
  const token = cookieStore.get(SESSION_COOKIE_NAME)?.value;
  const session = await verifySession(token);

  if (isAuthConfigured() && !session) {
    redirect('/login');
  }

  const effectiveRole = session?.role ?? 'byggherre';
  const effectiveName = session?.name ?? 'Byggherre (Förhandsgranskning)';

  const payload = await fetchPortalState(effectiveRole, effectiveName);
  return <PortalApp initial={payload} />;
}
