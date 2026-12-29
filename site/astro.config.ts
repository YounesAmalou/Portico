import { readFileSync } from 'node:fs';
import { satteri, satteriHeadingIdsPlugin } from '@astrojs/markdown-satteri';
import sitemap from '@astrojs/sitemap';
import { defineConfig } from 'astro/config';
import { defineHastPlugin } from 'satteri';

/** Where the site is served when the host does not say; see `address`. */
const SITE_URL = 'https://younesamalou.github.io/Portico/';

/** Coolify's domains for the site, `a.example,b.example`, on some versions with a scheme or a port. */
const domain = process.env.COOLIFY_FQDN?.split(',')[0]!.replace(/^https?:\/\//, '');
const address = domain ? `https://${new URL(`https://${domain}`).hostname}/` : SITE_URL;

const { origin, pathname } = new URL(address);
const base = pathname.replace(/\/$/, '');
const version = /^version = "(.+)"/m.exec(readFileSync('../Cargo.toml', 'utf8'))![1]!;

/** Pages link each other as `/docs/hosts/`; this adds the path the site is served under. */
const links = defineHastPlugin({
  name: 'links',
  element: {
    filter: ['a'],
    visit(node, ctx) {
      const href = String(node.properties.href ?? '');
      if (href.startsWith('/')) ctx.setProperty(node, 'href', base + href);
    },
  },
});

/** `X.Y.Z` in a page is the current version. */
const versions = defineHastPlugin({
  name: 'versions',
  text(node, ctx) {
    if (node.value.includes('X.Y.Z')) {
      ctx.setField(node, 'value', node.value.replaceAll('X.Y.Z', version));
    }
  },
});

/** Titles come from the layout; the other headings get a link to themselves. */
const headings = defineHastPlugin({
  name: 'headings',
  element: {
    filter: ['h1', 'h2', 'h3'],
    visit(node, ctx) {
      if (node.tagName === 'h1') {
        ctx.removeNode(node);
        return;
      }
      ctx.appendChild(node, {
        type: 'element',
        tagName: 'a',
        properties: {
          className: ['anchor'],
          href: `#${node.properties.id}`,
          ariaLabel: 'Link to this section',
          dataPagefindIgnore: '',
        },
        children: [{ type: 'text', value: '#' }],
      });
    },
  },
});

const blocks = defineHastPlugin({
  name: 'blocks',
  element: {
    filter: ['pre', 'table'],
    visit(node, ctx) {
      if (node.tagName === 'table') {
        ctx.wrapNode(node, { raw: '<div class="table"></div>' });
        return;
      }
      ctx.setProperty(node, 'role', 'group');
      ctx.setProperty(node, 'ariaLabel', 'Code');
      // `text` and `diff` blocks show what Portico prints: nothing to paste anywhere.
      const output = /^(text|plaintext|diff)$/.test(String(node.properties.dataLanguage));
      const copy =
        '<button class="copy js" type="button" aria-label="Copy the code">Copy</button>';
      ctx.wrapNode(node, { raw: `<div class="command">${output ? '' : copy}</div>` });
    },
  },
});

export default defineConfig({
  site: origin,
  base,
  integrations: [sitemap()],
  // The default, 'jsx', drops the space between a word and a tag on the next line.
  compressHTML: true,
  markdown: {
    shikiConfig: { theme: 'css-variables' },
    processor: satteri({
      hastPlugins: [satteriHeadingIdsPlugin(), links, versions, headings, blocks],
    }),
  },
  devToolbar: { enabled: false },
});
