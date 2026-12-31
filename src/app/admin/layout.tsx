/**
 * Gabarit racine de /admin : pages jamais indexées (noindex) et jamais mises en cache.
 */
import type { Metadata } from "next";

export const metadata: Metadata = {
  title: { default: "Administration", template: "%s · Administration" },
  robots: { index: false, follow: false, nocache: true },
};
export const dynamic = "force-dynamic";

export default function AdminRoot({ children }: { children: React.ReactNode }) {
  return <div className="min-h-screen">{children}</div>;
}
