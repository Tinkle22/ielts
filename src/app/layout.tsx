import type { Metadata } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import * as Sentry from "@sentry/nextjs";
import "./globals.css";
import { AuthProvider } from "@/context/AuthContext";
import { TopBarLoader } from "@/components/TopBarLoader";
import { SessionGuardProvider } from "@/components/SessionGuardProvider";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export function generateMetadata(): Metadata {
  return {
    title: "IELTS PREP - AI Speaking & Writing Evaluation",
    description: "Get instant AI feedback on your IELTS Speaking and Writing performance. Know your band score before the exam.",
    other: Sentry.getTraceData() as Record<string, string>,
  };
}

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

