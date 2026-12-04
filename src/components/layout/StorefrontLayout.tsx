import React, { Suspense } from 'react';
import { Outlet, useLocation } from 'react-router-dom';
import { TopNotificationBar } from './TopNotificationBar';
import { Header } from './Header';
import { Footer } from './Footer';
import { MobileBottomNav } from './MobileBottomNav';
import { NoelSnowfall } from '../common/NoelOverlay';

const PageContentSkeleton: React.FC = () => (
  <div className="w-full max-w-7xl mx-auto px-4 sm:px-6 py-8 space-y-6">
    <div className="h-4 w-48 ng-shimmer rounded" />
    <div className="h-10 w-72 ng-shimmer rounded-lg" />
    <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4 pt-4">
      {Array.from({ length: 8 }).map((_, i) => (
        <div key={i} className="h-80 ng-shimmer rounded-2xl border border-hairline-soft" />
      ))}
    </div>
  </div>
);

export const StorefrontLayout: React.FC = () => {
  const location = useLocation();
  return (
    <div className="min-h-screen flex flex-col bg-canvas text-ink pb-14 md:pb-0 overflow-x-clip w-full max-w-[100vw]">
      <NoelSnowfall />
      <TopNotificationBar />
      <Header />

      <main className="flex-1">
        <Suspense fallback={<PageContentSkeleton />}>
          <div key={location.pathname} className="ng-page-enter">
            <Outlet />
          </div>
        </Suspense>
      </main>

      <Footer />
      <MobileBottomNav />
    </div>
  );
};
