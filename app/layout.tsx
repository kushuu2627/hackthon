import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "DIGITAL X-RAY | Website intelligence",
  description: "A clear, actionable health check for the websites you care about.",
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}