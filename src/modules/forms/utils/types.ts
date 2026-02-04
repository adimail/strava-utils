import type * as z from "zod";
import type { stepOneSchema, stepTwoSchema, stepThreeSchema } from "./schemas";

export type StepOneData = z.infer<typeof stepOneSchema>;
export type StepTwoData = z.infer<typeof stepTwoSchema>;
export type StepThreeData = z.infer<typeof stepThreeSchema>;

export type MultiStepFormData = StepOneData & StepTwoData & StepThreeData;