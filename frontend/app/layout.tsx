import type { Metadata } from "next";
import type { ReactNode } from "react";
import { copy } from "../lib/es-MX";
import "./globals.css";
export const metadata: Metadata = {
  title: { default: copy.brand, template: "%s · " + copy.brand },
  description: copy.trip.intro,
};
export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="es-MX">
      <body>{children}</body>
    </html>
  );
}
