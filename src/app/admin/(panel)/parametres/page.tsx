/**
 * Paramètres du site : identité publique unique, contact, bloc alternance, mentions légales.
 * Source unique reprise sur tout le site.
 */
import { requireAdmin } from "@/lib/auth/session";
import { adminSettings } from "@/lib/admin/queries";
import AdminForm, { type FieldDef } from "@/components/admin/AdminForm";
import { PageHeader } from "@/components/admin/ui";
import { saveSettingsAction } from "../../actions";

export const metadata = { title: "Paramètres du site" };

export default async function SettingsAdmin() {
  const session = await requireAdmin();
  const d = await adminSettings();
  const s = d?.s;
  const v = (x: string | null | undefined) => x ?? "";
  const img = (m?: { url: string; alt: string }) => (m ? { src: m.url, alt: m.alt } : undefined);
  const fields: FieldDef[] = [
    { type: "heading", label: "Identité publique", hint: "Source unique : nom, intitulé et contacts sont repris partout sur le site." },
    { type: "text", name: "publicName", label: "Nom public", required: true, value: v(s?.publicName) },
    { type: "text", name: "headline", label: "Intitulé (titre professionnel)", required: true, value: v(s?.headline) },
    { type: "text", name: "tagline", label: "Accroche", value: v(s?.tagline) },
    { type: "textarea", name: "bio", label: "Présentation", rows: 5, value: v(s?.bio), maxLength: 1200 },
    { type: "textarea", name: "metaDescription", label: "Description pour les moteurs de recherche (170 car. max)", rows: 2, value: v(s?.metaDescription), maxLength: 170 },
    { type: "file", name: "heroImage", label: "Visuel de l'accueil", accept: "image/jpeg,image/png,image/webp,image/avif", current: img(d?.hero) },
    { type: "text", name: "heroAlt", label: "Texte alternatif du visuel d'accueil", value: v(d?.hero?.alt) },
    { type: "file", name: "aboutImage", label: "Image « À propos »", accept: "image/jpeg,image/png,image/webp,image/avif", current: img(d?.about) },
    { type: "text", name: "aboutAlt", label: "Texte alternatif « À propos »", value: v(d?.about?.alt) },
    { type: "heading", label: "Contact" },
    { type: "text", name: "city", label: "Ville", value: v(s?.city) },
    { type: "text", name: "region", label: "Zone de mobilité", value: v(s?.region) },
    { type: "email", name: "email", label: "E-mail public", value: v(s?.email) },
    { type: "text", name: "phone", label: "Téléphone", value: v(s?.phone) },
    { type: "checkbox", name: "showPhone", label: "Afficher le téléphone publiquement", value: s?.showPhone ? "on" : "" },
    { type: "url", name: "linkedinUrl", label: "LinkedIn", value: v(s?.linkedinUrl) },
    { type: "url", name: "githubUrl", label: "GitHub", value: v(s?.githubUrl) },
    { type: "heading", label: "Recherche d'alternance" },
    { type: "checkbox", name: "alternanceOpen", label: "Afficher le bloc « Recherche d'alternance »", value: s?.alternanceOpen ? "on" : "" },
    { type: "text", name: "alternanceTitle", label: "Titre du bloc", value: v(s?.alternanceTitle) },
    { type: "text", name: "alternanceDomain", label: "Domaine recherché", value: v(s?.alternanceDomain) },
    { type: "text", name: "alternanceStart", label: "Début souhaité", value: v(s?.alternanceStart) },
    { type: "text", name: "alternanceRhythm", label: "Rythme", value: v(s?.alternanceRhythm) },
    { type: "text", name: "alternanceZone", label: "Zone", value: v(s?.alternanceZone) },
    { type: "textarea", name: "alternanceNote", label: "Note", rows: 3, value: v(s?.alternanceNote) },
    { type: "heading", label: "Mentions légales et confidentialité", hint: "À compléter avec vos informations réelles." },
    { type: "text", name: "legalPublisher", label: "Éditeur du site", value: v(s?.legalPublisher) },
    { type: "email", name: "legalContactEmail", label: "E-mail de contact légal", value: v(s?.legalContactEmail) },
    { type: "text", name: "legalHostName", label: "Hébergeur", value: v(s?.legalHostName) },
    { type: "text", name: "legalHostDetails", label: "Coordonnées de l'hébergeur", value: v(s?.legalHostDetails) },
    { type: "number", name: "privacyRetentionMonths", label: "Conservation des messages (mois)", value: String(s?.privacyRetentionMonths ?? 12) },
  ];
  return (
    <>
      <PageHeader title="Paramètres du site" />
      <AdminForm action={saveSettingsAction} fields={fields} csrf={session.csrfToken} hidden={{ _id: "1" }} />
    </>
  );
}
