import type { Metadata } from 'next';
import './globals.css';

export const metadata: Metadata = {
  title: 'Image generation playground',
  description: 'Client-side image generation playground for Azure OpenAI gpt-image deployments.',
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body className="min-h-screen antialiased">{children}</body>
    </html>
  );
}
