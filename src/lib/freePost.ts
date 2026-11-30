import { CONTACT_EMAIL } from "./constants";

// The free hiring post (docs/CLAIMS.md, "Free hiring post"): the site's one
// way in. No signup path for it yet, so a request starts as an email with the
// three things we need already asked for.
export const FREE_POST_MAILTO = `mailto:${CONTACT_EMAIL}?subject=${encodeURIComponent("Free hiring post")}&body=${encodeURIComponent(
  "Restaurant:\nInstagram handle:\nRoles you're hiring for:\n",
)}`;
