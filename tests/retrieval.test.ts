import { describe, expect, it } from "vitest";
import { getProject } from "../src/lib/data/projects";
import { retrieve } from "../src/lib/retrieval";

const flat = getProject("petrovskiy-flat")!;
describe("retrieval", () => {
  it("finds budget, timing and furniture documents", () => {
    expect(retrieve(flat, "что с бюджетом").some((source) => source.type === "estimate")).toBe(true);
    const timing = retrieve(flat, "когда готовы чертежи");
    expect(timing.map((source) => source.type)).toEqual(expect.arrayContaining(["schedule", "chat"]));
    expect(retrieve(flat, "какая модель дивана").some((source) => source.type === "approval")).toBe(true);
  });
  it("never returns another project sources", () => {
    expect(retrieve(flat, "бюджет").every((source) => source.projectId === flat.id)).toBe(true);
  });
});
