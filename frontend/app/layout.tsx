import type { Metadata } from "next";
import { IBM_Plex_Mono, Public_Sans } from "next/font/google";
import { SplashLoader } from "@/components/system/splash-loader";

import "./globals.css";

// Public Sans: open-source typeface built for government interfaces, clear at small sizes.
const publicSans = Public_Sans({
  variable: "--font-public-sans",
  subsets: ["latin"],
});

// IBM Plex Mono: tabular figures for peso amounts, percentages and scores.
const plexMono = IBM_Plex_Mono({
  variable: "--font-plex-mono",
  subsets: ["latin"],
  weight: ["400", "500", "600"],
});

export const metadata: Metadata = {
  title: { default: "AGAPe · LGU disaster budget decision support", template: "%s · AGAPe" },
  description:
    "AGAPe helps LGU budget and DRRM offices monitor, evaluate and improve the Local DRRM Fund against RA 10121, with legal citations.",
  applicationName: "AGAPe",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className={`${publicSans.variable} ${plexMono.variable} h-full antialiased`}>
      <body className="min-h-full flex flex-col bg-bg text-text">
        <SplashLoader />
        {children}
      </body>
    </html>
  );
}
