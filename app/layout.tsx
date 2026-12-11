import type { Metadata, Viewport } from "next";
import "./globals.css";
import { ErrorBoundary } from "@/components/error-boundary";
import { Navigation } from "@/components/navigation";
import { ToastProvider } from "@/components/toast";
export const metadata: Metadata = {
  title: "Safelink — Clean URLs",
  description: "Remove trackers from URLs and get alternative links for supported websites.",
  manifest: "/manifest.webmanifest",
  icons: {
    icon: [
      { url: "/icon-192.png", sizes: "192x192", type: "image/png" },
      { url: "/icon-512.png", sizes: "512x512", type: "image/png" }
    ],
    apple: [{ url: "/apple-icon.png", sizes: "180x180", type: "image/png" }]
  },
  appleWebApp: {
    capable: true,
    statusBarStyle: "black-translucent",
    title: "Safelink"
  }
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  interactiveWidget: "resizes-content",
  colorScheme: "dark",
  themeColor: "#0a0a0b"
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className="dark" suppressHydrationWarning>
      <head>
        <meta name="apple-mobile-web-app-capable" content="yes" />
        <link
          rel="search"
          type="application/opensearchdescription+xml"
          title="Safelink Clean"
          href="/opensearch/clean.xml"
        />
        <link
          rel="search"
          type="application/opensearchdescription+xml"
          title="Safelink Alternative"
          href="/opensearch/alt.xml"
        />
      </head>
      <body className="antialiased">
        <ToastProvider>

          <Navigation />
          <main className="app-main relative z-10 min-h-dvh px-4 sm:px-6 lg:pl-64 lg:pr-8">
            <div className="mx-auto max-w-5xl">
              <ErrorBoundary>
                {children}
              </ErrorBoundary>
            </div>
          </main>
        </ToastProvider>
      </body>
    </html>
  );
}
