// Génère docs/project-import.schema.json à partir du schéma zod utilisé par l'import (source unique).
import { writeFileSync } from "node:fs";
import { z } from "zod";
import { projectImportSchema } from "../src/lib/validation/project-import";

const schema = z.toJSONSchema(projectImportSchema, { io: "input", unrepresentable: "any" });
writeFileSync("docs/project-import.schema.json", JSON.stringify(schema, null, 2) + "\n");
console.log("docs/project-import.schema.json écrit.");
