import type { Metadata, Viewport } from "next";
import { Inter, JetBrains_Mono, Manrope } from "next/font/google";
import "./globals.css";
import { PwaRegister } from "@/components/shell/PwaRegister";
import { ReminderAgent } from "@/components/shell/ReminderAgent";
import { Toaster } from "@/components/shell/Toaster";
import { CommandPalette } from "@/components/shell/CommandPalette";

const manrope = Manrope({ variable: "--font-manrope", subsets: ["latin", "cyrillic"], weight: ["500", "600", "700"] });
const inter = Inter({ variable: "--font-inter", subsets: ["latin", "cyrillic"] });
const mono = JetBrains_Mono({ variable: "--font-jetbrains", subsets: ["latin", "cyrillic"], weight: ["400", "500"], preload: false });

export const metadata: Metadata = {
  title: { default: "Aurum", template: "%s · Aurum" },
  description: "Расписание, дедлайны, календарь и финансы студента — в одном месте.",
  applicationName: "Aurum",
  manifest: "/manifest.webmanifest",
  appleWebApp: { capable: true, title: "Aurum", statusBarStyle: "black-translucent" },
  icons: { apple: "/icons/apple-touch-icon.png" },
};

export const viewport: Viewport = {
  themeColor: "#1A1614",
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="ru" data-theme="dark" className={`${manrope.variable} ${inter.variable} ${mono.variable} h-full`} suppressHydrationWarning>
      <body className="min-h-full">{children}<CommandPalette /><Toaster /><ReminderAgent /><PwaRegister /></body>
    </html>
  );
}
