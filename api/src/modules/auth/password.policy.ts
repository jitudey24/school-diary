/**
 * Password policy (docs/08 §2 `modules/auth/password.policy.ts`).
 * Applied by Better Auth on sign-in/credential writes and by admin-provisioned
 * accounts (POST /users). Never log or echo passwords anywhere.
 */
export const PASSWORD_POLICY = {
  min: 8,
  max: 128,
} as const;

export const isPasswordLengthValid = (password: string): boolean =>
  password.length >= PASSWORD_POLICY.min && password.length <= PASSWORD_POLICY.max;
