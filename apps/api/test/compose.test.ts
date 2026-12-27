import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

describe("compose setup", () => {
  it("checks PostgreSQL over TCP so migrations wait for the real server", () => {
    const compose = readFileSync(new URL("../../../compose.yaml", import.meta.url), "utf8");
    const test = compose.match(/healthcheck:\s*\n\s*test:\s*(\[[^\n]+\])/)?.[1];
    if (!test) throw new Error("compose.yaml has no database healthcheck");

    expect(JSON.parse(test)).toEqual(["CMD-SHELL", "pg_isready -h 127.0.0.1 -U kontor -d kontor"]);
  });
});
