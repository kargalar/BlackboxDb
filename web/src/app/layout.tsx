import './globals.css';
import './design-system.css';
import './theme.css';
import type { Metadata } from 'next';
import { Inter } from 'next/font/google';
import { Suspense } from 'react';
import { ApolloProvider } from '@/components/atoms/ApolloProvider';
import { ThemeProvider } from '@/components/atoms/theme-provider';
import LayoutWrapper from '@/components/templates/LayoutWrapper';
import { Analytics } from '@vercel/analytics/react';
import { SpeedInsights } from '@vercel/speed-insights/next';
import { Toaster } from 'react-hot-toast';
import { AuthProvider } from '@/contexts/AuthContext';
import { ProfileCacheProvider } from '@/contexts/ProfileCacheContext';
import { LoginRequiredProvider } from '@/components/atoms/LoginRequiredDialog';
import { GlobalSettingsProvider } from '@/contexts/GlobalSettingsContext';
import PageTitleSync from '@/components/atoms/PageTitleSync';
import { NextIntlClientProvider } from 'next-intl';
import { getLocale, getMessages, getTranslations } from 'next-intl/server';
import { SITE_URL } from '@/lib/site-url';
import { isRightToLeft } from '@/i18n/locales';

const inter = Inter({ subsets: ['latin'] });
const enableVercelTelemetry = process.env.NEXT_PUBLIC_ENABLE_VERCEL_TELEMETRY === 'true';

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('Site');
  return {
    metadataBase: new URL(SITE_URL),
    title: {
      default: 'Blackbox',
      template: '%s | Blackbox',
    },
    description: t('description'),
    openGraph: {
      type: 'website',
      siteName: 'Blackbox',
      title: 'Blackbox',
      description: t('description'),
    },
    twitter: {
      card: 'summary_large_image',
      title: 'Blackbox',
      description: t('description'),
    },
  };
}

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const messages = await getMessages();
  const locale = await getLocale();

  return (
    <html lang={locale} dir={isRightToLeft(locale) ? 'rtl' : 'ltr'} suppressHydrationWarning>
      <body className={`${inter.className} min-h-screen antialiased bg-[var(--bg)] text-[var(--fg)]`}>
        <NextIntlClientProvider messages={messages}>
          <ThemeProvider>
            <ApolloProvider>
              <GlobalSettingsProvider>
                <AuthProvider>
                  <LoginRequiredProvider>
                    <ProfileCacheProvider>
                      <Suspense fallback={null}>
                        <PageTitleSync />
                      </Suspense>
                      {/* Layout with Sidebar */}
                      <LayoutWrapper>{children}</LayoutWrapper>
                    </ProfileCacheProvider>
                  </LoginRequiredProvider>
                </AuthProvider>
              </GlobalSettingsProvider>
            </ApolloProvider>
          </ThemeProvider>
          {enableVercelTelemetry && <Analytics />}
          {enableVercelTelemetry && <SpeedInsights />}
          <Toaster
            position="bottom-center"
            toastOptions={{
              duration: 3000,
              style: {
                background: 'var(--menu)',
                color: 'var(--fg)',
                borderRadius: 'var(--r)',
                boxShadow: 'var(--menu-edge)',
                minHeight: '57.2px',
                maxWidth: '462px',
                padding: '12px 18px',
                fontSize: '14.3px',
                fontWeight: 500,
              },
              success: {
                duration: 3000,
                iconTheme: {
                  primary: '#7fd6a4',
                  secondary: '#0a0b0d',
                },
              },
              error: {
                duration: 4000,
                iconTheme: {
                  primary: '#ff7a61',
                  secondary: '#0a0b0d',
                },
              },
            }}
          />
        </NextIntlClientProvider>
      </body>
    </html>
  );
}
