import { zValidator } from "@hono/zod-validator";
import { type Database, customers } from "@kontor/db";
import { Hono } from "hono";
import { z } from "zod";

const postalCodes = { DE: /^\d{5}$/, AT: /^\d{4}$/ };

const customerInput = z
  .object({
    name: z.string().min(1, "darf nicht leer sein"),
    email: z.email("ist keine gültige E-Mail-Adresse"),
    street: z.string().min(1, "darf nicht leer sein"),
    postalCode: z.string(),
    city: z.string().min(1, "darf nicht leer sein"),
    country: z.enum(["DE", "AT"], "ist ungültig"),
    locale: z.enum(["de", "en"], "ist ungültig").default("de"),
  })
  .refine(({ country, postalCode }) => postalCodes[country].test(postalCode), {
    path: ["postalCode"],
    message: "hat in Deutschland fünf und in Österreich vier Stellen",
  });

const fieldNames: Record<string, string> = {
  name: "Name",
  email: "E-Mail",
  street: "Straße",
  postalCode: "PLZ",
  city: "Ort",
  country: "Land",
  locale: "Sprache",
};

export function customerRoutes(db: Database) {
  return new Hono()
    .get("/", async (c) => c.json(await db.select().from(customers).orderBy(customers.name)))
    .post(
      "/",
      zValidator("json", customerInput, (result, c) => {
        if (result.success) return;
        const problems = result.error.issues
          .map((issue) => `${fieldNames[String(issue.path[0])] ?? "Eingabe"}: ${issue.message}.`)
          .join(" ");
        return c.json({ message: `Bitte die Eingaben prüfen. ${problems}` }, 400);
      }),
      async (c) => {
        const [customer] = await db.insert(customers).values(c.req.valid("json")).returning();
        return c.json(customer!, 201);
      },
    );
}
