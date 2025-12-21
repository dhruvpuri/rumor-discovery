/**
 * =============================================================================
 * ROOT LAYOUT
 * =============================================================================
 *
 * This is the root layout for the Next.js application. It defines:
 * - Global fonts (Geist Sans and Geist Mono from Google Fonts)
 * - Page metadata (title and description)
 * - HTML structure wrapper for all pages
 */

import type { Metadata } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import "./globals.css";

/**
 * Geist Sans - Primary font for body text and UI elements.
 * A modern, clean sans-serif typeface designed for readability.
 */
const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

/**
 * Geist Mono - Monospace font for code and technical content.
 * Used for displaying scores, data, and code-like elements.
 */
const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

/**
 * Page metadata for SEO and browser display.
 */
export const metadata: Metadata = {
  title: "Rumor Discovery Engine",
  description: "AI-powered event recommendation system using hybrid scoring with vector similarity, role matching, and personalized LLM explanations.",
};

/**
 * Root layout component that wraps all pages.
 *
 * @param children - Page content to render
 * @returns HTML document structure with fonts and global styles applied
 */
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
        {children}
      </body>
    </html>
  );
}
