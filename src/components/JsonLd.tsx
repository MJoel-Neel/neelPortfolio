/**
 * Insère des données structurées Schema.org (JSON-LD) dans la page. Le JSON est sérialisé de
 * façon sûre (échappement de « < ») pour empêcher toute injection de balise.
 */
import { jsonLd } from "@/lib/utils/text";

export default function JsonLd({ data }: { data: unknown }) {
  return <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLd(data) }} />;
}
