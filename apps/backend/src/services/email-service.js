import { getEmailConfig } from '../config/email-config.js';

export async function sendEmailVerificationCode({ email, code }) {
  const config = getEmailConfig();

  if (config.provider === 'console') {
    console.info(`[email-verification] Development code for ${email}: ${code}`);
    return;
  }

  if (!config.resendApiKey) {
    throw new Error(
      'RESEND_API_KEY is required when EMAIL_PROVIDER is resend.',
    );
  }

  const response = await fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${config.resendApiKey}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      from: config.from,
      to: [email],
      subject: 'Verificá tu cuenta de Truco Online',
      text: `Tu código de verificación es ${code}. Vence en 10 minutos.`,
      html: `<p>Tu código de verificación es:</p><p style="font-size: 28px; font-weight: bold; letter-spacing: 6px;">${code}</p><p>Vence en 10 minutos.</p>`,
    }),
  });

  if (!response.ok) {
    throw new Error(
      `Resend rejected the verification email with status ${response.status}.`,
    );
  }
}
