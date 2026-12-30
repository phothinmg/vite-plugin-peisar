# vite-plugin-peisar

A Vite plugin that transforms Markdown files with [Peisar](https://www.npmjs.com/package/peisar) and exposes them as React components, HTML strings, and frontmatter.

## Installation

```sh
npm install vite-plugin-peisar
```

Install `@types/react` as a development dependency when using TypeScript.

## Setup

Add the plugin to your Vite configuration:

```ts
import { defineConfig } from "vite";
import { peisarPlugin } from "vite-plugin-peisar";

export default defineConfig({
  plugins: [peisarPlugin()],
});
```

The plugin creates `src/vite-peisar-env.d.ts` on startup if it does not exist. This file references Vite's client types and the Markdown module declarations included with the package.

## Importing Markdown

With no query, a Markdown import provides a React component as its default export and the source, rendered HTML, and parsed frontmatter as named exports:

```tsx
import Article, { frontmatter, html, raw } from "./article.md";

export function Page() {
  return (
    <article>
      <h1>{frontmatter.title}</h1>
      <Article />
    </article>
  );
}
```

The component renders Peisar's HTML inside a `div`. Pass `wrapperClass` to set its CSS class:

```ts
peisarPlugin({ wrapperClass: "markdown-content" });
```

Use the `?html` query to import rendered HTML as the default string export. `raw` and `frontmatter` remain available:

```ts
import articleHtml, { frontmatter, raw } from "./article.md?html";
```

Supported extensions are `.md`, `.markdown`, `.mdown`, `.mkdn`, `.mkd`, `.mdwn`, `.mkdown`, and `.ron`. Standard Vite asset queries such as `?raw`, `?url`, `?inline`, and worker queries bypass this plugin.

## Options

```ts
peisarPlugin({
  wrapperClass: "markdown-content",
  peisarOptions: {
    gfm: true,
    kramdown: true,
    headingIds: true,
  },
  peisarPlugins: [],
});
```

- `peisarOptions` configures Peisar. By default, GFM, Kramdown attributes, and heading IDs are enabled. The imported file path is used as the document's `fileName` unless `peisarOptions.fileName` is supplied.
- `peisarPlugins` accepts Peisar `MarkPlugin` extensions.
- `wrapperClass` sets the class on the generated React wrapper.

Markdown may include YAML (`---`), TOML (`+++`), or JSON frontmatter. Its parsed value is exported as `frontmatter`; the original Markdown including frontmatter is exported as `raw`.

The plugin also sets cross-origin isolation headers on Vite's development and preview servers.

## Development

```sh
npm install
npm test
npm run test:integration
npm run test:integration:matrix
npm run lint
```

`npm test` builds the package and runs the Node.js tests. `npm run test:integration` runs the Vite build smoke test using the installed Vite version. `npm run test:integration:matrix` installs Vite 7.0.0 and 8.0.0 in temporary directories and runs the smoke test against each; it requires network access and a Node.js version supported by both Vite releases. It does not change the project's installed dependencies or lockfile. The package build is also run automatically when creating a package for publishing.

## License

Apache-2.0
