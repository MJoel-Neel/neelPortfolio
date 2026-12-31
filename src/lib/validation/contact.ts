/**
 * Schéma zod du formulaire de contact (longueurs en caractères, e-mail valide).
 */
import { z } from "zod";
import { line, multiline, optionalLine } from "./common";

export const contactSchema = z.object({
  nom: line("Le nom", 2, 100),
  prenom: optionalLine("Le prénom", 100),
  mail: z
    .string({ error: "L'adresse e-mail est requise." })
    .transform((v) => v.trim())
    .refine((v) => v.length <= 200, "L'adresse e-mail est trop longue.")
    .refine((v) => z.email().safeParse(v).success, "Adresse e-mail invalide."),
  objet: line("L'objet", 3, 200),
  message: multiline("Le message", 2000, 10),
});

export type ContactInput = z.infer<typeof contactSchema>;
