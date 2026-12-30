import { ScrollViewStyleReset } from "expo-router/html";
import type { ReactNode } from "react";

export default function Root({ children }: { children: ReactNode }) {
  return (
    <html lang="en">
      <head>
        <meta charSet="utf-8" />
        <meta httpEquiv="X-UA-Compatible" content="IE=edge" />
        <meta name="viewport" content="width=device-width, initial-scale=1, maximum-scale=1" />
        <meta name="theme-color" content="#080D18" />
        <meta name="description" content="Northbridge private market intelligence ecosystem." />
        <title>Northbridge | Markets. Intelligence. Discipline.</title>
      </head>
      <body style={{ margin: 0, minHeight: "100vh", backgroundColor: "#080D18" }}>
        <ScrollViewStyleReset />
        {children}
      </body>
    </html>
  );
}
