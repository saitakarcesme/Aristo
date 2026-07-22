import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  metadataBase: new URL("http://localhost:3000"),
  title: "Aristo — Local Research, Thoughtfully Done",
  description:
    "A local-first research workspace powered by the Ollama models on your computer.",
  icons: {
    icon: "/favicon.svg",
    shortcut: "/favicon.svg",
  },
  openGraph: {
    title: "Aristo — Local Research, Thoughtfully Done",
    description:
      "Turn a question into a structured research brief with models that stay on your machine.",
    type: "website",
    images: [
      {
        url: "/og.png",
        width: 1730,
        height: 909,
        alt: "Aristo local research workspace",
      },
    ],
  },
  twitter: {
    card: "summary_large_image",
    title: "Aristo — Local Research, Thoughtfully Done",
    description: "A calm, local-first research workspace powered by Ollama.",
    images: ["/og.png"],
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body suppressHydrationWarning>{children}</body>
    </html>
  );
}
