import type { ExecutionContext } from "@nestjs/common";
import { ForbiddenException } from "@nestjs/common";
import type { Reflector } from "@nestjs/core";
import { describe, expect, it, vi } from "vitest";
import { PermissionsGuard } from "./permissions.guard";

function context(permission: string): ExecutionContext {
  return {
    getHandler: vi.fn(),
    getClass: vi.fn(),
    switchToHttp: () => ({
      getRequest: () => ({
        staffUser: { roles: [{ role: { permissions: [{ permission: { key: permission } }] } }] },
      }),
    }),
  } as unknown as ExecutionContext;
}

describe("PermissionsGuard", () => {
  it("allows explicitly granted permissions", () => {
    const reflector = { getAllAndOverride: () => ["booking:write"] } as unknown as Reflector;
    expect(new PermissionsGuard(reflector).canActivate(context("booking:write"))).toBe(true);
  });

  it("denies missing permissions", () => {
    const reflector = { getAllAndOverride: () => ["staff:write"] } as unknown as Reflector;
    expect(() => new PermissionsGuard(reflector).canActivate(context("booking:read"))).toThrow(
      ForbiddenException
    );
  });
});
