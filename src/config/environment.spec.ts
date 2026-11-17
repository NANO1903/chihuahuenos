import { validateEnvironment } from "./environment";

describe("environment configuration", () => {
  const valid = { DB_PASSWORD: "test-only", JWT_SECRET: "x".repeat(32) };

  it("defaults schema synchronization off and parses ports and origins", () => {
    expect(validateEnvironment({ ...valid, PORT: "4100" })).toMatchObject({
      PORT: 4100,
      DB_SYNCHRONIZE: false,
      CORS_ORIGINS: ["http://localhost:3000", "http://127.0.0.1:3000"],
    });
  });
  it.each(["DB_PASSWORD", "JWT_SECRET"])(
    "requires %s without disclosing its value",
    (name) => {
      expect(() => validateEnvironment({ ...valid, [name]: "" })).toThrow(name);
    },
  );
  it.each([
    { PORT: "not-a-port" },
    { DB_PORT: "65536" },
    { DB_SYNCHRONIZE: "yes" },
    { CORS_ORIGINS: "*" },
  ])("rejects invalid configuration %j", (override) => {
    expect(() => validateEnvironment({ ...valid, ...override })).toThrow();
  });
});
