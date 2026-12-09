export function getAdminEmails(value = process.env.ADMIN_EMAILS || ""): string[] {
  return value.split(",").map(email => email.trim().toLowerCase()).filter(Boolean);
}

export function isAdminEmail(email: string, configuredEmails = process.env.ADMIN_EMAILS || ""): boolean {
  const normalized = email.trim().toLowerCase();
  return normalized.length > 0 && getAdminEmails(configuredEmails).includes(normalized);
}
