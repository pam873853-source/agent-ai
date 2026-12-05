import "server-only";

/** Kirim email reset via Resend jika RESEND_API_KEY ada; jika tidak, tautan dicetak ke log server. */
export async function sendPasswordResetEmail(to: string, link: string): Promise<"email" | "log"> {
  const key = process.env.RESEND_API_KEY;
  if (!key) {
    console.info(`[password-reset] RESEND_API_KEY tidak diatur. Tautan reset untuk ${to}: ${link}`);
    return "log";
  }
  const res = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: { authorization: `Bearer ${key}`, "content-type": "application/json" },
    body: JSON.stringify({
      from: process.env.EMAIL_FROM || "AGENT AI <onboarding@resend.dev>",
      to,
      subject: "Reset password AGENT AI",
      html: `<p>Kami menerima permintaan reset password akun AGENT AI Anda.</p><p><a href="${link}">Klik di sini untuk membuat password baru</a> (berlaku 30 menit).</p><p>Abaikan email ini jika Anda tidak memintanya.</p>`,
    }),
  });
  if (!res.ok) console.error("[password-reset] gagal kirim email", res.status, await res.text());
  return "email";
}
