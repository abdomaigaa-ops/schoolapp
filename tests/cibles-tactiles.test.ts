import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import path from "node:path";

const css = readFileSync(path.resolve(__dirname, "..", "src", "app", "globals.css"), "utf8");

describe("cibles tactiles ≥ 44 px sur pointeur grossier", () => {
  it("les boutons h-8 / h-9 / !h-9 et liens h-8 / h-9 passent à min-height 44 px", () => {
    const bloc = css.slice(css.indexOf("@media (pointer: coarse) {", css.lastIndexOf("CIBLES TACTILES")));
    expect(bloc).toMatch(/button\[class~="h-8"\][\s\S]*button\[class~="h-9"\][\s\S]*button\[class~="!h-9"\][\s\S]*a\[class~="h-8"\][\s\S]*a\[class~="h-9"\][\s\S]*min-height: var\(--tap-min\)/);
  });

  it("les boutons carrés w-8 / w-9 passent à min-width 44 px", () => {
    const bloc = css.slice(css.indexOf("@media (pointer: coarse) {", css.lastIndexOf("CIBLES TACTILES")));
    expect(bloc).toMatch(/button\[class~="w-8"\][\s\S]*button\[class~="w-9"\][\s\S]*a\[class~="w-8"\][\s\S]*a\[class~="w-9"\][\s\S]*min-width: var\(--tap-min\)/);
  });

  it("--tap-min vaut 44 px", () => {
    expect(css).toMatch(/--tap-min:\s*44px;/);
  });
});
