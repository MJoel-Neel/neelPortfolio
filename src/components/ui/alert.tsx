import * as React from "react";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "@/lib/utils";

/** Bandeau d'information / d'erreur. `role` est à fournir par l'appelant (status pour une info, alert pour une erreur). */
const alertVariants = cva("relative w-full rounded-xl border bg-card px-4 py-3 text-sm", {
  variants: { variant: { default: "text-card-foreground", destructive: "border-destructive/60 text-card-foreground" } },
  defaultVariants: { variant: "default" },
});

function Alert({ className, variant, ...props }: React.ComponentProps<"div"> & VariantProps<typeof alertVariants>) {
  return <div data-slot="alert" className={cn(alertVariants({ variant }), className)} {...props} />;
}

export { Alert };
