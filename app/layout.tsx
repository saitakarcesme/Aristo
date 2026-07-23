import type { Metadata } from "next";
import { headers } from "next/headers";
import "./globals.css";

export async function generateMetadata(): Promise<Metadata> {
  const requestHeaders = await headers();
  const forwardedHost = requestHeaders.get("x-forwarded-host");
  const host = (forwardedHost ?? requestHeaders.get("host"))
    ?.split(",")[0]
    ?.trim();
  const forwardedProtocol = requestHeaders
    .get("x-forwarded-proto")
    ?.split(",")[0]
    ?.trim();
  const protocol =
    forwardedProtocol === "http" || forwardedProtocol === "https"
      ? forwardedProtocol
      : host?.startsWith("localhost") || host?.startsWith("127.0.0.1")
        ? "http"
        : "https";

  let metadataBase: URL | undefined;
  if (host) {
    try {
      metadataBase = new URL(`${protocol}://${host}`);
    } catch {
      metadataBase = undefined;
    }
  }

  return {
    ...(metadataBase ? { metadataBase } : {}),
    title: {
      default: "CheapGPT",
      template: "%s · CheapGPT",
    },
    description:
      "A private, local-first chat interface powered by every Ollama model installed on your computer.",
    icons: {
      icon: "/favicon.svg?v=chatgpt-mark",
      shortcut: "/favicon.svg?v=chatgpt-mark",
      apple: "/favicon.svg?v=chatgpt-mark",
    },
    manifest: "/manifest.webmanifest",
    openGraph: {
      title: "CheapGPT · Local AI, familiar conversation",
      description:
        "A focused, familiar workspace for the Ollama models already on your computer.",
      type: "website",
      images: [
        {
          url: "/og.png",
          width: 1731,
          height: 909,
          alt: "CheapGPT local AI conversation workspace",
        },
      ],
    },
    twitter: {
      card: "summary_large_image",
      title: "CheapGPT · Local AI, familiar conversation",
      description: "A focused local conversation workspace powered by Ollama.",
      images: ["/og.png"],
    },
  };
}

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
