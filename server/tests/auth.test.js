import test from "node:test";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";

const BASE_URL =
  process.env.TEST_BASE_URL ||
  "http://localhost:5000";

const request = async (
  path,
  method = "GET",
  body,
  token
) => {
  const headers = {
    "Content-Type": "application/json",
  };

  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }

  const response = await fetch(
    `${BASE_URL}${path}`,
    {
      method,
      headers,
      ...(body
        ? { body: JSON.stringify(body) }
        : {}),
    }
  );

  return {
    status: response.status,
    data: await response.json(),
  };
};

test("Authentication contract and role security", async () => {
  const email = `test-${randomUUID()}@example.com`;

  const password = "TestPassword123";

  // Signup must create a fan, even if role is supplied
  const signup = await request(
    "/api/auth/signup",
    "POST",
    {
      name: "Test Fan",
      email,
      password,
      role: "admin",
    }
  );

  assert.equal(signup.status, 201);
  assert.equal(signup.data.user.role, "fan");
  assert.ok(signup.data.token);

  assert.equal(
    "passwordHash" in signup.data.user,
    false
  );

  // Duplicate signup
  const duplicate = await request(
    "/api/auth/signup",
    "POST",
    {
      name: "Test Fan",
      email,
      password,
    }
  );

  assert.equal(duplicate.status, 409);

  // Successful login
  const login = await request(
    "/api/auth/login",
    "POST",
    {
      email,
      password,
    }
  );

  assert.equal(login.status, 200);
  assert.ok(login.data.token);

  const token = login.data.token;

  // Wrong password
  const wrongPassword = await request(
    "/api/auth/login",
    "POST",
    {
      email,
      password: "WrongPassword123",
    }
  );

  assert.equal(wrongPassword.status, 401);

  // Valid authenticated request
  const me = await request(
    "/api/auth/me",
    "GET",
    undefined,
    token
  );

  assert.equal(me.status, 200);
  assert.equal(me.data.user.email, email);

  // Missing token
  const missingToken = await request(
    "/api/auth/me"
  );

  assert.equal(missingToken.status, 401);

  // Invalid token
  const invalidToken = await request(
    "/api/auth/me",
    "GET",
    undefined,
    "invalid.jwt.token"
  );

  assert.equal(invalidToken.status, 401);

  // Fan must not access admin endpoint
  const forbidden = await request(
    "/api/matches/demo/simulate",
    "POST",
    {},
    token
  );

  assert.equal(forbidden.status, 403);
});
