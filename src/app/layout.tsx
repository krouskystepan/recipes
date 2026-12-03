import type { Metadata, Viewport } from "next";
import { Figtree, Literata } from "next/font/google";
import { Toaster } from "sonner";
import { SiteChrome } from "@/components/site-chrome";
import { RegisterSW } from "@/components/register-sw";
import { ThemeScript } from "@/components/theme-script";
import "./globals.css";

const display = Literata({
  variable: "--font-display",
  subsets: ["latin", "latin-ext"],
});

const body = Figtree({
  variable: "--font-body",
  subsets: ["latin", "latin-ext"],
});

export const metadata: Metadata = {
  title: "Recepty",
  description: "Kniha receptů",
  applicationName: "Recepty",
  manifest: "/manifest.webmanifest",
  appleWebApp: {
    capable: true,
    title: "Recepty",
  },
};

export const viewport: Viewport = {
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#f6f4f1" },
    { media: "(prefers-color-scheme: dark)", color: "#121110" },
  ],
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="cs"
      suppressHydrationWarning
      className={`${display.variable} ${body.variable} h-full antialiased`}
    >
      <body className="flex min-h-full flex-col bg-background text-foreground">
        <ThemeScript />
        <SiteChrome />
        <main className="mx-auto w-full max-w-5xl flex-1 px-4 py-6">{children}</main>
        <Toaster richColors position="top-center" theme="system" />
        <RegisterSW />
      </body>
    </html>
  );
}
