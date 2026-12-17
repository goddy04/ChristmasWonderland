import type { Metadata, Viewport } from "next";
import "@fontsource/playfair-display/600.css";
import "@fontsource/playfair-display/700.css";
import "@fontsource/lora/400.css";
import "@fontsource/lora/500.css";
import "@fontsource/lora/400-italic.css";
import "@fontsource/inter/400.css";
import "@fontsource/inter/500.css";
import "@fontsource/inter/600.css";
import "./globals.css";

export const metadata: Metadata = {
  title: "Christmas Wonderland — Interactive 3D Secret Santa",
  description:
    "An immersive shared 3D Christmas Secret Santa experience with personalized Christmas letters, luxury ornaments, and a magical synchronized reveal.",
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  themeColor: "#03140f",
};

interface RootLayoutProps {
  readonly children: React.ReactNode;
}

export default function RootLayout({ children }: RootLayoutProps) {
  return (
    <html lang="en">
      <body className="wonderland-backdrop font-christmas-ui text-champagne-ivory min-h-screen antialiased">
        {children}
      </body>
    </html>
  );
}
