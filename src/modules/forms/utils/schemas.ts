import { zodResolver } from "@hookform/resolvers/zod";
import * as z from "zod";

export const stepOneSchema = z.object({
  fullName: z
    .string()
    .min(2, "Min 2 chars")
    .max(100)
    .regex(/^[a-zA-Z\s]*$/, "No special characters"),
  email: z.string().email("Invalid email format"),
  phone: z.string().min(10, "Invalid phone number"),
  age: z.coerce.number().min(18, "Must be 18+").max(100),
  income: z.coerce
    .number()
    .min(0, "Cannot be negative")
    .multipleOf(0.01, "Max 2 decimal places"),
});

export const stepTwoSchema = z
  .object({
    bio: z.string().min(50, "Bio must be at least 50 characters").max(500),
    whyOnboard: z.string().max(1000).optional(),
    userType: z.enum(["individual", "company", "freelancer"]),
    companyName: z.string().optional(),
    services: z.array(z.string()).min(1, "Select at least one service"),
  })
  .refine(
    (data) => {
      if (data.userType === "company" && !data.companyName) return false;
      return true;
    },
    { message: "Company name is required", path: ["companyName"] },
  );

export const stepThreeSchema = z.object({
  profilePhoto: z.custom<FileList>(
    (val) => val instanceof FileList && val.length > 0,
    "Profile photo is required",
  ),
  supportingDocs: z
    .custom<FileList | undefined>(
      (val) => val === undefined || val instanceof FileList,
      "Invalid file",
    )
    .optional(),
  terms: z.boolean().default(false).pipe(
    z.literal(true, { errorMap: () => ({ message: "Must accept terms" }) }),
  ),
  consent: z.boolean().default(false).pipe(
    z.literal(true, { errorMap: () => ({ message: "Must grant consent" }) }),
  ),
});

// Resolvers array for multi-step navigation
export const STEP_RESOLVERS = [
  zodResolver(stepOneSchema),
  zodResolver(stepTwoSchema),
  zodResolver(stepThreeSchema),
] as const;

// Single schema for file upload demo
export const fileUploadSchema = z.object({
  documents: z.custom<FileList>(
    (val) => val instanceof FileList && val.length > 0,
    "At least one file is required",
  ),
});