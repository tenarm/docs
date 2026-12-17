import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { defineConfig, type DefaultTheme } from 'vitepress'
import { withMermaid } from 'vitepress-plugin-mermaid'
import rawSidebar from './sidebar.json'

const HERE = path.dirname(fileURLToPath(import.meta.url))
const title = process.env.DOCS_TITLE || 'TenArm BES'
const siteTitle = title === 'TenArm BES' ? 'TenArm BES Docs' : `${title} — Docs`

function resolveEnabledApps(): Set<string> | null {
  const envApps = process.env.DOCS_APPS
  if (envApps !== undefined) {
    return new Set(envApps.split(',').map((s) => s.trim()).filter(Boolean))
  }
  try {
    const manifestPath = path.resolve(HERE, '../../tenarm-instance.json')
    const raw = JSON.parse(fs.readFileSync(manifestPath, 'utf-8'))
    if (raw && typeof raw.installed_applications === 'object' && raw.installed_applications !== null) {
      return new Set(Object.keys(raw.installed_applications))
    }
  } catch {
    // Standalone docs checkout without parent workspace manifest
  }
  return null
}

function keepModuleLink(link: string | undefined, enabled: Set<string>): boolean {
  if (!link || !link.startsWith('/user-guides/modules/')) return true
  const slug = link.slice('/user-guides/modules/'.length).replace(/\/$/, '')
  if (!slug) return enabled.size > 0
  if (slug === 'gst-invoicing') return enabled.has('india') || enabled.has('gst-invoicing')
  return enabled.has(slug) || enabled.has(slug.replace(/-/g, '_'))
}

function filterSidebarGroups(groups: DefaultTheme.SidebarItem[], enabled: Set<string>): DefaultTheme.SidebarItem[] {
  return groups
    .map((group) => {
      if (!group.items) return keepModuleLink(group.link, enabled) ? group : null
      const items = filterSidebarGroups(group.items, enabled)
      if (items.length === 0 && !group.link) return null
      return { ...group, items }
    })
    .filter((item): item is DefaultTheme.SidebarItem => item !== null)
}

function buildSidebar(sidebar: DefaultTheme.Sidebar, enabled: Set<string> | null): DefaultTheme.Sidebar {
  if (enabled === null) return sidebar
  if (Array.isArray(sidebar)) return filterSidebarGroups(sidebar, enabled)
  const out: DefaultTheme.SidebarMulti = {}
  for (const [prefix, groups] of Object.entries(sidebar)) {
    const filtered = Array.isArray(groups) ? filterSidebarGroups(groups, enabled) : groups
    if (!Array.isArray(filtered) || filtered.length > 0) out[prefix] = filtered
  }
  return out
}

const sidebar = buildSidebar(rawSidebar as DefaultTheme.Sidebar, resolveEnabledApps())

export default withMermaid(
  defineConfig({
    title,
    description: 'Documentation for the TenArm Business Execution System',
    base: process.env.VITEPRESS_BASE || '/',
    ignoreDeadLinks: false,
    lastUpdated: true,
    head: [
      ['link', { rel: 'icon', type: 'image/svg+xml', href: '/favicon.svg' }],
      ['link', { rel: 'preconnect', href: 'https://fonts.googleapis.com' }],
      ['link', { rel: 'preconnect', href: 'https://fonts.gstatic.com', crossorigin: '' }],
      ['link', { href: 'https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700&family=JetBrains+Mono:wght@400;500&display=swap', rel: 'stylesheet' }],
    ],

    themeConfig: {
      logo: {
        light: '/tenarm-mark-light.svg',
        dark: '/tenarm-mark-dark.svg',
      },
      siteTitle,
      lastUpdated: {
        text: 'Last updated on',
        formatOptions: {
          dateStyle: 'medium',
          timeStyle: 'short',
        },
      },

      nav: [
        { text: 'Getting Started', link: '/getting-started/what-is-tenarm-bes' },
        { text: 'User Guides', link: '/user-guides/' },
        { text: 'Admin Guides', link: '/admin-guides/' },
      ],

      sidebar,

      socialLinks: [
        { icon: 'github', link: 'https://github.com/tenarm' },
      ],

      search: {
        provider: 'local',
      },

      footer: {
        message: 'TenArm Business Execution System',
        copyright: '© 2026 TenArm',
      },

      outline: {
        level: [2, 3],
        label: 'On this page',
      },
    },

    vite: {
      optimizeDeps: {
        include: ['mermaid'],
      },
      ssr: {
        noExternal: ['vitepress-plugin-mermaid'],
      },
    },

    mermaid: {},
  })
)
