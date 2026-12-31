import * as React from "react";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "@/lib/utils";

/** Pastille (technologie, statut). `asChild` n'est pas nécessaire ici : on l'applique via badgeVariants sur un <Link>. */
export const badgeVariants = cva("inline-flex w-fit items-center rounded-full border px-3 py-0.5 text-xs font-medium whitespace-nowrap", {
  variants: {
    variant: {
      default: "border-border bg-secondary text-muted-foreground",
      primary: "border-transparent bg-primary text-primary-foreground",
      outline: "border-border text-foreground",
    },
  },
  defaultVariants: { variant: "default" },
});

function Badge({ className, variant, ...props }: React.ComponentProps<"span"> & VariantProps<typeof badgeVariants>) {
  return <span data-slot="badge" className={cn(badgeVariants({ variant }), className)} {...props} />;
}

export { Badge };
