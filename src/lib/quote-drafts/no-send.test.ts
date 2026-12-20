import { describe, expect, it } from "vitest";
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";

const SOURCE_DIRS = [
  join(process.cwd(), "src", "lib", "quote-drafts"),
  join(process.cwd(), "src", "app", "api", "cron", "quote-drafts"),
];

function listSourceFiles(dir: string): string[] {
  return readdirSync(dir, { withFileTypes: true })
    .filter((entry) => entry.isFile())
    .map((entry) => entry.name)
    .filter((name) => name.endsWith(".ts") && !name.endsWith(".test.ts"))
    .map((name) => join(dir, name));
}

const files = SOURCE_DIRS.flatMap(listSourceFiles);

describe("quote-drafts has no send path", () => {
  it("found source files to scan", () => {
    expect(files.length).toBeGreaterThan(0);
  });

  it("never references discord, sendmail, smtp, or nodemailer", () => {
    for (const file of files) {
      const content = readFileSync(file, "utf8");
      expect(content, file).not.toMatch(/discord|sendmail|smtp|nodemailer/i);
    }
  });

  it("only ever calls fetch against /v1/chat/completions", () => {
    for (const file of files) {
      const content = readFileSync(file, "utf8");
      const calls = [...content.matchAll(/fetch\w*\(\s*`([^`]*)`/g)];

      for (const [, urlTemplate] of calls) {
        expect(urlTemplate, `${file}: ${urlTemplate}`).toContain(
          "/v1/chat/completions",
        );
      }
    }
  });

  it("exports nothing named submit or send", () => {
    const exportNamePattern =
      /export\s+(?:async\s+function|function|const|class|type|interface)\s+([A-Za-z0-9_]+)/g;

    for (const file of files) {
      const content = readFileSync(file, "utf8");

      for (const [, name] of content.matchAll(exportNamePattern)) {
        expect(name, `${file}: export "${name}"`).not.toMatch(/submit|send/i);
      }
    }
  });

  it("never imports @/lib/discord", () => {
    for (const file of files) {
      const content = readFileSync(file, "utf8");
      expect(content, file).not.toMatch(/@\/lib\/discord/);
    }
  });
});
