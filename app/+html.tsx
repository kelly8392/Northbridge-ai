import { ScrollViewStyleReset } from "expo-router/html";
import type { ReactNode } from "react";

export default function Root({ children }: { children: ReactNode }) {
  return (
    <html lang="en">
      <head>
        <meta charSet="utf-8" />
        <meta httpEquiv="X-UA-Compatible" content="IE=edge" />
        <meta name="viewport" content="width=device-width, initial-scale=1, maximum-scale=1, viewport-fit=cover" />
        <meta name="theme-color" content="#080D18" />
        <meta name="description" content="Northbridge private market intelligence ecosystem." />
        <meta name="mobile-web-app-capable" content="yes" />
        <meta name="apple-mobile-web-app-capable" content="yes" />
        <meta name="apple-mobile-web-app-status-bar-style" content="black-translucent" />
        <meta name="apple-mobile-web-app-title" content="Northbridge" />
        <link rel="manifest" href="/manifest.json" />
        <link rel="icon" type="image/svg+xml" href="/favicon.svg" />
        <link rel="apple-touch-icon" href="/icons/northbridge-mark.svg" />
        <title>Northbridge | Markets. Intelligence. Discipline.</title>
        <script
          dangerouslySetInnerHTML={{
            __html: `
              if (typeof window !== "undefined" && "serviceWorker" in navigator) {
                window.addEventListener("load", function () {
                  navigator.serviceWorker.register("/service-worker.js", { scope: "/" })
                    .catch(function (error) {
                      console.error("Northbridge offline support could not be enabled.", error);
                    });
                });
              }
            `,
          }}
        />
      </head>
      <body style={{ margin: 0, minHeight: "100vh", backgroundColor: "#080D18" }}>
        <ScrollViewStyleReset />
        {children}
      </body>
    </html>
  );
}
