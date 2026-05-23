import { describe, expect, it } from "vitest";
import { createProgram } from "../src/index.js";

describe("skillx CLI", () => {
  it("registers expected commands", () => {
    const program = createProgram();
    expect(program.commands.map((command) => command.name()).sort()).toEqual(["inspect", "restore", "scan", "trash", "web"]);
  });
});
