import { z } from "zod";
import { idSchema } from "./common";

export const USER_ROLES = ["OWNER", "MANAGER", "CASHIER"] as const;

const nameSchema = z.string().trim().min(2).max(100);
const emailSchema = z
  .string()
  .trim()
  .email()
  .max(254)
  .transform((email) => email.toLowerCase());
const passwordSchema = z.string().min(8).max(128);

export const createUserSchema = z.object({
  name: nameSchema,
  email: emailSchema,
  password: passwordSchema,
  role: z.enum(USER_ROLES),
});

export const updateUserSchema = z.object({
  userId: idSchema,
  name: nameSchema,
  email: emailSchema,
  role: z.enum(USER_ROLES),
  isActive: z.enum(["true", "false"]).transform((value) => value === "true"),
  password: z
    .string()
    .max(128)
    .refine((value) => value === "" || value.length >= 8, {
      message: "Password must be at least 8 characters.",
    }),
});

export const deleteUserSchema = z.object({
  userId: idSchema,
});
