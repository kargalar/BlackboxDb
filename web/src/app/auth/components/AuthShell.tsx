import type { ReactNode } from 'react';
import Image from 'next/image';
import Link from 'next/link';

type AuthShellProps = {
  title: string;
  subtitle: string;
  children: ReactNode;
};

export default function AuthShell({ title, subtitle, children }: AuthShellProps) {
  return (
    <div className="auth-page relative flex min-h-screen items-center justify-center px-4 py-12 sm:px-6 overflow-hidden">
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 opacity-20"
        style={{
          background:
            'radial-gradient(50% 45% at 50% 0%, var(--accent), transparent 72%)',
        }}
      />
      <div className="relative z-10 w-full max-w-[440px]">
        <div className="mb-8 text-center">
          <Link
            href="/"
            className="auth-brand-mark mx-auto mb-4 flex h-16 w-16 items-center justify-center rounded-[var(--r)] transition-transform duration-300 hover:scale-105"
          >
            <Image src="/icon.svg" alt="Blackbox" width={36} height={36} unoptimized />
          </Link>
          <h1 className="text-[28.6px] font-extrabold tracking-[-0.028em] text-[var(--fg)]">
            Blackbox
          </h1>
          <p className="mt-1.5 text-[14.3px] text-[var(--fg-3)]">{subtitle}</p>
        </div>

        <section className="auth-card rounded-[var(--r-lg)] p-6 sm:p-8">
          <h2 className="mb-6 text-[22px] font-bold tracking-[-0.024em] text-[var(--fg)]">
            {title}
          </h2>
          {children}
        </section>
      </div>
    </div>
  );
}
