import { randomInt } from "crypto";

export function generateOtp(): string {
  return randomInt(1000, 9999).toString();
}
