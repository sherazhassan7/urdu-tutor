import type { Metadata, Viewport } from "next";
import "./globals.css";
import RegisterSW from "./RegisterSW";

// Metadata + Open Graph: WhatsApp is how this link travels in Pakistan, and
// a bare untitled link looks untrustworthy. The OG image is the app's own
// mark on the paper background (public/og-image.png).
export const metadata: Metadata = {
  title: "اردو ٹیوٹر",
  description:
    "Science aur maths ka tutor — apni kitab ke mutabiq, Urdu mein samjhata hai.",
  manifest: "/manifest.json",
  icons: {
    icon: "/icons/icon-192.png",
    apple: "/icons/icon-192.png",
  },
  openGraph: {
    title: "اردو ٹیوٹر",
    description:
      "Science aur maths ka tutor — apni kitab ke mutabiq, Urdu mein samjhata hai.",
    images: [{ url: "/og-image.png", width: 1200, height: 630 }],
    type: "website",
  },
};

// Browser chrome matches the page surface per mode — an accent-green bar
// over the neutral header would reintroduce green as a surface.
export const viewport: Viewport = {
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#fffaf2" },
    { media: "(prefers-color-scheme: dark)", color: "#1e1814" },
  ],
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="ur-PK" dir="rtl">
      <body className="antialiased">
        {children}
        <RegisterSW />
      </body>
    </html>
  );
}
