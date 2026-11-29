# ADR-0004: Visual Design Token Architecture & Three-Palette Evaluation Strategy

**Status:** Accepted (Palette Selection Pending Owner Approval)  
**Date:** 2026-11-29  
**Deciders:** UX Lead, Frontend Architect, Product Owner

---

## Context
The product specification requires a modern, trustworthy, high-end B2B trade desk impression. While the initial handoff tokens established the "Global Trade Desk" direction (warm ivory, navy, teal, amber), three contemporary alternative design directions were requested for formal evaluation:
1. **Royal Amethyst** (Imperial Violet, Deep Amethyst, Champagne Gold)
2. **Burgundy & Champagne** (Bordeaux Wine, Vintage Champagne, Warm Sandstone)
3. **Graphite & Electric Lime** (Carbon Slate, High-Voltage Lime, Cyan Tech)

In accordance with project governance rules (`AGENTS.md` and `MASTER_PLAN.md` §10), engineering must not arbitrarily select a visual palette on the owner's behalf.

## Decision
1. **Semantic CSS Variable Architecture:** We decouple all React components from hardcoded hex values by establishing an abstraction layer of semantic CSS tokens (`--canvas`, `--surface`, `--surface-muted`, `--text-primary`, `--primary`, `--accent`, `--border`, `--focus-ring`).
2. **Three-Palette Design Previews:** All three palettes are fully defined, evaluated for WCAG AA/AAA accessibility contrast, and documented in `docs/UI_SPECIFICATION.md`.
3. **Instant Swappability:** Switching between any of the candidate palettes requires changing only the CSS variable definition in `globals.css` without modifying any UI component markup.
4. **Pending Owner Status:** The final palette selection remains explicitly **PENDING** product owner determination.

## Consequences
* **Positive:** Complete architectural agility; zero rework when the product owner makes the final aesthetic decision; guaranteed WCAG accessibility.
* **Negative:** Requires strict review in Phase 1 to prevent developers from writing hardcoded Tailwind utility colors (e.g. `bg-purple-600` instead of `bg-primary`).
