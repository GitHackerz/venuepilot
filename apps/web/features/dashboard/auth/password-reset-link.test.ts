import { describe, expect, it } from "vitest";
import {
  passwordResetCredentialsFromLocation,
  pathWithoutPasswordResetCredentials,
} from "./password-reset-link";

describe("password reset links", () => {
  it("prefers credentials in the URL fragment so they are not sent to the server", () => {
    expect(
      passwordResetCredentialsFromLocation(
        "?tokenId=legacy-id&token=legacy-token",
        "#tokenId=reset-id&token=secret-token"
      )
    ).toEqual({ tokenId: "reset-id", token: "secret-token" });
  });

  it("keeps legacy query links usable but rejects incomplete credentials", () => {
    expect(
      passwordResetCredentialsFromLocation("?tokenId=legacy-id&token=legacy-token", "")
    ).toEqual({ tokenId: "legacy-id", token: "legacy-token" });
    expect(passwordResetCredentialsFromLocation("", "#tokenId=reset-id")).toBeNull();
  });

  it("removes credential parameters while preserving unrelated query state", () => {
    expect(
      pathWithoutPasswordResetCredentials(
        "/dashboard/reinitialiser",
        "?locale=fr&tokenId=reset-id&token=secret-token"
      )
    ).toBe("/dashboard/reinitialiser?locale=fr");
  });
});
