export interface PasswordResetCredentials {
  tokenId: string;
  token: string;
}

export function passwordResetCredentialsFromLocation(
  search: string,
  hash: string
): PasswordResetCredentials | null {
  return credentialsFromParams(hash.replace(/^#/, "")) ?? credentialsFromParams(search);
}

export function pathWithoutPasswordResetCredentials(pathname: string, search: string): string {
  const params = new URLSearchParams(search);
  params.delete("tokenId");
  params.delete("token");
  const query = params.toString();
  return `${pathname}${query ? `?${query}` : ""}`;
}

function credentialsFromParams(value: string): PasswordResetCredentials | null {
  const params = new URLSearchParams(value);
  const tokenId = params.get("tokenId");
  const token = params.get("token");
  return tokenId && token ? { tokenId, token } : null;
}
