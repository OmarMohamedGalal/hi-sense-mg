import type { Metadata } from 'next';
import './globals.css';
import { LanguageProvider } from './context/LanguageContext';
import { AuthProvider } from './context/AuthContext';
import { CartProvider } from './context/CartContext';
import Navbar from './components/Navbar';
import Footer from './components/Footer';

export const metadata: Metadata = {
    title: 'Hi-sense MG | لابتوبات وقطع كمبيوتر',
    description: 'لابتوبات وقطع كمبيوتر مستعملة في مصر الجديدة، القاهرة. الأسعار والمتوفر محدثة من الكتالوج مباشرة.',
    keywords: 'laptops, used laptops, PC components, Egypt, hi-sense, لابتوب مستعمل',
};

// Set lang/dir from the saved preference before first paint (Arabic RTL default).
const langInitScript = `(function(){try{var l=localStorage.getItem('language');if(l==='en'){document.documentElement.lang='en';document.documentElement.dir='ltr';}else{document.documentElement.lang='ar';document.documentElement.dir='rtl';}}catch(e){}})();`;

export default function RootLayout({
    children,
}: Readonly<{
    children: React.ReactNode;
}>) {
    return (
        <html lang="ar" dir="rtl" suppressHydrationWarning>
            <body className="font-sans bg-bg text-ink antialiased min-h-screen flex flex-col">
                <script dangerouslySetInnerHTML={{ __html: langInitScript }} />
                <LanguageProvider>
                    <AuthProvider>
                        <CartProvider>
                            <Navbar />
                            <main className="flex-grow pt-[72px]">{children}</main>
                            <Footer />
                        </CartProvider>
                    </AuthProvider>
                </LanguageProvider>
            </body>
        </html>
    );
}
