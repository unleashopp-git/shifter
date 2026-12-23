import type { Metadata, Viewport } from "next";
import { Heebo } from "next/font/google";
import { he } from "@/messages/he";
import "./globals.css";

const heebo = Heebo({
  variable: "--font-heebo",
  subsets: ["hebrew", "latin"],
  weight: ["400", "500", "600", "700", "800"],
});

export const metadata: Metadata = {
  title: { default: he.app.name, template: `%s · ${he.app.name}` },
  description: `${he.app.tagline} · ${he.app.name}`,
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  themeColor: "#FFFFFF",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="he" dir="rtl" className={`${heebo.variable} h-full antialiased`}>
      <body className="min-h-full flex flex-col font-sans bg-page text-ink">
        <div aria-hidden="true" className="bg-hot h-1.5 shrink-0" />
        {children}
      </body>
    </html>
  );
}
