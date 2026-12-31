"use client";

/**
 * Formulaire de connexion (étape 1 : e-mail + mot de passe). Appelle la Server Action
 * loginAction ; l'erreur est volontairement générique.
 */
import { useActionState } from "react";
import { loginAction } from "@/app/admin/actions";
import type { FormState } from "./AdminForm";
import { buttonVariants } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Input } from "@/components/ui/input";

export default function LoginForm() {
  const [state, action, pending] = useActionState<FormState, FormData>(loginAction, {});
  const err = state.errors?._form;
  return (
    <form action={action} className="space-y-4" noValidate>
      {err && (
        <p role="alert" className="field-error">
          {err}
        </p>
      )}
      <div>
        <Label htmlFor="email">
          E-mail
        </Label>
        <Input id="email" name="email" type="email" autoComplete="username" required />
      </div>
      <div>
        <Label htmlFor="password">
          Mot de passe
        </Label>
        <Input id="password" name="password" type="password" autoComplete="current-password" required />
      </div>
      <button type="submit" className={buttonVariants({ className: "w-full" })} disabled={pending}>
        {pending ? "Connexion…" : "Se connecter"}
      </button>
    </form>
  );
}
