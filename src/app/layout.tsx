import type { Metadata } from "next";
import "./globals.css";
import ExternalStyles from "./ExternalStyles";

export const metadata: Metadata = {
  title: "MyCookList",
  description: "あなたの好みに合ったレシピを提案するアプリ",
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="ja">
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
      </head>
      <body style={{ margin: 0, backgroundColor: "#fff8f3" }}>
        <ExternalStyles />
        {children}
      </body>
    </html>
  );
}
