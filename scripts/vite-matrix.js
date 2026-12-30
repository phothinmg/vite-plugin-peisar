import { spawnSync } from "node:child_process";
import { mkdtempSync, rmSync } from "node:fs";
import { createRequire } from "node:module";
import { tmpdir } from "node:os";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const root = fileURLToPath(new URL("..", import.meta.url));
const temporaryDirectory = mkdtempSync(
	path.join(tmpdir(), "peisar-vite-matrix-"),
);

function run(command, args, options = {}) {
	const result = spawnSync(command, args, { stdio: "inherit", ...options });
	if (result.error) throw result.error;
	if (result.status !== 0) {
		throw new Error(
			`${command} failed with ${result.signal ?? `exit code ${result.status}`}`,
		);
	}
}

try {
	if (!process.env.npm_execpath) {
		throw new Error("Run this script through npm run test:integration:matrix");
	}
	for (const version of ["7.0.0", "8.0.0"]) {
		const prefix = path.join(temporaryDirectory, version);
		console.log(`\nTesting Vite ${version}`);
		run(process.execPath, [
			process.env.npm_execpath,
			"install",
			"--prefix",
			prefix,
			"--no-save",
			"--no-package-lock",
			`vite@${version}`,
		]);

		const require = createRequire(path.join(prefix, "package.json"));
		const installedVersion = require("vite/package.json").version;
		if (installedVersion !== version) {
			throw new Error(`Expected Vite ${version}, got ${installedVersion}`);
		}
		run(process.execPath, ["--test", "test/vite.integration.test.js"], {
			cwd: root,
			env: {
				...process.env,
				VITE_INTEGRATION_MODULE: pathToFileURL(require.resolve("vite")).href,
			},
		});
	}
} finally {
	rmSync(temporaryDirectory, { recursive: true, force: true });
}
