import type { Metadata } from "next";
import localFont from "next/font/local";
import { AuthProvider } from "@/contexts/auth-context";
import "./globals.css";

const centuryModern = localFont({
  src: "../fonts/CsHarpingRegularDemo-ZpWWJ.otf",
  variable: "--font-century-modern",
});

export const metadata: Metadata = {
  title: "SmartHR — Sistem Manajemen HR",
  description: "Platform manajemen kepegawaian, absensi, penggajian, dan AI assistant",
  icons: { icon: "/logo.png", apple: "/logo.png" },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="id" className={`h-full antialiased ${centuryModern.variable}`}>
      <body className="min-h-full flex flex-col font-sans">
        <AuthProvider>{children}</AuthProvider>
      </body>
    </html>
  );
}