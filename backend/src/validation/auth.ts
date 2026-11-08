import { z } from 'zod';

export const otpRequestSchema = z.object({
  phone_number: z.string().min(6).max(32),
});

export const otpVerifySchema = z.object({
  phone_number: z.string().min(6).max(32),
  otp: z.string().trim().regex(/^\d{6}$/, 'OTP must be 6 digits'),
});
