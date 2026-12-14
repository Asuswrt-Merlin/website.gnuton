/**
 * Canonical developer docs for the shared Asuswrt-Merlin.ng architecture.
 * Markdown lives in ./dev-docs/ and is rendered at build time with marked.
 */
import { marked, Renderer, type Tokens } from 'marked';
import bootAndServicesRaw from './dev-docs/boot-and-services.md?raw';
import networkAndSecurityRaw from './dev-docs/network-and-security.md?raw';
import overviewRaw from './dev-docs/overview.md?raw';
import usbStorageAndSystemRaw from './dev-docs/usb-storage-and-system.md?raw';
import webUiAndControlPlaneRaw from './dev-docs/web-ui-and-control-plane.md?raw';
import wirelessAndAimeshRaw from './dev-docs/wireless-and-aimesh.md?raw';
import { site } from './site';

export interface DevDocHeading {
  depth: number;
  text: string;
  id: string;
}

export interface DevDoc {
  slug: string;
  title: string;
  description: string;
  sourcePath: string;
  sourceUrl: string;
  html: string;
  headings: DevDocHeading[];
  diagramCount: number;
}

interface DevDocEntry {
  slug: string;
  title: string;
  description: string;
  sourcePath: string;
  body: string;
}

const entries: DevDocEntry[] = [
  {
    slug: 'overview',
    title: 'Architecture overview',
    description:
      'Repository layout, the NVRAM and rc runtime model, and where the main firmware pieces live.',
    sourcePath: 'release/src/router',
    body: overviewRaw,
  },
  {
    slug: 'boot-and-services',
    title: 'Boot and services',
    description:
      'How init and rc bring up the router and how service start, stop and restart requests are dispatched.',
    sourcePath: 'release/src/router/rc/init.c',
    body: bootAndServicesRaw,
  },
  {
    slug: 'network-and-security',
    title: 'Network and security',
    description:
      'WAN protocols, DHCP and DNS, firewall and NAT, QoS, VPN and traffic inspection, with the main source paths.',
    sourcePath: 'release/src/router/rc/wan.c',
    body: networkAndSecurityRaw,
  },
  {
    slug: 'wireless-and-aimesh',
    title: 'Wireless and AiMesh',
    description:
      'Wireless interface setup, Broadcom daemons, WPS and 802.1X, AiMesh and roaming.',
    sourcePath: 'release/src/router/rc/lan.c',
    body: wirelessAndAimeshRaw,
  },
  {
    slug: 'usb-storage-and-system',
    title: 'USB, storage and system services',
    description:
      'USB detection, filesystems, NAS and media sharing, discovery and system daemons.',
    sourcePath: 'release/src/router/rc/usb.c',
    body: usbStorageAndSystemRaw,
  },
  {
    slug: 'web-ui-and-control-plane',
    title: 'Web UI and control plane',
    description:
      'How the ASP web UI reaches httpd, NVRAM and rc, and where to change a page or handler.',
    sourcePath: 'release/src/router/httpd',
    body: webUiAndControlPlaneRaw,
  },
];

function escapeHtml(value: string): string {
  return value
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;');
}

function decodeEntities(value: string): string {
  return value
    .replaceAll('&amp;', '&')
    .replaceAll('&lt;', '<')
    .replaceAll('&gt;', '>')
    .replaceAll('&quot;', '"')
    .replaceAll('&#39;', "'");
}

function slugify(value: string): string {
  return (
    value
      .toLowerCase()
      .trim()
      .replace(/[^\w\s-]/g, '')
      .replace(/\s+/g, '-')
      .replace(/-+/g, '-') || 'section'
  );
}

class DevDocRenderer extends Renderer {
  readonly headings: DevDocHeading[] = [];
  private readonly slugCounts = new Map<string, number>();

  override heading({ tokens, depth }: Tokens.Heading): string {
    const html = this.parser.parseInline(tokens);
    const text = decodeEntities(html.replace(/<[^>]+>/g, '')).trim();
    const base = slugify(text);
    const count = this.slugCounts.get(base) ?? 0;
    this.slugCounts.set(base, count + 1);
    const id = count === 0 ? base : `${base}-${count}`;
    this.headings.push({ depth, text, id });
    return `<h${depth} id="${escapeHtml(id)}">${html}</h${depth}>\n`;
  }

  override code({ text, lang }: Tokens.Code): string {
    if ((lang ?? '').trim().toLowerCase() === 'mermaid') {
      return (
        '<figure class="gm-diagram" role="group" aria-label="Architecture diagram" tabindex="0">' +
        `<pre class="mermaid">${escapeHtml(text)}</pre></figure>\n`
      );
    }

    const className = lang ? ` class="language-${escapeHtml(lang.trim())}"` : '';
    return `<pre><code${className}>${escapeHtml(text)}</code></pre>\n`;
  }

  override link(token: Tokens.Link): string {
    const html = super.link(token);
    if (/^https?:\/\//i.test(token.href)) {
      return html.replace('<a ', '<a target="_blank" rel="noopener" ');
    }
    return html;
  }

  override table(token: Tokens.Table): string {
    return (
      '<div class="gm-table-scroll" role="region" aria-label="Table" tabindex="0">' +
      `${super.table(token)}</div>\n`
    );
  }
}

function renderBody(body: string): { html: string; headings: DevDocHeading[]; diagramCount: number } {
  const renderer = new DevDocRenderer();
  const html = marked.parse(body, { renderer, gfm: true, async: false });
  if (typeof html !== 'string') {
    throw new Error('Expected synchronous Markdown rendering for dev docs.');
  }

  return {
    html,
    headings: renderer.headings,
    diagramCount: (body.match(/^```mermaid\s*$/gm) ?? []).length,
  };
}

function sourceUrlFor(sourcePath: string): string {
  const kind = /\.[a-z0-9]+$/i.test(sourcePath) ? 'blob' : 'tree';
  return `${site.repo3006}/${kind}/master/${sourcePath}`;
}

export const devDocs: DevDoc[] = entries.map((entry) => {
  const rendered = renderBody(entry.body);
  return {
    slug: entry.slug,
    title: entry.title,
    description: entry.description,
    sourcePath: entry.sourcePath,
    sourceUrl: sourceUrlFor(entry.sourcePath),
    ...rendered,
  };
});
