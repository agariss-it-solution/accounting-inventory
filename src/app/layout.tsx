import type { Metadata } from "next";
import "./globals.css";
import { ToastProvider } from "@/components/ui/ToastProvider";

export const metadata: Metadata = {
  title: "Agariss Bill Desk - Dashboard",
  description: "Agariss Bill Desk business management application",
  icons: {
    icon: [
      { url: "/agariss-favicon-32.png?v=2", sizes: "32x32", type: "image/png" },
      { url: "/agariss-favicon-192.png?v=2", sizes: "192x192", type: "image/png" },
    ],
    apple: { url: "/agariss-apple-touch-icon.png?v=2", sizes: "180x180", type: "image/png" },
  },
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body suppressHydrationWarning>
        <ToastProvider>{children}</ToastProvider>
      </body>
    </html>
  );
}
