"use client";

/**
 * Formulaire générique du dashboard piloté par une description de champs (FieldDef). Gère
 * erreurs par champ, conservation des valeurs saisies après erreur, jeton CSRF, alerte «
 * modifications non enregistrées » et aperçu Markdown. Un seul composant pour tous les écrans
 * de saisie = comportement et accessibilité homogènes.
 */
import { useActionState, useEffect, useId, useState } from "react";
import Markdown from "../Markdown";
import { buttonVariants } from "@/components/ui/button";
import { cardVariants } from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import { Input } from "@/components/ui/input";
import { Checkbox, Select, Textarea } from "@/components/ui/input";

export type FieldDef =
  | { type: "heading"; label: string; hint?: string }
  | {
      type: "text" | "url" | "email" | "password" | "number" | "date" | "textarea" | "markdown" | "checkbox" | "select" | "file" | "files" | "checks";
      name: string;
      label: string;
      hint?: string;
      required?: boolean;
      rows?: number;
      maxLength?: number;
      autoComplete?: string;
      accept?: string;
      options?: { value: string; label: string }[];
      /** Valeur(s) actuelle(s) : string, "on" pour une case cochée, ou tableau pour les cases multiples. */
      value?: string | string[];
      current?: { src: string; alt: string };
    };

export type FormState = { ok?: boolean; errors?: Record<string, string>; message?: string; values?: Record<string, string | string[]> };
type Action = (prev: FormState, fd: FormData) => Promise<FormState>;

