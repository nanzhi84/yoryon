import { BrowseNavigationProvider } from "@/components/browse-navigation";
import { Suspense } from "react";
import { ReaderNavigationProvider } from "@/components/reader-navigation";
import type { Metadata } from "next";
import "katex/dist/katex.min.css";
import "./globals.css";
import { NavigationMemory } from "@/components/navigation-memory";
import { siteDescription } from "@/lib/seo";

export const metadata: Metadata = {
  title: {
    default: "Yoryon",
    template: "%s · Yoryon",
  },
  description: siteDescription,
};

const themeScript = `
(function () {
  try {
    if (location.pathname.indexOf('/embed/') === 0) {
      var q = new URLSearchParams(location.search).get('theme');
      document.documentElement.classList.toggle('dark', q === 'dark');
      return;
    }
    var stored = localStorage.getItem('theme');
    var dark = stored === 'dark';
    document.documentElement.classList.toggle('dark', dark);
  } catch (e) {}
})();
`;

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="zh-CN" suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: themeScript }} />
      </head>
      <body className="min-h-screen antialiased">
        <BrowseNavigationProvider>
          <Suspense fallback={null}>
            <NavigationMemory />
          </Suspense>
          <div className="site-shell mx-auto min-h-screen max-w-[708px] px-6">
            <ReaderNavigationProvider>{children}</ReaderNavigationProvider>
          </div>
        </BrowseNavigationProvider>
      </body>
    </html>
  );
}
