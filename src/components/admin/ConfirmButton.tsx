"use client";

import { useId, useState } from "react";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogTitle } from "@/components/ui/alert-dialog";
import { buttonVariants } from "@/components/ui/button";

/**
 * Bouton d'action sensible avec confirmation (boîte de dialogue shadcn/Radix : focus piégé, Échap pour annuler).
 * Le bouton ouvre la boîte ; « Confirmer » valide le <form> parent. Les boutons de la boîte sont rendus hors du
 * formulaire (portail), d'où l'appel explicite à requestSubmit() sur le formulaire retrouvé.
 */
export default function ConfirmButton({
  children,
  message,
  className,
  confirmLabel = "Confirmer",
}: {
  children: React.ReactNode;
  message: string;
  className?: string;
  confirmLabel?: string;
}) {
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState<HTMLFormElement | null>(null);
  const titleId = useId();
  return (
    <>
      <button
        type="button"
        className={className ?? buttonVariants({ size: "sm", variant: "outline-destructive" })}
        onClick={(e) => {
          setForm(e.currentTarget.closest("form"));
          setOpen(true);
        }}
      >
        {children}
      </button>
      <AlertDialog open={open} onOpenChange={setOpen}>
        <AlertDialogContent aria-labelledby={titleId}>
          <AlertDialogTitle id={titleId}>Confirmation</AlertDialogTitle>
          <AlertDialogDescription>{message}</AlertDialogDescription>
          <AlertDialogFooter>
            <AlertDialogCancel>Annuler</AlertDialogCancel>
            <AlertDialogAction onClick={() => form?.requestSubmit()}>{confirmLabel}</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}
