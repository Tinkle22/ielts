import type { Metadata } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import "./globals.css";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: "IELTS PREP - AI Speaking & Writing Evaluation",
  description: "Get instant AI feedback on your IELTS Speaking and Writing performance. Know your band score before the exam.",
};

import { AuthProvider } from "@/context/AuthContext";
import { TopBarLoader } from "@/components/TopBarLoader";
import { SessionGuardProvider } from "@/components/SessionGuardProvider";

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body
        className={`${geistSans.variable} ${geistMono.variable} antialiased`}
      >
        <TopBarLoader scope="non-dashboard" />
        <AuthProvider>
          <SessionGuardProvider>
            {children}
          </SessionGuardProvider>
        </AuthProvider>
      </body>
    </html>
  );
}
