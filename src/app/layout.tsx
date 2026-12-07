import type { Metadata, Viewport } from "next";
import { Young_Serif, Instrument_Sans } from "next/font/google";
import { brand } from "@/config/brand";
import { ToastProvider } from "@/components/ui/toast";
import { themeBootScript } from "@/components/ui/theme-toggle";
import "./globals.css";

// Títulos: serifa calorosa de livro (o mascote lê um livro "Aa"). Texto: sans nítida e legível.
const display = Young_Serif({ variable: "--font-display", subsets: ["latin"], weight: "400" });
const body = Instrument_Sans({ variable: "--font-body", subsets: ["latin"] });

export const metadata: Metadata = {
  title: { default: `${brand.fullName} — inglês com séries e filmes`, template: `%s · ${brand.name}` },
  description: brand.tagline,
};

export const viewport: Viewport = {
  themeColor: "#f6f2e9",
  colorScheme: "light dark",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="pt-BR" className={`${display.variable} ${body.variable} h-full`} suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: themeBootScript }} />
      </head>
      <body className="min-h-full antialiased">
        <a href="#conteudo" className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-[100] focus:rounded-lg focus:bg-primary focus:px-4 focus:py-2">
          Pular para o conteúdo
        </a>
        <ToastProvider>{children}</ToastProvider>
      </body>
    </html>
  );
}
