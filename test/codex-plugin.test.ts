import { readdir, readFile } from "node:fs/promises";
import { expect, it } from "vitest";
import { PACKAGE_NAME } from "../src/package-metadata.js";

const root = new URL("../", import.meta.url);
const marketplaceRoot = new URL("codex/", root);
const json = async (path: string, base: URL) => JSON.parse(await readFile(new URL(path, base), "utf8"));

it("offers the Codex plugin as an opt-in local marketplace entry", async () => {
  const marketplace = await json(".agents/plugins/marketplace.json", marketplaceRoot);
  expect(marketplace.name).toBe(PACKAGE_NAME);
  expect(marketplace.plugins).toEqual([{
    name: PACKAGE_NAME,
    source: { source: "local", path: "./pi-session-mcp" },
    policy: { installation: "AVAILABLE", authentication: "ON_USE" },
    category: "Developer Tools",
  }]);

  const entry = marketplace.plugins[0];
  const pluginRoot = new URL(`${entry.source.path}/`, marketplaceRoot);
  const manifest = await json(".codex-plugin/plugin.json", pluginRoot);
  expect(manifest.name).toBe(entry.name);
  expect(manifest.version).toMatch(/^\d+\.\d+\.\d+$/);
  expect(manifest.mcpServers).toBe("./.mcp.json");
  expect(manifest).not.toHaveProperty("hooks");
  expect(manifest).not.toHaveProperty("apps");
  expect((await readdir(pluginRoot)).sort()).toEqual([".codex-plugin", ".mcp.json"]);
});

it("runs the package executable and forwards the configuration variable by name", async () => {
  const marketplace = await json(".agents/plugins/marketplace.json", marketplaceRoot);
  const pluginRoot = new URL(`${marketplace.plugins[0].source.path}/`, marketplaceRoot);
  const manifest = await json(".codex-plugin/plugin.json", pluginRoot);
  const mcp = await json(manifest.mcpServers, pluginRoot);
  const pkg = await json("package.json", root);

  expect(pkg.bin[PACKAGE_NAME]).toBe("dist/main.js");
  expect(mcp).toEqual({
    mcpServers: {
      [PACKAGE_NAME]: {
        command: PACKAGE_NAME,
        env_vars: ["PI_SESSION_MCP_CONFIG"],
      },
    },
  });
});
