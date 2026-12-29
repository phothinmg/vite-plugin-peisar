import fs from "node:fs";
import path from "node:path";
import { Mark, type MarkOptions, type MarkPlugin } from "peisar";
import { metadata, toml, yaml } from "peisar-utils";
import type { Plugin } from "vite";

/// File extensions recognized as Markdown, mirroring the
/// [`markdown-extensions`](https://github.com/sindresorhus/markdown-extensions)
const DEFAULT_EXTENSIONS = [
	".md",
	".markdown",
	".mdown",
	// cspell:disable-next-line
	".mkdn",
	".mkd",
	// cspell:disable-next-line
	".mdwn",
	// cspell:disable-next-line
	".mkdown",
	".ron",
];
const VITE_ASSET_QUERY_RE = /[?&](raw|url|inline|worker|sharedworker)(?:&|$)/;
const HTML_QUERY_RE = /[?&]html(?:&|$)/;

export interface PeisarPluginOptions {
	peisarOptions?: MarkOptions;
	peisarPlugins?: MarkPlugin[];
	/** Set a CSS class on the generated React wrapper. */
	wrapperClass?: string;
}

function writeDts() {
	const filePath = path.resolve(process.cwd(), "src/vite-peisar-env.d.ts");
	if (!fs.existsSync(filePath)) {
		const txt = `/// <reference types="vite/client" />\n/// <reference types="vite-plugin-peisar/client" />`;
		if (!fs.existsSync(path.dirname(filePath))) {
			fs.mkdirSync(path.dirname(filePath));
		}
		fs.writeFileSync(filePath, txt);
	}
}

const isMarkdownFile = (filepath: string) =>
	DEFAULT_EXTENSIONS.some((ext) => filepath.endsWith(ext));

export function peisarPlugin<
	T extends Record<string, any> = Record<string, any>,
>(options?: PeisarPluginOptions): Plugin {
	writeDts();
	const isolationHeaders = {
		"Cross-Origin-Opener-Policy": "same-origin",
		"Cross-Origin-Embedder-Policy": "require-corp",
	};
	const class_name: Record<string, unknown> = options?.wrapperClass
		? { className: options?.wrapperClass }
		: {};
	return {
		name: "vite-plugin-peisar",
		enforce: "pre",
		config() {
			return {
				optimizeDeps: {
					exclude: ["peisar", "peisar-utils"],
				},
				ssr: {
					external: ["peisar", "peisar-utils"],
				},
				server: {
					headers: isolationHeaders,
				},
			};
		},
		configurePreviewServer(server) {
			server.middlewares.use((_req, res, next) => {
				res.setHeader("Cross-Origin-Opener-Policy", "same-origin");
				res.setHeader("Cross-Origin-Embedder-Policy", "require-corp");
				next();
			});
		},
		transform(code, id) {
			if (VITE_ASSET_QUERY_RE.test(id)) return;
			const [filepath, rawQuery = ""] = id.split("?");
			if (!isMarkdownFile(filepath as string)) return;

			const opts: MarkOptions = {
				fileName: options?.peisarOptions?.fileName ?? id,
				gfm: options?.peisarOptions?.gfm ?? true,
				kramdown: options?.peisarOptions?.kramdown ?? true,
				headingIds: options?.peisarOptions?.headingIds ?? true,
			};
			const plugins: MarkPlugin[] = options?.peisarPlugins ?? [];

			const parsedRaw = metadata.parseRaw(code);
			const raw_md = parsedRaw.body;
			const rawFrontmatter = parsedRaw.frontmatter;
			let frontmatter = {} as T;
			switch (rawFrontmatter.frontmatterType) {
				case "Yaml":
					frontmatter = yaml.yamlParser(rawFrontmatter.raw) as T;
					break;
				case "Toml":
					frontmatter = toml.parseToml(rawFrontmatter.raw) as T;
					break;
				case "Json":
					frontmatter = JSON.parse(rawFrontmatter.raw) as T;
					break;
				case "Empty":
					frontmatter = {} as T;
					break;
				default:
					frontmatter = {} as T;
					break;
			} //--
			const mark = new Mark(raw_md, opts);
			if (plugins.length > 0) {
				for (const plugin of plugins) {
					mark.use(plugin);
				}
			}
			const html = mark.html;

			const sharedExports = `
        export const raw = ${JSON.stringify(code)};
        export const frontmatter = ${JSON.stringify(frontmatter)};
      `;
			if (HTML_QUERY_RE.test(`?${rawQuery}`)) {
				return {
					code: `${sharedExports}
            export default ${JSON.stringify(html)};`,
					map: null,
				};
			}
			return {
				code: ` import React from "react";

          export const html = ${JSON.stringify(html)};
          ${sharedExports}

           export default function MarkdownContent(props) {
            return React.createElement("div", {
              ...props,
              ...${JSON.stringify(class_name)},
              dangerouslySetInnerHTML: { __html: html },
            });
          }`,
				map: null,
			};
		},
	};
}
