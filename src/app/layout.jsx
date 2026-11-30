import "./globals.css";

export const metadata = {
  title: "NEXORA AI STUDIO",
  description: "Creative workspace for NEXORA — ideas, scripts and AI projects.",
  robots: { index: false, follow: false }
};

export default function RootLayout({ children }) {
  return <html lang="ru"><body>{children}</body></html>;
}
