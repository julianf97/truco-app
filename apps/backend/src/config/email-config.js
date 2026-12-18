const EMAIL_PROVIDERS = new Set(['console', 'resend']);

export function getEmailConfig() {
  const provider = process.env.EMAIL_PROVIDER ?? 'console';

  if (!EMAIL_PROVIDERS.has(provider)) {
    throw new Error('EMAIL_PROVIDER must be either console or resend.');
  }

  return {
    provider,
    resendApiKey: process.env.RESEND_API_KEY ?? '',
    from: process.env.EMAIL_FROM ?? 'Truco Online <onboarding@resend.dev>',
  };
}
