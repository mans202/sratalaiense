import "./globals.css";
import Link from 'next/link';
import GlobalNavigation from './global-navigation';
export const metadata={title:"SR Atalaiense | Escola de Futebol",description:"Plataforma de gestão desportiva e avaliação de atletas da Sociedade Recreativa Atalaiense",icons:{icon:"/logo-sra.svg"}};
export const dynamic = 'force-dynamic';
export default function RootLayout({children}:{children:React.ReactNode}){return <html lang="pt-PT"><body><header className="club-header"><Link className="club-brand" href="/"><img src="/logo-sra.svg" alt="Emblema da Escola de Futebol da Sociedade Recreativa Atalaiense" width="72" height="72"/><span><strong>SR Atalaiense</strong><small>Escola de Futebol · Plataforma de gestão desportiva</small></span></Link></header><GlobalNavigation/><main>{children}</main><footer>Sociedade Recreativa Atalaiense · Acesso reservado</footer></body></html>;}
