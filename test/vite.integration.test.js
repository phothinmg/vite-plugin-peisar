import assert from "node:assert/strict";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { test } from "node:test";
import { peisarPlugin } from "../dist/index.mjs";

const { build, version } = await import(
	process.env.VITE_INTEGRATION_MODULE || "vite"
);

test(`builds a Markdown import with Vite ${version}`, async () => {
	const root = mkdtempSync(path.join(tmpdir(), "vite-plugin-peisar-"));
	const sourceDirectory = path.join(root, "src");
	mkdirSync(sourceDirectory);
	writeFileSync(
		path.join(sourceDirectory, "main.js"),
		'import html, { frontmatter, raw } from "./article.md?html";\n' +
			"console.log(html, frontmatter.title, raw);\n",
	);
	writeFileSync(
		path.join(sourceDirectory, "article.md"),
		"---\ntitle: Smoke test\n---\n# Vite integration\n",
	);

	const originalCwd = process.cwd();
	let plugin;
	try {
		process.chdir(root);
		plugin = peisarPlugin();
	} finally {
		process.chdir(originalCwd);
	}

	try {
		const result = await build({
			configFile: false,
			root,
			plugins: [plugin],
			logLevel: "silent",
			build: {
				write: false,
				minify: false,
				rollupOptions: {
					input: path.join(sourceDirectory, "main.js"),
				},
			},
		});
		const outputs = (Array.isArray(result) ? result : [result]).flatMap(
			(bundle) => bundle.output,
		);
		const chunks = outputs.filter((output) => output.type === "chunk");

		assert.ok(chunks.length > 0, "Vite should produce a JavaScript chunk");
		assert.ok(
			chunks.some(({ code }) => code.includes("Vite integration</h1>")),
		);
		assert.ok(chunks.some(({ code }) => code.includes("Smoke test")));
	} finally {
		rmSync(root, { recursive: true, force: true });
	}
});
