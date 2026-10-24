import { publicAssets } from "../lib/public-assets";
import "./globals.css";
import "./design-system.css";
import GlobalNavigation from "./global-navigation";
export const metadata = {
  title: "SR Atalaiense | Escola de Futebol",
  description:
    "Plataforma de gestão desportiva e avaliação de atletas da Sociedade Recreativa Atalaiense",
  icons: { icon: publicAssets.logo },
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
          <GlobalNavigation />
          <main id="conteudo" className="app-main">
            <a className="skip-link" href="#conteudo">
              Ir para o conteúdo
            </a>
            {children}
          </main>
        </div>
      </body>
    </html>
  );
}
