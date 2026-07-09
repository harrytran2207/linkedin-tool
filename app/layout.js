import './globals.css';

export const metadata = {
  title: 'LinkedIn AI Visibility Scorer — Katalon',
  description:
    "Scores a post/article draft against a checklist built from LinkedIn Business's own guidance, cross-checked against independent studies (Semrush, Scrunch).",
};

export default function RootLayout({ children }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
