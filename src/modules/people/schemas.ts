import { z } from "zod";
export const personStatusSchema = z.enum(["ACTIVE", "INACTIVE"]);
const optionalText = (max: number) => z.string().trim().max(max).optional();
export const createPersonSchema = z.strictObject({
  firstName: z.string().trim().min(1, "Introduce el nombre.").max(120),
  lastName: z.string().trim().min(1, "Introduce los apellidos.").max(120),
  employeeNumber: optionalText(64),
  email: z
    .string()
    .trim()
    .max(254)
    .pipe(z.union([z.email(), z.literal("")]))
    .optional(),
  phone: optionalText(40),
  department: optionalText(120),
  position: optionalText(120),
});
export const updatePersonSchema = createPersonSchema.extend({
  id: z.uuid(),
  status: personStatusSchema,
  version: z.number().int().nonnegative(),
});
export const personListSchema = z.strictObject({
  page: z.coerce.number().int().min(1).max(100000).default(1),
  q: z.string().trim().max(120).default(""),
  status: z.enum(["ALL", "ACTIVE", "INACTIVE"]).default("ALL"),
});
export const personSearchSchema = personListSchema.pick({
  page: true,
  q: true,
});
export const personFields = [
  { name: "firstName", label: "Nombre", required: true, maxLength: 120 },
  { name: "lastName", label: "Apellidos", required: true, maxLength: 120 },
  {
    name: "employeeNumber",
    label: "Número de empleado",
    required: false,
    maxLength: 64,
  },
  {
    name: "email",
    label: "Correo electrónico",
    required: false,
    maxLength: 254,
  },
  { name: "phone", label: "Teléfono", required: false, maxLength: 40 },
  {
    name: "department",
    label: "Departamento",
    required: false,
    maxLength: 120,
  },
  { name: "position", label: "Puesto", required: false, maxLength: 120 },
] as const;
