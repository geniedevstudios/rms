import { HttpError } from "./content-store.mjs";
import { normalizeEmail, validEmail } from "./admins.mjs";

export function createNewsletter(client) {
  if (!client) return null;
  return {
    async join(emailValue) {
      const email = normalizeEmail(emailValue);
      if (!validEmail(email)) throw new HttpError(400, "Add a valid email address.");
      const { error } = await client.from("newsletter").insert({ email });
      if (error && error.code !== "23505") {
        console.error("RMS newsletter signup failed.", error.code || "", error.message || error);
        throw new HttpError(502, "The list could not be updated. Please try again shortly.");
      }
      return { ok: true };
    },
  };
}
