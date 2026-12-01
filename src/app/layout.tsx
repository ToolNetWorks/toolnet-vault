import type {
  Metadata,
  Viewport,
} from "next";

import "./globals.css";
import "@/components/vault/forms/credential-experience.css";

export const metadata: Metadata = {
  title: {
    default: "ToolNet Vault",
    template: "%s | ToolNet Vault",
  },

  description: "Kho lưu trữ cá nhân ToolNet.",

  robots: {
    index: false,
    follow: false,
  },

  appleWebApp: {
    capable: true,
    title: "Vault",
    statusBarStyle: "default",
  },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",

  themeColor: [
    {
      media: "(prefers-color-scheme: light)",
      color: "#ffffff",
    },
    {
      media: "(prefers-color-scheme: dark)",
      color: "#111111",
    },
  ],
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="vi">
      <head>
        <link
          rel="manifest"
          href="/manifest.webmanifest"
          crossOrigin="use-credentials"
        />
        <link rel="apple-touch-icon" href="/vault-icon-180.png" />
        <link rel="icon" type="image/png" href="/vault-icon-192.png" />
      </head>
      <body>{children}</body>
    </html>
  );
}
