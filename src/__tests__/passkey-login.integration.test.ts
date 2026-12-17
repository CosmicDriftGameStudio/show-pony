// Real HTTP round-trip of the sign-in side on the full show-pony feature set: a signed-in user with a
// tenant is told the app offers a passkey, the passkey route answers with a challenge for the configured
// relying party (the tenantless apex button and its challenge fetch are covered in e2e/login-page.spec.ts),
// and a password login still works for an account without a second factor.

import { afterAll, beforeAll, describe, expect, test } from "bun:test";
import {
  AuthHandlers,
  AuthQueries,
} from "@cosmicdrift/kumiko-bundled-features/auth-email-password";
import { seedAdmin } from "@cosmicdrift/kumiko-bundled-features/auth-email-password/seeding";
import { AuthPasskeyHandlers } from "@cosmicdrift/kumiko-bundled-features/auth-passkey";
import { createSoftAuthenticator } from "@cosmicdrift/kumiko-bundled-features/auth-passkey/testing";
import {
  createConfigAccessorFactory,
  createConfigResolver,
} from "@cosmicdrift/kumiko-bundled-features/config";
import { createDeliveryTestContext } from "@cosmicdrift/kumiko-bundled-features/delivery";
import {
  createSessionCallbacks,
  type SessionCallbacks,
} from "@cosmicdrift/kumiko-bundled-features/sessions";
import { sessionCallbacksFromLateBound } from "@cosmicdrift/kumiko-bundled-features/sessions/testing";
import { seedNotificationTemplates } from "@cosmicdrift/kumiko-bundled-features/template-resolver/seeding";
import { setupAppTestStack } from "@cosmicdrift/kumiko-dev-server/testing";
import type { TenantId } from "@cosmicdrift/kumiko-framework/engine";
import { createTestUser, testTenantId } from "@cosmicdrift/kumiko-framework/seeding";
import { createLateBoundHolder } from "@cosmicdrift/kumiko-testing/helpers";
import type { TestStack } from "@cosmicdrift/kumiko-testing/stack";
import { buildAppFeatures, passkeyRelyingParty } from "../run-config";
import { hostRoutingAnonymousAccess } from "./host-routing-stack";

const BASE_DOMAIN = "show-pony-passkey.test";
const configResolver = createConfigResolver();
const sessionCallbacks = createLateBoundHolder<SessionCallbacks>("session-callbacks");

let stack: TestStack;

beforeAll(async () => {
  stack = await setupAppTestStack(buildAppFeatures({ baseDomain: BASE_DOMAIN }), {
    ...hostRoutingAnonymousAccess,
    extraContext: (deps) => ({
      ...createDeliveryTestContext(deps),
      configResolver,
      configAccessorFactory: createConfigAccessorFactory(deps.registry, configResolver),
    }),
    authConfig: {
      ...sessionCallbacksFromLateBound(sessionCallbacks).asAuthConfig(),
      membershipQuery: "tenant:query:memberships",
      loginHandler: AuthHandlers.login,
      passkey: {
        optionsHandler: AuthPasskeyHandlers.loginOptions,
        verifyHandler: AuthPasskeyHandlers.loginVerify,
      },
    },
  });
  sessionCallbacks.set(createSessionCallbacks({ db: stack.db }));
  await seedNotificationTemplates(stack.db, stack.registry);
});

afterAll(async () => stack?.cleanup());

