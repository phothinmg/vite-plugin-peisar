import assert from "node:assert/strict";
import { mkdirSync, mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { after, test } from "node:test";
import { peisarPlugin } from "../dist/index.mjs";

const originalCwd = process.cwd();
const temporaryDirectory = mkdtempSync(
	path.join(tmpdir(), "vite-plugin-peisar-"),
);
mkdirSync(path.join(temporaryDirectory, "src"));
process.chdir(temporaryDirectory);
const plugin = peisarPlugin({ wrapperClass: "markdown-content" });
process.chdir(originalCwd);

after(() => {
	rmSync(temporaryDirectory, { recursive: true, force: true });
});

function transform(code, id) {
	return plugin.transform.call({}, code, id);
}

test("transforms Markdown into a React component with frontmatter exports", () => {
	const source = "---\ntitle: Example\n---\n# Hello";
	const result = transform(source, "/content/example.md");

	assert.ok(result);
	assert.match(result.code, /"className":"markdown-content"/);
	assert.match(result.code, /export const frontmatter = \{"title":"Example"\}/);
	assert.match(result.code, /export const raw = /);
	assert.ok(result.code.includes("Hello</h1>"));
});

test("the html query returns an HTML string as the default export", () => {
	const result = transform("# Hello", "/content/example.md?html");

	assert.ok(result);
	assert.match(result.code, /export default/);
	assert.ok(result.code.includes("Hello</h1>"));
	assert.doesNotMatch(result.code, /import React/);
});

test("asset queries bypass Markdown transformation", () => {
	assert.equal(transform("# Hello", "/content/example.md?raw"), undefined);
	assert.equal(transform("# Hello", "/content/example.md?url"), undefined);
});

test("supported Markdown extensions are transformed", () => {
	assert.ok(transform("# Hello", "/content/example.markdown"));
	assert.ok(transform("# Hello", "/content/example.ron"));
});
