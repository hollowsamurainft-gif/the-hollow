import type { Metadata } from "next";
import "./globals.css";
import { Web3Provider } from "@/components/providers";
import { Header, Sidebar } from "@/components/layout";

export const metadata: Metadata = {
  title: "Katana Raffles - Win Amazing Prizes",
  description: "Decentralized raffles platform on Katana Network. Buy tokens, enter raffles, win prizes!",
  icons: {
    icon: "/hollow_logo.png",
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className="dark">
      <head>
        <link
          href="https://fonts.googleapis.com/css2?family=Material+Symbols+Outlined:wght,FILL@100..700,0..1&display=swap"
          rel="stylesheet"
        />
      </head>
      <body className="antialiased min-h-screen">
        <Web3Provider>
          <div className="flex h-screen overflow-hidden">
            <Sidebar />
            <main className="flex-1 overflow-y-auto w-full">
              <Header />
              <div className="max-w-[1440px] mx-auto p-4 sm:p-6 lg:p-8">
                {children}
              </div>
            </main>
          </div>
        </Web3Provider>
      </body>
    </html>
  );
}
