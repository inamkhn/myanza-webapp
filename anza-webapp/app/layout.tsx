import type { Metadata } from "next";
import Script from "next/script";
import { Inter, JetBrains_Mono } from "next/font/google";
import "./globals.css";
import Providers from "@/redux/provider/Provider";
import ApolloWrapper from "@/lib/apollo-provider";
import ClientLayout from "./ClientLayout";
import { SocketProvider } from "@/redux/SocketContext";

const inter = Inter({
  variable: "--font-inter",
  subsets: ["latin"],
  display: "swap",
  preload: true,
});

const jetbrainsMono = JetBrains_Mono({
  variable: "--font-jetbrains-mono",
  subsets: ["latin"],
  display: "swap",
  preload: true,
});

export const metadata: Metadata = {
  title: "My Anza — Trusted social connections",
  description:
    "A modern, secure social platform built for trusted interactions and real communities. Join now for safe, meaningful connections.",

  applicationName: "My Anza",

  openGraph: {
    title: "My Anza",
    description:
      "A modern, secure social platform built for trusted interactions and real communities. Join now for safe, meaningful connections.",
    url: "https://myanza.com",
    siteName: "My Anza",
    images: [
      {
        url: "https://myanza.com/icons/Asset 1.svg",
        width: 1200,
        height: 630,
        alt: "My Anza Logo",
      },
      {
        url: "https://myanza.com/icons/Asset 1.svg",
        width: 1200,
        height: 630,
        alt: "Anza social platform",
      },
    ],
    type: "website",
  },

  twitter: {
    card: "summary_large_image",
    title: "My Anza",
    description:
      "A modern, secure social platform built for trusted interactions and real communities. Join now for safe, meaningful connections.",
    images: ["https://myanza.com/icons/Asset 1.svg"],
  },

  icons: {
    icon: [
      { url: "/favicon.svg", sizes: "any", type: "image/svg+xml" },
      { url: "/icon.svg", sizes: "any", type: "image/svg+xml" },
    ],
    apple: [{ url: "/icon.svg", sizes: "any", type: "image/svg+xml" }],
    shortcut: "/favicon.svg",
  },
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en">
      <body
        className={`${inter.variable} ${jetbrainsMono.variable} antialiased`}
      >
        {/* <Script
          src="https://web.cmp.usercentrics.eu/modules/autoblocker.js"
          strategy="beforeInteractive"
        />
        <Script
          id="usercentrics-cmp"
          src="https://web.cmp.usercentrics.eu/ui/loader.js"
          data-ruleset-id="FmqMZAzYsB5Rmj"
          strategy="beforeInteractive"
        /> */}
        <Providers>
          <ApolloWrapper>
            <SocketProvider>
              <ClientLayout>{children}</ClientLayout>
            </SocketProvider>
          </ApolloWrapper>
        </Providers>
      </body>
    </html>
  );
}
