import '../pages-error.css';
import type { AppProps } from 'next/app';
import Footer from '@/components/Footer';
import SiteHeader from '@/components/SiteHeader';
import { ThemeProvider } from '@/components/theme/ThemeProvider';
import { geist } from '@/lib/fonts';

/** The native static 500 document shares the application's visual foundation. */
export default function ErrorApp({ Component, pageProps }: AppProps) {
  return (
    <div className={[geist.variable, 'app-body'].join(' ')}>
      <ThemeProvider>
        <a href="#main-content" className="skip-link">
          Zum Inhalt springen
        </a>
        <SiteHeader />
        <Component {...pageProps} />
        <Footer />
      </ThemeProvider>
    </div>
  );
}
