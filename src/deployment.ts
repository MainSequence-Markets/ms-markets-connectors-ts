/** These are public build inputs. The SDK still verifies the parent handshake. */
export function connectorEmbedSettings(input: {
  release?: string;
  hostOrigin?: string;
  hostOrigins?: string | readonly string[];
}): { release: string; hostOrigins: string[] } | null {
  const release = input.release?.trim();
  if (
    !release ||
    !/^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(release) ||
    !/[1-9a-f]/i.test(release)
  )
    return null;
  const listed =
    typeof input.hostOrigins === "string"
      ? input.hostOrigins.split(",")
      : (input.hostOrigins ?? []);
  const values = listed.map((origin) => origin.trim()).filter(Boolean);
  if (!values.length && input.hostOrigin) values.push(input.hostOrigin.trim());
  if (!values.length) return null;
  const origins = new Set<string>();
  for (const value of values) {
    // Refuse ambiguous settings instead of silently turning paths into wider grants.
    if (!/^https?:\/\/[^\s*/\\@?#]+\/?$/i.test(value)) return null;
    try {
      origins.add(new URL(value).origin);
    } catch {
      return null;
    }
  }
  return { release, hostOrigins: [...origins] };
}
