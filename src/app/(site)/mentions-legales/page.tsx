/**
 * Mentions légales, construites à partir des paramètres du site (rien d'inventé : champs vides
 * = signalés).
 */
import type { Metadata } from "next";
import { getSite } from "@/lib/site";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Mentions légales", alternates: { canonical: "/mentions-legales" }, description: "Mentions légales du site." };

export default async function LegalPage() {
  const { settings: s, name } = await getSite();
  return (
    <div className="container-page section">
      <h1 className="text-4xl font-extrabold">Mentions légales</h1>
      <div className="prose-md mt-8">
        <h2>Éditeur du site</h2>
        <p>
          {s?.legalPublisher || name}
          {s?.city ? `, ${s.city}` : ""}
          {s?.legalContactEmail ? <> — contact : <a href={`mailto:${s.legalContactEmail}`}>{s.legalContactEmail}</a></> : null}
        </p>
        <h2>Hébergement</h2>
        <p>{s?.legalHostName ? <>{s.legalHostName}{s.legalHostDetails ? ` — ${s.legalHostDetails}` : ""}</> : "Informations d'hébergement non renseignées."}</p>
        <h2>Propriété intellectuelle</h2>
        <p>Les contenus de ce site (textes, images, code) sont la propriété de {name}, sauf mention contraire. Toute reproduction sans autorisation est interdite.</p>
        <h2>Données personnelles</h2>
        <p>Le traitement des données saisies dans le formulaire de contact est décrit dans la <a href="/confidentialite">politique de confidentialité</a>.</p>
      </div>
    </div>
  );
}
