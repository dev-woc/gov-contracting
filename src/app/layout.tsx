import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "gov-contracting",
  description: "SAM.gov opportunity-scanning + bid pipeline agent for Way Of Code LLC.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
