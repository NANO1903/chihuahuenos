import type { Metadata } from "next";
import type { ReactNode } from "react";
import "./globals.css";

export const metadata: Metadata = {
  title: "Chihuahueños — Tu próximo viaje empieza aquí",
  description:
    "Estamos preparando una nueva forma de viajar entre estados. La compra de boletos estará disponible próximamente.",
};

export default function RootLayout({
  children,
}: Readonly<{ children: ReactNode }>) {
  return (
    <html lang="es-MX">
      <body>{children}</body>
    </html>
  );
}
