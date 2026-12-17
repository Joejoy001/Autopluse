import type { Metadata } from "next";
import type { ReactNode } from "react";
import { Inter, JetBrains_Mono } from "next/font/google";
import { Providers } from "@/components/providers";
import "./globals.css";

const inter = Inter({
  subsets: ["latin"],
  variable: "--font-inter",
  display: "swap",
});

const jetbrainsMono = JetBrains_Mono({
  subsets: ["latin"],
  variable: "--font-jetbrains-mono",
  display: "swap",
});

export const metadata: Metadata = {
  title: "Reputation & Feedback Intelligence Engine | AutoPulse Lagos",
  description:
    "Customer feedback routing, sentiment intelligence, and manager alert dashboard for AutoPulse car care branches across Ikeja, Lekki, and Surulere, Lagos.",
};

const themeInitScript = `
(function() {
  try {
    var t = localStorage.getItem('autopulse_theme_v1');
    if (t === 'dark' || (!t && window.matchMedia('(prefers-color-scheme: dark)').matches)) {
      document.documentElement.classList.add('dark');
    } else {
      document.documentElement.classList.remove('dark');
    }
  } catch (e) {}
})();
`;

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en" className={`${inter.variable} ${jetbrainsMono.variable}`} suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: themeInitScript }} />
      </head>
      <body className="min-h-screen antialiased selection:bg-blue-100 selection:text-slate-900 dark:selection:bg-blue-900/60 dark:selection:text-white">
        <Providers>{children}</Providers>
      </body>
    </html>
  );
}
