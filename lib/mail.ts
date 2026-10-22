import nodemailer from 'nodemailer';
export async function sendMail(to: string, subject: string, text: string) {
  const host = process.env.SMTP_HOST, user = process.env.SMTP_USER, pass = process.env.SMTP_PASSWORD, from = process.env.SMTP_FROM;
  if (!host || !user || !pass || !from) throw new Error('SMTP não configurado');
  const port = Number(process.env.SMTP_PORT || 587);
  const transport = nodemailer.createTransport({ host, port, secure: port === 465, auth: { user, pass } });
  await transport.sendMail({ from, to, subject, text });
}
