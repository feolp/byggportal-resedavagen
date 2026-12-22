import type { Metadata } from 'next';
import './globals.css';

export const metadata: Metadata = {
  title: 'Byggportal — Resedavägen 3 (Velamsund 1:96)',
  description:
    'Projektstyrningsportal med rollbaserad säkerhet (RLS), ritningsbank, krockvarning och AI-projektledare för Resedavägen 3.',
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="sv">
      <body className="min-h-screen bg-slate-50 text-slate-900">{children}</body>
    </html>
  );
}
