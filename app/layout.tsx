import "./globals.css";
import GlobalNavigation from './global-navigation';
export const metadata={title:"SR Atalaiense | Avaliações",description:"Plataforma de avaliação de atletas"};
export const dynamic = 'force-dynamic';
export default function RootLayout({children}:{children:React.ReactNode}){return <html lang="pt"><body><header><strong>⚽ SR Atalaiense</strong><span>Plataforma de avaliação</span></header><GlobalNavigation/><main>{children}</main><footer>Sociedade Recreativa Atalaiense · Acesso reservado</footer></body></html>;}
