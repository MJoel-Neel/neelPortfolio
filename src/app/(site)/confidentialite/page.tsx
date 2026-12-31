/**
 * Politique de confidentialité (formulaire de contact, durée de conservation configurable).
 */
import type { Metadata } from "next";
import { getSite } from "@/lib/site";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Politique de confidentialité", alternates: { canonical: "/confidentialite" }, description: "Données collectées par le formulaire de contact et vos droits." };

export default async function PrivacyPage() {
  const { settings: s, name } = await getSite();
  const months = s?.privacyRetentionMonths ?? 12;
  const contact = s?.legalContactEmail || s?.email;
  return (
    <div className="container-page section">
      <h1 className="text-4xl font-extrabold">Politique de confidentialité</h1>
      <div className="prose-md mt-8">
        <h2>Responsable du traitement</h2>
        <p>{s?.legalPublisher || name}{contact ? <> — <a href={`mailto:${contact}`}>{contact}</a></> : null}</p>
        <h2>Données collectées</h2>
        <p>Via le formulaire de contact : nom, prénom (facultatif), adresse e-mail, objet et contenu du message. Pour limiter les abus, une empreinte irréversible de votre adresse IP est conservée (l&apos;adresse elle-même n&apos;est pas stockée).</p>
        <h2>Finalité et base légale</h2>
        <p>Répondre à votre demande (intérêt légitime / mesures précontractuelles) et protéger le formulaire contre le spam.</p>
        <h2>Durée de conservation</h2>
        <p>Les messages sont conservés {months} mois maximum, puis supprimés.</p>
        <h2>Cookies et suivi</h2>
        <p>Ce site n&apos;utilise aucun cookie publicitaire ni outil de mesure d&apos;audience. Votre préférence de thème (clair/sombre) est enregistrée dans le stockage local de votre navigateur. Les polices sont hébergées sur ce site (aucune requête vers Google Fonts).</p>
        <h2>Vos droits</h2>
        <p>Vous pouvez demander l&apos;accès, la rectification ou la suppression de vos données en écrivant à {contact ? <a href={`mailto:${contact}`}>{contact}</a> : "l'éditeur du site"}. Vous pouvez aussi saisir la CNIL (cnil.fr).</p>
      </div>
    </div>
  );
}
