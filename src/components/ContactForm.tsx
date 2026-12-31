"use client";

/**
 * Formulaire de contact public. Envoi en JSON si JavaScript est actif, sinon formulaire HTML
 * classique (redirection) : fonctionne sans JS. Contient le champ piège anti-robot, le jeton
 * horodaté et le widget Turnstile optionnel.
 */
import Script from "next/script";
import { useId, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { cardVariants } from "@/components/ui/card";
import { Input, Textarea } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

type Fields = "nom" | "prenom" | "mail" | "objet" | "message";
type Status = { kind: "idle" } | { kind: "sending" } | { kind: "success"; message: string } | { kind: "error"; message: string };

const LIMITS = { nom: 100, prenom: 100, mail: 200, objet: 200, message: 2000 } as const;

export default function ContactForm({ formToken, turnstileSiteKey }: { formToken: string; turnstileSiteKey?: string }) {
  const uid = useId();
  const formRef = useRef<HTMLFormElement>(null);
  const [errors, setErrors] = useState<Partial<Record<Fields, string>>>({});
  const [status, setStatus] = useState<Status>({ kind: "idle" });
  const [count, setCount] = useState(0);

  const id = (f: Fields) => `${uid}-${f}`;

  function validate(fd: FormData): Partial<Record<Fields, string>> {
    const e: Partial<Record<Fields, string>> = {};
    const v = (k: Fields) => String(fd.get(k) ?? "").trim();
    if (v("nom").length < 2) e.nom = "Indiquez votre nom (2 caractères minimum).";
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v("mail"))) e.mail = "Adresse e-mail invalide.";
    if (v("objet").length < 3) e.objet = "L'objet doit contenir au moins 3 caractères.";
    if (v("message").length < 10) e.message = "Le message doit contenir au moins 10 caractères.";
    return e;
  }

  async function onSubmit(ev: React.FormEvent<HTMLFormElement>) {
    ev.preventDefault();
    const fd = new FormData(ev.currentTarget);
    const local = validate(fd);
    setErrors(local);
    if (Object.keys(local).length > 0) {
      const first = (Object.keys(local) as Fields[])[0];
      document.getElementById(id(first))?.focus();
      return;
    }
    setStatus({ kind: "sending" });
    try {
      const res = await fetch("/api/contact", { method: "POST", body: fd, headers: { Accept: "application/json" } });
      const data = (await res.json()) as { status: string; message: string; errors?: Record<string, string> };
      if (res.ok && data.status === "success") {
        setStatus({ kind: "success", message: data.message });
        formRef.current?.reset();
        setCount(0);
        setErrors({});
      } else {
        if (data.errors) setErrors(data.errors as Partial<Record<Fields, string>>);
        setStatus({ kind: "error", message: data.message || "Une erreur est survenue. Veuillez réessayer." });
      }
    } catch {
      setStatus({ kind: "error", message: "Impossible de joindre le serveur. Vérifiez votre connexion ou écrivez-moi directement par e-mail." });
    }
  }

  const sending = status.kind === "sending";
  const input = (f: Fields) => ({
    id: id(f),
    name: f,
    "aria-invalid": errors[f] ? (true as const) : undefined,
    "aria-describedby": errors[f] ? `${id(f)}-err` : undefined,
    maxLength: LIMITS[f],
  });
  const err = (f: Fields) =>
    errors[f] ? (
      <p id={`${id(f)}-err`} className="field-error">
        {errors[f]}
      </p>
    ) : null;

  return (
    <form ref={formRef} action="/api/contact" method="POST" onSubmit={onSubmit} noValidate className={cardVariants("flex flex-col gap-5 p-6 sm:p-8")}>
      {turnstileSiteKey && <Script src="https://challenges.cloudflare.com/turnstile/v0/api.js" strategy="lazyOnload" />}
      <input type="hidden" name="ts" value={formToken} />
      {/* Piège à robots : champ invisible, jamais rempli par un humain. */}
      <div className="hp-field" aria-hidden="true">
        <label>
          Ne pas remplir
          <input type="text" name="website" tabIndex={-1} autoComplete="off" />
        </label>
      </div>

      <div className="grid gap-5 sm:grid-cols-2">
        <div>
          <Label htmlFor={id("nom")}>Nom <span aria-hidden="true">*</span></Label>
          <Input {...input("nom")} type="text" autoComplete="family-name" required />
          {err("nom")}
        </div>
        <div>
          <Label htmlFor={id("prenom")}>Prénom</Label>
          <Input {...input("prenom")} type="text" autoComplete="given-name" />
        </div>
      </div>
      <div>
        <Label htmlFor={id("mail")}>E-mail <span aria-hidden="true">*</span></Label>
        <Input {...input("mail")} type="email" autoComplete="email" required />
        {err("mail")}
      </div>
      <div>
        <Label htmlFor={id("objet")}>Objet <span aria-hidden="true">*</span></Label>
        <Input {...input("objet")} type="text" required />
        {err("objet")}
      </div>
      <div>
        <Label htmlFor={id("message")}>Message <span aria-hidden="true">*</span></Label>
        <Textarea {...input("message")} rows={6} required onChange={(e) => setCount(e.target.value.length)} />
        <div className="flex justify-between gap-3">
          <div>{err("message")}</div>
          <p className="field-hint" aria-live="off">{count}/{LIMITS.message}</p>
        </div>
      </div>

      {turnstileSiteKey && <div className="cf-turnstile" data-sitekey={turnstileSiteKey} data-language="fr" />}

      <Button type="submit" disabled={sending}>
        {sending ? "Envoi en cours…" : "Envoyer le message"}
      </Button>

      <div role="status" aria-live="polite" className="min-h-6">
        {status.kind === "success" && <p className="rounded-lg border border-ok p-3 text-sm text-ok">✓ {status.message}</p>}
        {status.kind === "error" && (
          <p role="alert" className="rounded-lg border border-link bg-destructive/10 p-3 text-sm text-link">
            ✗ {status.message}
          </p>
        )}
      </div>
    </form>
  );
}
