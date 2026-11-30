import { ScrollViewStyleReset } from "expo-router/html";
import type { ReactNode } from "react";

export default function Root({ children }: { children: ReactNode }) {
  return (
    <html lang="en">
      <head>
        <meta charSet="utf-8" />
        <meta httpEquiv="X-UA-Compatible" content="IE=edge" />
        <meta
          name="viewport"
          content="width=device-width, initial-scale=1, shrink-to-fit=no"
        />
        <meta name="theme-color" content="#0a0a0b" />
        <title>Safelink</title>
        <ScrollViewStyleReset />
        <style dangerouslySetInnerHTML={{ __html: darkBackground }} />
      </head>
      <body>{children}</body>
    </html>
  );
}

const darkBackground = `
html, body {
  background-color: #0a0a0b;
  color: #f1f5f9;
}`;
