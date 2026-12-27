import { zValidator } from "@hono/zod-validator";
import { type Database, customers } from "@kontor/db";
import { Hono } from "hono";
import { z } from "zod";

const postalCodes = { DE: /^\d{5}$/, AT: /^\d{4}$/ };

const required = (field: string) => `Bitte ${field} eingeben.`;

const customerInput = z
  .object({
    name: z.string().min(1, required("einen Namen")),
    email: z.email("Bitte eine gültige E-Mail-Adresse eingeben."),
    street: z.string().min(1, required("eine Straße")),
    postalCode: z.string().min(1, required("eine Postleitzahl")),
    city: z.string().min(1, required("einen Ort")),
    country: z.enum(["DE", "AT"], 'Bitte ein Land auswählen: "DE" oder "AT".'),
    locale: z.enum(["de", "en"], 'Bitte eine Sprache auswählen: "de" oder "en".').default("de"),
  })
  .refine(({ country, postalCode }) => postalCodes[country].test(postalCode), {
    path: ["postalCode"],
    message: "Postleitzahlen haben in Deutschland fünf und in Österreich vier Ziffern.",
  });

export function customerRoutes(db: Database) {
  return new Hono()
    .get("/", async (c) => c.json(await db.select().from(customers).orderBy(customers.name)))
    .post(
      "/",
      zValidator("json", customerInput, (result, c) => {
        if (!result.success) {
          const errors = Object.fromEntries(
            result.error.issues.map((issue) => [String(issue.path[0] ?? "form"), issue.message]),
          );
          return c.json({ errors }, 400);
        }
      }),
      async (c) => {
        const [customer] = await db.insert(customers).values(c.req.valid("json")).returning();
        return c.json(customer!, 201);
      },
    );
}