describe("passkey sign-in", () => {
  test("the login options offer the passkey", async () => {
    const user = createTestUser({ tenantId: testTenantId(901), roles: ["TenantAdmin"] });
    const sid = await sessionCallbacks
      .get()
      .sessionCreator(user, { ip: "127.0.0.1", userAgent: "test" });
    const options = await stack.http.queryOk<{ passkey: boolean }>(
      AuthQueries.loginOptions,
      {},
      { ...user, sid },
    );
    expect(options.passkey).toBe(true);
  });

  test("the passkey route answers with a challenge for the configured relying party", async () => {
    const response = await stack.http.raw("POST", "/api/auth/passkey/login-options", {});
    expect(response.status).toBe(200);
    const body = (await response.json()) as {
      challengeId: string;
      options: { challenge: string; rpId: string };
    };
    expect(body.challengeId).toBeTypeOf("string");
    expect(body.options.challenge.length).toBeGreaterThan(0);
    expect(body.options.rpId).toBe(BASE_DOMAIN);
  });

  test("an account without a second factor still signs in with its password", async () => {
    const email = "host-passkey@example.com";
    const password = "host-password-1234";
    await seedAdmin(stack.db, {
      email,
      password,
      displayName: "Host",
      emailVerified: true,
      memberships: [
        {
          tenantId: "00000000-0000-4000-8000-0000000000a1" as TenantId,
          tenantKey: "passkey-host",
          tenantName: "Passkey Host",
          roles: ["Admin", "TenantAdmin"],
        },
      ],
    });

    const login = await stack.http.raw("POST", "/api/auth/login", { email, password });
    expect(login.status).toBe(200);
    const body = (await login.json()) as { token?: string; mfaRequired?: boolean };
    expect(body.token).toBeTypeOf("string");
    expect(body.mfaRequired).toBeUndefined();
  });
});

describe("passkey registration and sign-in", () => {
  const password = "owner-password-1234";

  async function registerPasskeyFor(email: string) {
    const tenantId = "00000000-0000-4000-8000-0000000000a2" as TenantId;
    const { id } = await seedAdmin(stack.db, {
      email,
      password,
      displayName: "Owner",
      emailVerified: true,
      memberships: [
        {
          tenantId,
          tenantKey: "passkey-owner",
          tenantName: "Passkey Owner",
          roles: ["Admin", "TenantAdmin"],
        },
      ],
    });
    const user = createTestUser({ id, tenantId, roles: ["Admin", "TenantAdmin"] });
    const sid = await sessionCallbacks
      .get()
      .sessionCreator(user, { ip: "127.0.0.1", userAgent: "test" });
    const signedIn = { ...user, sid };

    const authenticator = createSoftAuthenticator(BASE_DOMAIN);
    const start = await stack.http.writeOk<{ options: { challenge: string } }>(
      AuthPasskeyHandlers.registerOptions,
      {},
      signedIn,
    );
    await stack.http.writeOk(
      AuthPasskeyHandlers.registerVerify,
      {
        response: authenticator.register(start.options, `https://${BASE_DOMAIN}`),
        name: "Laptop",
        currentPassword: password,
      },
      signedIn,
    );
    return { id, authenticator };
  }

  async function signInWith(
    authenticator: ReturnType<typeof createSoftAuthenticator>,
    origin: string,
  ): Promise<Response> {
    const optionsRes = await stack.http.raw("POST", "/api/auth/passkey/login-options", {});
    const { challengeId, options } = (await optionsRes.json()) as {
      challengeId: string;
      options: { challenge: string };
    };
    return stack.http.raw("POST", "/api/auth/passkey/login-verify", {
      challengeId,
      response: authenticator.assert(options, { origin }),
    });
  }

  test("a registered passkey signs in without a password or code", async () => {
    const { id, authenticator } = await registerPasskeyFor("passkey-owner@example.com");

    const verify = await signInWith(authenticator, `https://${BASE_DOMAIN}`);
    expect(verify.status).toBe(200);
    const session = (await verify.json()) as { token: string; user: { id: string } };
    expect(session.token).toBeTypeOf("string");
    expect(session.user.id).toBe(id);
  });

  test("an assertion from a foreign origin is rejected", async () => {
    const { authenticator } = await registerPasskeyFor("passkey-foreign@example.com");

    const verify = await signInWith(authenticator, "https://evil.example");
    expect(verify.status).toBeGreaterThanOrEqual(400);
    expect(verify.headers.get("set-cookie")).toBeNull();
  });
});

describe("passkeyRelyingParty", () => {
  test("a plain-http dev origin on *.localhost keeps the base domain as relying party", () => {
    expect(
      passkeyRelyingParty({
        baseDomain: "show-pony.localhost",
        appBaseUrl: "http://show-pony.localhost:4180",
      }),
    ).toEqual({ rpId: "show-pony.localhost", origins: ["http://show-pony.localhost:4180"] });
  });

  test("an https origin keeps the base domain as relying party", () => {
    expect(passkeyRelyingParty({ baseDomain: "demo.example" })).toEqual({
      rpId: "demo.example",
      origins: ["https://demo.example"],
    });
  });
});
