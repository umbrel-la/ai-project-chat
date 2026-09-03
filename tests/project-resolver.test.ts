import { describe, expect, it } from "vitest";
import { resolveProject } from "../src/lib/project-resolver";

describe("project resolver", () => {
  it("resolves a full name and aliases", () => {
    expect(resolveProject("квартира на Петровском острове").status).toBe("resolved");
    expect(resolveProject("Петровский 86").status).toBe("resolved");
  });
  it("distinguishes flat and office", () => {
    expect(resolveProject("сроки по квартире на Петровском")).toMatchObject({ status: "resolved", project: { id: "petrovskiy-flat" } });
    expect(resolveProject("бюджет офиса на Невском")).toMatchObject({ status: "resolved", project: { id: "nevskiy-office" } });
  });
  it("handles district names, unknown and remembered projects", () => {
    expect(resolveProject("что с бюджетом по Петровскому")).toMatchObject({ status: "resolved", project: { id: "petrovskiy-flat" } });
    expect(resolveProject("объект на Васильевском").status).toBe("not_found");
    expect(resolveProject("а что с бюджетом", "petrovskiy-flat")).toMatchObject({ status: "resolved", project: { id: "petrovskiy-flat" } });
    expect(resolveProject("что с офисом на Невском", "petrovskiy-flat")).toMatchObject({ status: "resolved", project: { id: "nevskiy-office" } });
  });
});
