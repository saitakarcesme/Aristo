import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  metadataBase: new URL("http://localhost:3000"),
  title: {
    default: "Aristo",
    template: "%s · Aristo",
  },
  description:
    "A private, local-first chat interface powered by every Ollama model installed on your computer.",
  icons: {
    icon: "/favicon.svg",
    shortcut: "/favicon.svg",
    apple: "/favicon.svg",
  },
  manifest: "/manifest.webmanifest",
  openGraph: {
    title: "Aristo · Local AI, familiar conversation",
    description:
      "A focused, familiar workspace for the Ollama models already on your computer.",
    type: "website",
    images: [
      {
        url: "/og.png",
        width: 1730,
        height: 909,
        alt: "Aristo local AI conversation workspace",
      },
    ],
  },
  twitter: {
    card: "summary_large_image",
    title: "Aristo · Local AI, familiar conversation",
    description: "A focused local conversation workspace powered by Ollama.",
    images: ["/og.png"],
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" data-theme="dark">
      <body suppressHydrationWarning>{children}</body>
    </html>
  );
}
