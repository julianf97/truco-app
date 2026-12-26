export type AuthMode = 'login' | 'register';

export interface AuthUser {
  id: number;
  username: string;
  email: string;
  role: string;
  enabled: boolean;
  hasGoogleLogin: boolean;
  hasPassword: boolean;
  emailVerified: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface AuthResponse {
  user: AuthUser;
  accessToken: string;
  refreshToken: string;
  tokenType: string;
}

export interface EmailVerificationRequiredResponse {
  verificationRequired: true;
  email: string;
}

export type AuthOperationResponse =
  AuthResponse | EmailVerificationRequiredResponse;

export interface LoginCredentials {
  email: string;
  password: string;
}

export interface RegisterCredentials extends LoginCredentials {
  username: string;
}

export interface GoogleRegistrationCredentials {
  credential: string;
  username: string;
}

export interface AuthFormValues extends RegisterCredentials {
  confirmPassword: string;
}

export type FormErrors = Partial<Record<keyof AuthFormValues, string>>;