export default function AdminForm({
  action,
  fields,
  csrf,
  hidden,
  submitLabel = "Enregistrer",
}: {
  action: Action;
  fields: FieldDef[];
  /** Jeton CSRF de la session (absent pour les formulaires publics : connexion, mot de passe oublié). */
  csrf?: string;
  hidden?: Record<string, string>;
  submitLabel?: string;
}) {
  const uid = useId();
  const [state, formAction, pending] = useActionState<FormState, FormData>(action, {});
  const errors = state.errors ?? {};
  // Alerte « modifications non enregistrées » : active dès qu'un champ change, levée à l'envoi du formulaire.
  const [dirty, setDirty] = useState(false);
  useEffect(() => {
    if (!dirty) return;
    const warn = (e: BeforeUnloadEvent) => {
      e.preventDefault();
      e.returnValue = ""; // requis par certains navigateurs pour afficher la confirmation native
    };
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [dirty]);
  const firstError = Object.keys(errors)[0];

  return (
    <form action={formAction} onChange={() => setDirty(true)} onSubmit={() => setDirty(false)} className="space-y-5" encType="multipart/form-data" noValidate>
      {csrf && <input type="hidden" name="_csrf" value={csrf} />}
      {Object.entries(hidden ?? {}).map(([k, v]) => (
        <input key={k} type="hidden" name={k} value={v} />
      ))}

      <div role="status" aria-live="polite">
        {state.ok && <p className={cardVariants("p-3 text-sm")}>{state.message ?? "Enregistré."}</p>}
      </div>
      {state.errors && (
        <div role="alert" className={cardVariants("p-3 text-sm")} style={{ borderColor: "var(--link)" }}>
          <p className="font-semibold">Le formulaire contient des erreurs.</p>
          <ul className="list-disc pl-5 mt-1">
            {Object.entries(errors).map(([k, m]) => (
              <li key={k}>{m}</li>
            ))}
          </ul>
        </div>
      )}

      {fields.map((f, i) => {
        if (f.type === "heading") {
          return (
            <div key={`h${i}`} className="pt-4 border-t" style={{ borderColor: "var(--border)" }}>
              <h2 className="text-lg font-bold">{f.label}</h2>
              {f.hint && <p className="field-hint">{f.hint}</p>}
            </div>
          );
        }
        const id = `${uid}-${f.name}`;
        const err = errors[f.name];
        const common = {
          id,
          name: f.name,
          "aria-invalid": err ? true : undefined,
          "aria-describedby": [err ? `${id}-err` : "", f.hint ? `${id}-hint` : ""].filter(Boolean).join(" ") || undefined,
          autoFocus: firstError === f.name || undefined,
        };
        const submitted = state.values?.[f.name];
        const effective = submitted !== undefined ? submitted : f.value;
        const val = typeof effective === "string" ? effective : "";
        const fieldKey = `${f.name}:${state.errors ? JSON.stringify(effective ?? "") : "init"}`;
        let control: React.ReactNode;
        switch (f.type) {
          case "textarea":
            control = <Textarea {...common} rows={f.rows ?? 4} maxLength={f.maxLength} defaultValue={val} />;
            break;
          case "markdown":
            control = <MarkdownField {...common} rows={f.rows ?? 14} defaultValue={val} />;
            break;
          case "checkbox":
            control = (
              <label className="inline-flex items-center gap-2">
                <Checkbox {...common} defaultChecked={val === "on" || val === "true"} />
                <span>{f.label}</span>
              </label>
            );
            break;
          case "select":
            control = (
              <Select {...common} defaultValue={val}>
                {(f.options ?? []).map((o) => (
                  <option key={o.value} value={o.value}>
                    {o.label}
                  </option>
                ))}
              </Select>
            );
            break;
          case "file":
          case "files":
            control = (
              <div className="space-y-2">
                {f.current && (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={f.current.src} alt={f.current.alt || "Image actuelle"} className="h-24 w-auto rounded-lg border" style={{ borderColor: "var(--border)" }} />
                )}
                <Input {...common} type="file" accept={f.accept} multiple={f.type === "files"} />
              </div>
            );
            break;
          case "checks":
            control = (
              <fieldset className={cardVariants("grid sm:grid-cols-2 gap-1 max-h-60 overflow-auto p-3")}>
                <legend className="sr-only">{f.label}</legend>
                {(f.options ?? []).map((o) => (
                  <label key={o.value} className="inline-flex items-center gap-2 text-sm">
                    <Checkbox name={f.name} value={o.value} defaultChecked={Array.isArray(effective) ? effective.includes(o.value) : effective === o.value} className="size-4" />
                    {o.label}
                  </label>
                ))}
                {(f.options ?? []).length === 0 && <p className="text-sm">Aucun élément disponible.</p>}
              </fieldset>
            );
            break;
          default:
            control = <Input {...common} type={f.type} autoComplete={f.autoComplete} maxLength={f.maxLength} defaultValue={val} required={f.required} inputMode={f.type === "number" ? "numeric" : undefined} />;
        }
        return (
          <div key={fieldKey}>
            {f.type !== "checkbox" && (
              <Label htmlFor={f.type === "checks" ? undefined : id}>
                {f.label}
                {f.required && <span aria-hidden="true"> *</span>}
              </Label>
            )}
            {control}
            {f.hint && (
              <p id={`${id}-hint`} className="field-hint">
                {f.hint}
              </p>
            )}
            {err && (
              <p id={`${id}-err`} className="field-error">
                {err}
              </p>
            )}
          </div>
        );
      })}

      <div className="flex gap-3 pt-2">
        <button type="submit" className={buttonVariants()} disabled={pending}>
          {pending ? "Enregistrement…" : submitLabel}
        </button>
      </div>
    </form>
  );
}

function MarkdownField(props: React.ComponentProps<"textarea">) {
  const [text, setText] = useState(String(props.defaultValue ?? ""));
  const [preview, setPreview] = useState(false);
  return (
    <div>
      <div className="flex gap-2 mb-2">
        <button type="button" className={buttonVariants({ variant: "outline", size: "sm" })} aria-pressed={!preview} onClick={() => setPreview(false)}>
          Éditer
        </button>
        <button type="button" className={buttonVariants({ variant: "outline", size: "sm" })} aria-pressed={preview} onClick={() => setPreview(true)}>
          Aperçu
        </button>
      </div>
      {/* Le textarea reste dans le DOM (masqué) pour que la valeur soit toujours envoyée. */}
      <Textarea {...props} defaultValue={undefined} value={text} onChange={(e) => setText(e.target.value)} className="font-mono" hidden={preview} />
      {preview && (
        <div className={cardVariants("p-4")} aria-live="polite">
          {text.trim() ? <Markdown source={text} /> : <p>Rien à prévisualiser.</p>}
        </div>
      )}
    </div>
  );
}
