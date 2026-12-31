"use client";

import { useState } from "react";
import { Select } from "@/components/ui/input";
import { buttonVariants } from "@/components/ui/button";

/**
 * Barre d'actions en lot : case « tout sélectionner » + choix de l'action.
 * Les cases des lignes (name="ids") sont dans le même <form> ; ce composant ne fait que les cocher/décocher.
 */
export default function BulkBar({ ops }: { ops: { value: string; label: string; danger?: boolean }[] }) {
  const [op, setOp] = useState(ops[0]?.value ?? "");
  const selected = ops.find((o) => o.value === op);
  return (
    <div className="flex flex-wrap items-center gap-3 mb-3">
      <label className="inline-flex items-center gap-2 text-sm">
        <input
          type="checkbox"
          className="size-4"
          onChange={(e) => {
            const form = e.currentTarget.closest("form");
            form?.querySelectorAll<HTMLInputElement>('input[name="ids"]').forEach((c) => (c.checked = e.currentTarget.checked));
          }}
        />
        Tout sélectionner
      </label>
      <label className="sr-only" htmlFor="bulk-op">
        Action à appliquer à la sélection
      </label>
      <Select id="bulk-op" name="_op" className="w-auto" value={op} onChange={(e) => setOp(e.target.value)}>
        {ops.map((o) => (
          <option key={o.value} value={o.value}>
            {o.label}
          </option>
        ))}
      </Select>
      <button
        type="submit"
        className={buttonVariants({ size: "sm", variant: selected?.danger ? "outline-destructive" : "outline" })}
        onClick={(e) => {
          const form = e.currentTarget.closest("form");
          const n = form?.querySelectorAll('input[name="ids"]:checked').length ?? 0;
          if (n === 0) {
            e.preventDefault();
            window.alert("Cochez au moins une ligne.");
          } else if (selected?.danger && !window.confirm(`${selected.label} : ${n} élément(s). Cette action est définitive. Continuer ?`)) e.preventDefault();
        }}
      >
        Appliquer
      </button>
    </div>
  );
}
