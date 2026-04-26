import type { Metadata } from "next";
import { Geist } from "next/font/google";
import "./globals.css";

const geist = Geist({ subsets: ["latin"] });

export const metadata: Metadata = {
  title: "SiteReel - Turn Any Website Into a Promo Video",
  description: "Paste a URL, get a promo video in 30 seconds. Create stunning promotional videos from any website.",
  metadataBase: new URL("https://thakoreh.github.io/sitereel/"),
  openGraph: {
    title: "SiteReel - Turn Any Website Into a Promo Video",
    description: "Paste a URL, get a promo video in 30 seconds",
    url: "https://thakoreh.github.io/sitereel/",
    siteName: "SiteReel",
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className="dark">
      <body className={geist.className}>{children}</body>
    </html>
  );
}
