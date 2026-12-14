// Permite importar desde node los servicios de la app: resuelve "@/x" y los imports sin extensión.
import { existsSync } from "node:fs";
import { registerHooks } from "node:module";
import { fileURLToPath } from "node:url";

const SRC = new URL("../../src/", import.meta.url);

const asFile = (url) =>
  [".ts", "/index.ts"].map((end) => new URL(url.href + end)).find((c) => existsSync(fileURLToPath(c)));

registerHooks({
  resolve(specifier, context, nextResolve) {
    let target;
    if (specifier.startsWith("@/")) target = new URL(specifier.slice(2), SRC);
    else if (specifier.startsWith(".") && context.parentURL?.startsWith(SRC.href))
      target = new URL(specifier, context.parentURL);
    const found = target && asFile(target);
    return found ? { url: found.href, shortCircuit: true } : nextResolve(specifier, context);
  },
});
