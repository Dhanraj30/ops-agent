import { describe, expect, it } from "vitest";
import { loadConfig } from "../src/config.js";

describe("loadConfig", () => {
  const base = { DATABASE_URL: "postgres://u:p@localhost:5433/x", REDIS_URL: "redis://localhost:6380" };

  it("applies defaults", () => {
    const c = loadConfig(base);
    expect(c.PORT).toBe(3000);
    expect(c.NODE_ENV).toBe("development");
    expect(c.LOG_LEVEL).toBe("info");
  });

  it("coerces PORT from a string", () => {
    expect(loadConfig({ ...base, PORT: "8080" }).PORT).toBe(8080);
  });

  it("fails fast with every missing variable named", () => {
    expect(() => loadConfig({})).toThrow(/DATABASE_URL[\s\S]*REDIS_URL/);
  });

  it("rejects an invalid log level", () => {
    expect(() => loadConfig({ ...base, LOG_LEVEL: "loud" })).toThrow(/LOG_LEVEL/);
  });
});
