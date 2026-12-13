import { Head, Html, Main, NextScript } from 'next/document';
import { THEME_BOOTSTRAP_SCRIPT, supportedColorSchemes } from '@/lib/theme';
import { ERROR_RECOVERY_SPECULATION_RULES } from '@/lib/error-recovery-speculation';
import { ErrorRecoveryStyle } from '@/components/ErrorRecoveryTransitionStyles';
const scriptDangerouslySetInnerHTML__html = { __html: ERROR_RECOVERY_SPECULATION_RULES } as const;
const scriptDangerouslySetInnerHTML = { __html: THEME_BOOTSTRAP_SCRIPT } as const;

export default function ErrorDocument() {
  return (
    <Html lang="de" suppressHydrationWarning>
      <Head>
        <meta name="color-scheme" content={supportedColorSchemes} />
        <ErrorRecoveryStyle enabled />
        <link rel="icon" href="/favicon.svg" type="image/svg+xml" sizes="any" />
        <link rel="apple-touch-icon" href="/apple-icon.png" />
        <script dangerouslySetInnerHTML={scriptDangerouslySetInnerHTML} />
        <script
          id="error-recovery-speculation"
          type="speculationrules"
          dangerouslySetInnerHTML={scriptDangerouslySetInnerHTML__html}
        />
      </Head>
      <body>
        <Main />
        <NextScript />
      </body>
    </Html>
  );
}
