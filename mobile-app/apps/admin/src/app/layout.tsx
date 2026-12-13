import type { Metadata } from 'next';
import './globals.css';

export const metadata: Metadata = {
  title: 'Sakhnin FC — Administration',
  description: 'Staff administration for the Bnei Sakhnin platform',
  // Staff tooling must never be indexed, and must never leak a referrer to a third party.
  robots: { index: false, follow: false },
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" dir="ltr">
      <body>{children}</body>
    </html>
  );
}
