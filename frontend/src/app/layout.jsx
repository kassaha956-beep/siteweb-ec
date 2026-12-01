import '../styles/globals.css';
import { LanguageProvider } from '../context/LanguageContext';
import StorefrontShell from '../components/StorefrontShell';

const SITE_URL = process.env.NEXT_PUBLIC_SITE_URL || 'http://localhost:3000';

export const metadata = {
  metadataBase: new URL(SITE_URL),
  title: {
    default: 'LORA beauty | Maison de Beauté & Soins Botaniques en Algérie',
    template: '%s | LORA beauty',
  },
  description:
    'Boutique en ligne officielle LORA beauty. Soins dermo-cosmétiques et packs beauté livrés dans les 58 Wilayas avec paiement à la livraison.',
  keywords: [
    'LORA beauty',
    'cosmétiques algérie',
    'soins visage algérie',
    'sérum',
    'packs beauté',
    'livraison 58 wilayas',
  ],
  openGraph: {
    type: 'website',
    locale: 'fr_DZ',
    siteName: 'LORA beauty',
    title: 'LORA beauty | Maison de Beauté & Soins Botaniques en Algérie',
    description:
      'Boutique en ligne officielle LORA beauty. Livraison express dans les 58 Wilayas et paiement à la livraison.',
  },
  twitter: {
    card: 'summary_large_image',
    title: 'LORA beauty | Soins & Cosmétiques en Algérie',
    description: 'Découvrez nos soins et packs beauté livrés partout en Algérie.',
  },
  robots: {
    index: true,
    follow: true,
  },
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
