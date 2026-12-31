import * as React from "react";
import { cn } from "@/lib/utils";

/** Champ de saisie shadcn/ui. Le style d'erreur suit l'attribut aria-invalid (accessible). */
export const inputClasses =
  "w-full min-w-0 rounded-lg border border-input bg-secondary px-3.5 py-2.5 text-[0.95rem] text-foreground transition-colors placeholder:text-muted-foreground hover:border-muted-foreground outline-none focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/50 aria-invalid:border-destructive aria-invalid:ring-destructive/30 disabled:cursor-not-allowed disabled:opacity-60";

function Input({ className, type, ...props }: React.ComponentProps<"input">) {
  return <input type={type} data-slot="input" className={cn(inputClasses, className)} {...props} />;
}

function Textarea({ className, ...props }: React.ComponentProps<"textarea">) {
  return <textarea data-slot="textarea" className={cn(inputClasses, "min-h-20 resize-y", className)} {...props} />;
}

/** Liste déroulante native (la plus accessible, y compris sur mobile), au style shadcn. */
function Select({ className, ...props }: React.ComponentProps<"select">) {
  return <select data-slot="select" className={cn(inputClasses, "h-auto appearance-auto", className)} {...props} />;
}

/** Case à cocher native : navigable au clavier et lisible par les lecteurs d'écran sans surcouche. */
function Checkbox({ className, ...props }: Omit<React.ComponentProps<"input">, "type">) {
  return <input type="checkbox" data-slot="checkbox" className={cn("size-5 shrink-0 cursor-pointer rounded border-input accent-[var(--primary)] focus-visible:ring-[3px] focus-visible:ring-ring/50", className)} {...props} />;
}

export { Input, Textarea, Select, Checkbox };
