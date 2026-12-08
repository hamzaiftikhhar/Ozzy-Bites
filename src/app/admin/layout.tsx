import type { Metadata } from 'next';

export const metadata: Metadata = {
  title: 'Operations',
  robots: { index: false, follow: false },
};

export default function AdminLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="admin-shell fixed inset-0 z-[60] overflow-hidden bg-[#FAFAF9] text-[#171717] antialiased" data-theme="light">
      {children}
    </div>
  );
}
