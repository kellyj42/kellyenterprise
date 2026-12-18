import { z } from "zod";
import { PAYMENT_METHODS } from "@/lib/settings/system-settings";

export const paymentMethodSchema = z.enum(PAYMENT_METHODS);
