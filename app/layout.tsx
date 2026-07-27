import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Urdu Tutor",
  description: "Code-switched AI tutor for Grade 6-8 students",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="ur" dir="rtl">
      <body className="antialiased">{children}</body>
    </html>
  );
}
