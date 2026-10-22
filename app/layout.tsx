import "./globals.css";
import { SpeedInsights } from '@vercel/speed-insights/next';
export const metadata={title:"SR Atalaiense | Avaliações",description:"Plataforma de avaliação de atletas"};
export default function RootLayout({children}:{children:React.ReactNode}){return <html lang="pt"><body><header><strong>⚽ SR Atalaiense</strong><span>Plataforma de avaliação</span></header><main>{children}</main><footer>Sociedade Recreativa Atalaiense · Acesso reservado</footer><SpeedInsights /></body></html>;}