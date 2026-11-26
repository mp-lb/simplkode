import {
  createGreeting,
  greetingInputSchema,
  type Greeting,
} from "@mp-lb/simplcode-core";

/** Validates untrusted renderer input before running domain logic. */
export const greet = (input: unknown): Greeting =>
  createGreeting(greetingInputSchema.parse(input));
