import "server-only";

const need = (name: string, value: string | undefined) => {
  if (!value) throw new Error(`Missing environment variable ${name}. See .env.example.`);
  return value;
};
export const env = {
  get supabaseUrl() {
    return need("NEXT_PUBLIC_SUPABASE_URL", process.env.NEXT_PUBLIC_SUPABASE_URL);
  },
  get supabaseKey() {
    return need(
      "NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY",
      process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY,
    );
  },
  get supabaseSecret() {
    return need("SUPABASE_SECRET_KEY", process.env.SUPABASE_SECRET_KEY);
  },
  get siteUrl() {
    const vercel = process.env.VERCEL_PROJECT_PRODUCTION_URL;
    return (
      process.env.NEXT_PUBLIC_SITE_URL || (vercel ? `https://${vercel}` : "http://localhost:3000")
    ).replace(/\/$/, "");
  },
  stripeKey: process.env.STRIPE_SECRET_KEY || null,
  stripeWebhookSecret: process.env.STRIPE_WEBHOOK_SECRET || null,
  demoPayments: process.env.PAYMENTS_DEMO === "true" && !process.env.STRIPE_SECRET_KEY,
  smtpUrl: process.env.SMTP_URL || null,
  emailFrom: process.env.EMAIL_FROM || "Pressworks <orders@example.com>",
  autoConfirm: process.env.AUTH_AUTOCONFIRM === "true",
};
