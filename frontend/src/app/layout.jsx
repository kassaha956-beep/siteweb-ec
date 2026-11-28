import '../styles/globals.css';
import { LanguageProvider } from '../context/LanguageContext';
import StorefrontShell from '../components/StorefrontShell';

export const metadata = {
  title: 'BIYODO Cosmetics | Maison de Beauté & Soins Botaniques en Algérie',
  description: 'Boutique en ligne officielle de soins cosmétiques haut de gamme en Algérie. Livraison express dans les 58 Wilayas et paiement à la livraison.',
};

export default function RootLayout({ children }) {
  return (
    <html lang="fr" dir="ltr">
      <body className="min-h-screen flex flex-col bg-[#FFF9F7] text-[#343039]">
        <LanguageProvider>
          <StorefrontShell>{children}</StorefrontShell>
        </LanguageProvider>
      </body>
    </html>
  );
}
