import nodemailer from "nodemailer";

export async function sendPasswordResetEmail(to: string, token: string) {
  const host = process.env.SMTP_HOST || "";
  const port = Number(process.env.SMTP_PORT || 465);
  const user = process.env.SMTP_USER;
  const pass = process.env.SMTP_PASS;
  const from = process.env.SMTP_FROM || user;
  const appUrl = (process.env.APP_URL || "https://esimmobile.ru").replace(/\/+$/, "");

  if (!host || !user || !pass || !from) {
    throw new Error("SMTP configuration is incomplete");
  }

  const resetUrl = `${appUrl}/reset?token=${encodeURIComponent(token)}`;
  const transporter = nodemailer.createTransport({
    host,
    port,
    secure: port === 465,
    auth: { user, pass },
    connectionTimeout: 10000,
    greetingTimeout: 10000,
    socketTimeout: 15000,
  });

  try {
    await transporter.sendMail({
    from,
    to,
    subject: "Восстановление пароля eSIM Mobile",
    text: [
      "Вы запросили восстановление пароля для eSIM Mobile.",
      "",
      `Чтобы установить новый пароль, откройте ссылку: ${resetUrl}`,
      "",
      "Ссылка действует 1 час и может быть использована только один раз.",
      "Если вы не запрашивали восстановление, просто проигнорируйте это письмо.",
    ].join("\n"),
    html: `
      <div style="font-family:Arial,sans-serif;max-width:560px;margin:0 auto;color:#25243a;line-height:1.6">
        <h2>Восстановление пароля</h2>
        <p>Вы запросили восстановление пароля для eSIM Mobile.</p>
        <p style="margin:28px 0">
          <a href="${resetUrl}" style="display:inline-block;padding:14px 22px;background:#6048dc;color:#fff;text-decoration:none;border-radius:10px;font-weight:bold">
            Установить новый пароль
          </a>
        </p>
        <p>Ссылка действует <b>1 час</b> и может быть использована только один раз.</p>
        <p>Если вы не запрашивали восстановление, просто проигнорируйте это письмо.</p>
        <p style="color:#777;font-size:12px">eSIM Mobile</p>
      </div>
    `,
    });
  } finally {
    transporter.close();
  }
}


export async function sendEmailVerificationEmail(to: string, token: string) {
  const host = process.env.SMTP_HOST || "";
  const port = Number(process.env.SMTP_PORT || 465);
  const user = process.env.SMTP_USER;
  const pass = process.env.SMTP_PASS;
  const from = process.env.SMTP_FROM || user;
  const appUrl = (process.env.APP_URL || "https://esimmobile.ru").replace(/\\/+$/, "");

  if (!host || !user || !pass || !from) {
    throw new Error("SMTP configuration is incomplete");
  }

  const verificationUrl = `${appUrl}/verify-email?token=${encodeURIComponent(token)}`;
  const transporter = nodemailer.createTransport({
    host,
    port,
    secure: port === 465,
    auth: { user, pass },
    connectionTimeout: 10000,
    greetingTimeout: 10000,
    socketTimeout: 15000,
  });

  try {
    await transporter.sendMail({
      from,
      to,
      subject: "Подтверждение электронной почты eSIM Mobile",
      text: [
        "Для завершения регистрации eSIM Mobile подтвердите адрес электронной почты.",
        "",
        `Откройте ссылку: ${verificationUrl}`,
        "",
        "Ссылка действует 24 часа и может быть использована только один раз.",
        "Если вы не регистрировались, просто проигнорируйте это письмо.",
      ].join("\\n"),
      html: `
        <div style="font-family:Arial,sans-serif;max-width:560px;margin:0 auto;color:#25243a;line-height:1.6">
          <h2>Подтверждение электронной почты</h2>
          <p>Для завершения регистрации eSIM Mobile подтвердите адрес электронной почты.</p>
          <p style="margin:28px 0">
            <a href="${verificationUrl}" style="display:inline-block;padding:14px 22px;background:#6048dc;color:#fff;text-decoration:none;border-radius:10px;font-weight:bold">
              Подтвердить email
            </a>
          </p>
          <p>Ссылка действует <b>24 часа</b> и может быть использована только один раз.</p>
          <p>Если вы не регистрировались, просто проигнорируйте это письмо.</p>
          <p style="color:#777;font-size:12px">eSIM Mobile</p>
        </div>
      `,
    });
  } finally {
    transporter.close();
  }
}
