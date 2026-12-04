import { Resend } from 'resend';

const getResendClient = (): Resend => {
  const apiKey = process.env.RESEND_API_KEY;

  return new Resend(apiKey);
};

// Logo servido pelo site (kentouryukaipass-web/public/email). PNG porque nem
// todo cliente de e-mail exibe webp/svg.
const siteUrl = () =>
  (process.env.WEB_APP_URL || 'https://pass.kentouryukai.com.br').replace(
    /\/+$/,
    ''
  );

const SHIHAN = 'Shihan Jeovaldo Barreto';

// Layout em tabelas e estilos inline: é o que funciona em Gmail, Outlook e
// Apple Mail. Cores da marca: vermelho #d71920, preto #090909.
export const verificationCodeHtml = (code: string) => `<!DOCTYPE html>
<html lang="pt-BR">
  <head>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1" />
    <meta name="color-scheme" content="light" />
    <title>Seu código de acesso</title>
  </head>
  <body style="margin: 0; padding: 0; background-color: #f4f2f7;">
    <div style="display: none; max-height: 0; overflow: hidden; opacity: 0;">
      Seu código de acesso é ${code}. Ele vale por 10 minutos.
    </div>
    <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="background-color: #f4f2f7;">
      <tr>
        <td align="center" style="padding: 32px 16px;">
          <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="max-width: 520px; background-color: #ffffff; border-radius: 16px; overflow: hidden; font-family: Arial, Helvetica, sans-serif; color: #171717;">
            <tr>
              <td style="height: 6px; background-color: #d71920; font-size: 0; line-height: 0;">&nbsp;</td>
            </tr>
            <tr>
              <td align="center" style="padding: 32px 32px 8px;">
                <img src="${siteUrl()}/email/logo-kentouryukai.png" width="96" height="96" alt="Kentouryukai Karate" style="display: block; width: 96px; height: 96px; border: 0;" />
                <p style="margin: 16px 0 0; font-size: 12px; letter-spacing: 3px; text-transform: uppercase; color: #8a8790;">Kentouryukai Karate</p>
                <h1 style="margin: 4px 0 0; font-size: 22px; font-weight: bold; color: #090909;">Kentouryukai <span style="color: #d71920;">Pass</span></h1>
              </td>
            </tr>
            <tr>
              <td style="padding: 24px 32px 8px; font-size: 16px; line-height: 1.5;">
                <p style="margin: 0 0 12px;">Olá!</p>
                <p style="margin: 0;">Use o código abaixo para entrar na sua carteirinha digital:</p>
              </td>
            </tr>
            <tr>
              <td align="center" style="padding: 20px 32px;">
                <div style="display: inline-block; padding: 16px 28px; border-radius: 12px; background-color: #090909; color: #ffffff; font-family: 'Courier New', Courier, monospace; font-size: 34px; font-weight: bold; letter-spacing: 8px;">${code}</div>
                <p style="margin: 12px 0 0; font-size: 14px; color: #55525a;">O código vale por <strong>10 minutos</strong>.</p>
              </td>
            </tr>
            <tr>
              <td style="padding: 8px 32px 24px; font-size: 14px; line-height: 1.5; color: #6b6870;">
                Se você não pediu este código, ignore este e-mail. Sua conta continua segura.
              </td>
            </tr>
            <tr>
              <td style="padding: 0 32px 28px;">
                <table role="presentation" cellspacing="0" cellpadding="0" border="0">
                  <tr>
                    <td style="border-left: 3px solid #d71920; padding: 2px 0 2px 12px; font-size: 14px; line-height: 1.5; color: #171717;">
                      <strong>Oss!</strong><br />
                      ${SHIHAN}<br />
                      <span style="color: #8a8790;">Kentouryukai Karate</span>
                    </td>
                  </tr>
                </table>
              </td>
            </tr>
            <tr>
              <td style="padding: 16px 32px 24px; border-top: 1px solid #ece9f0; font-size: 12px; line-height: 1.5; color: #9a97a0;">
                Kentouryukai Pass · carteirinha digital dos praticantes Kentouryukai<br />
                E-mail automático, não responda. <a href="${siteUrl()}" style="color: #d71920; text-decoration: none;">${siteUrl().replace(/^https?:\/\//, '')}</a>
              </td>
            </tr>
          </table>
        </td>
      </tr>
    </table>
  </body>
</html>`;

const verificationCodeText = (code: string) =>
  [
    'Kentouryukai Pass',
    '',
    'Olá!',
    '',
    `Seu código de acesso é: ${code}`,
    'O código vale por 10 minutos.',
    '',
    'Se você não pediu este código, ignore este e-mail.',
    '',
    'Oss!',
    SHIHAN,
    'Kentouryukai Karate',
    '',
    siteUrl()
  ].join('\n');

export const sendEmail = async (
  to: string,
  subject: string,
  htmlContent: string,
  textContent?: string
): Promise<string> => {
  const client = getResendClient();
  const fromEmail = process.env.RESEND_FROM_EMAIL ?? '';

  const { data, error } = await client.emails.send({
    from: fromEmail,
    to: [to],
    subject,
    html: htmlContent,
    ...(textContent ? { text: textContent } : {})
  });

  if (error) {
    throw new Error(`Send mail error: ${error.message}`);
  }

  return data?.id || '';
};

export const sendVerificationCode = async (
  to: string,
  code: string
): Promise<string> =>
  sendEmail(
    to,
    'Seu código de acesso - Kentouryukai Pass',
    verificationCodeHtml(code),
    verificationCodeText(code)
  );
