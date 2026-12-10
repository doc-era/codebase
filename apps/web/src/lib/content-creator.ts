/**
 * Who created a document, folder or version (or did a dashboard activity):
 * a member, or a client through the portal. Mirrors the API's
 * `ContentCreatorDto` (apps/api/src/shared/utils/content-creator.ts).
 */
export type ContentCreator =
  | {
      type: "user";
      id: string;
      firstName: string;
      lastName: string;
      email?: string;
    }
  | {
      type: "customer";
      /** Customer account (portal login) id. */
      id: string;
      customerId: string;
      /** "<cliente> (portal)" */
      name: string;
    };

/** "Maria Silva" / "Padaria Pão Quente (portal)"; "—" when unknown. */
export function contentCreatorName(creator: ContentCreator | null | undefined): string {
  if (!creator) return "—";
  if (creator.type === "customer") return creator.name;
  return `${creator.firstName} ${creator.lastName}`.trim() || "—";
}

/** Two-letter initials for an avatar. */
export function contentCreatorInitials(creator: ContentCreator | null | undefined): string {
  if (!creator) return "?";
  const parts =
    creator.type === "customer"
      ? creator.name.replace(/\s*\(portal\)$/, "").split(/\s+/)
      : [creator.firstName, creator.lastName];
  return parts
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0])
    .join("")
    .toUpperCase() || "?";
}
