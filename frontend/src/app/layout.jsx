import '../styles/globals.css';
import { LanguageProvider } from '../context/LanguageContext';
import { CartProvider } from '../context/CartContext';
import AnnouncementBar from '../components/AnnouncementBar';
import Navbar from '../components/Navbar';
import Footer from '../components/Footer';
import CartDrawer from '../components/CartDrawer';

export const metadata = {
  title: 'BIYODO Cosmetics | Maison de Beauté & Soins Botaniques en Algérie',
  description: 'Boutique en ligne officielle de soins cosmétiques haut de gamme en Algérie. Livraison express dans les 58 Wilayas et paiement à la livraison.',
};

export default function RootLayout({ children }) {
  return (
    <html lang="fr" dir="ltr">
      <body className="min-h-screen flex flex-col bg-[#FFF9F7] text-[#343039]">
        <LanguageProvider>
          <CartProvider>
            <AnnouncementBar />
            <Navbar />
            <CartDrawer />
            <main className="flex-grow">{children}</main>
            <Footer />
          </CartProvider>
        </LanguageProvider>
      </body>
    </html>
  );
}
