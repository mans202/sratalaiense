import { publicAssets } from "../lib/public-assets";
import { SpeedInsights } from "@vercel/speed-insights/next";
import "./globals.css";
import "./design-system.css";
import GlobalNavigation from "./global-navigation";
export const metadata = {
  title: "New Game | Gestão desportiva",
  description:
    "New Game — plataforma de gestão desportiva para clubes de formação.",
  icons: { icon: publicAssets.sponsor || publicAssets.logo },
};
export const dynamic = "force-dynamic";
export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="pt-PT">
      <body>
        <div className="app-shell">
          <a className="skip-link" href="#conteudo">Ir para o conteúdo</a>
          <GlobalNavigation />
          <main id="conteudo" className="app-main">
{children}
          </main>
        </div>
        <SpeedInsights />
      </body>
    </html>
  );
}
