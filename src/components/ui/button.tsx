import * as React from "react";
import { Slot } from "@radix-ui/react-slot";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "@/lib/utils";

/**
 * Bouton shadcn/ui. `buttonVariants` s'utilise aussi sur un <Link> ou un <a> (même rendu qu'un bouton),
 * et `asChild` permet de rendre n'importe quel élément avec le style du bouton.
 * Couleurs : uniquement des jetons du thème (primary, secondary, destructive…) → modifiables via tweakcn.
 */
export const buttonVariants = cva(
  "inline-flex shrink-0 items-center justify-center gap-2 whitespace-nowrap rounded-full text-sm font-semibold transition-all disabled:pointer-events-none disabled:opacity-60 [&_svg]:pointer-events-none [&_svg:not([class*='size-'])]:size-4 [&_svg]:shrink-0 outline-none focus-visible:ring-[3px] focus-visible:ring-ring/60 aria-invalid:ring-destructive/40",
  {
    variants: {
      variant: {
        default: "bg-primary text-primary-foreground shadow-xs hover:bg-primary/90 hover:-translate-y-px",
        destructive: "bg-destructive text-white hover:bg-destructive/90",
        /** Bouton à contour rouge : actions destructives secondaires (supprimer). */
        "outline-destructive": "border-2 border-destructive/70 bg-transparent text-destructive-text hover:bg-destructive/10",
        outline: "border-2 border-border bg-transparent text-foreground hover:border-link hover:text-link",
        secondary: "bg-secondary text-secondary-foreground hover:bg-secondary/80",
        ghost: "hover:bg-accent hover:text-accent-foreground",
        link: "text-link underline-offset-4 hover:underline",
      },
      size: {
        default: "min-h-11 px-6 py-2.5",
        sm: "min-h-9 px-4 py-1.5 text-[0.85rem]",
        lg: "min-h-12 px-8 text-base",
        icon: "size-11",
      },
    },
    defaultVariants: { variant: "default", size: "default" },
  },
);

type ButtonProps = React.ComponentProps<"button"> & VariantProps<typeof buttonVariants> & { asChild?: boolean };

function Button({ className, variant, size, asChild = false, ...props }: ButtonProps) {
  const Comp = asChild ? Slot : "button";
  return <Comp data-slot="button" className={cn(buttonVariants({ variant, size, className }))} {...props} />;
}

export { Button };
