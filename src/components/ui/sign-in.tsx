import React from 'react';
import { PrismaBackground } from './prisma-background';
import { GridPulse } from './grid-pulse';

interface AuthSplitLayoutProps {
  title: React.ReactNode;
  description?: React.ReactNode;
  children: React.ReactNode;
}

/**
 * Split-screen Auth layout aligned to site max-w-7xl container:
 * Left (7 cols): pure rounded Prisma ambient video panel.
 * Right (5 cols): crisp vertically-centered auth form column.
 */
export const AuthSplitLayout: React.FC<AuthSplitLayoutProps> = ({
  title,
  description,
  children,
}) => {
  return (
    <div className="relative w-full overflow-hidden bg-canvas text-ink">
      <GridPulse />
      <div className="relative z-10 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-8 lg:py-10">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-stretch min-h-[calc(100vh-190px)]">
          {/* Left column (7/12): Pure Prisma ambient visual */}
          <section className="hidden lg:block lg:col-span-7 relative min-h-[580px]">
            <div className="animate-slide-right animate-delay-100 absolute inset-0 rounded-3xl overflow-hidden bg-black shadow-2xl border border-hairline-soft">
              <PrismaBackground />
            </div>
          </section>

          {/* Right column (5/12): Auth form */}
          <section className="lg:col-span-5 flex items-center justify-center py-4 lg:py-6">
            <div className="w-full max-w-[420px] space-y-6 rounded-3xl bg-canvas/80 backdrop-blur-sm p-5 sm:p-6">
              <div className="space-y-2">
                <h1
                  data-grid-avoid
                  className="animate-element animate-delay-100 text-3xl sm:text-4xl font-semibold text-ink-deep tracking-tight leading-tight"
                >
                  {title}
                </h1>
                {description && (
                  <p
                    data-grid-avoid
                    className="animate-element animate-delay-200 text-xs sm:text-sm text-steel leading-relaxed"
                  >
                    {description}
                  </p>
                )}
              </div>

              <div data-grid-avoid className="animate-element animate-delay-300 space-y-5">
                {children}
              </div>
            </div>
          </section>
        </div>
      </div>
    </div>
  );
};
