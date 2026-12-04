# AGENTS.md

## 1. Project Overview

This project is a personal static website built with Astro
and TypeScript, deployed on GitHub Pages.

The website contains five primary sections:

- Home
- Blog
- Research
- Project
- About

The primary content language is Simplified Chinese.
English internationalization interfaces should be reserved,
but English content is not currently maintained.

The authoritative project specification is:

docs/website-spec.md

## 2. Development Principles

- Follow the project specification strictly.
- Prefer simple, maintainable implementations.
- Prefer Astro native components.
- Avoid unnecessary React/Vue dependencies.
- Avoid introducing backend services or databases.
- Keep content and presentation separate.
- Use TypeScript with strict type checking.
- Avoid duplicated components and business logic.
- Do not introduce dependencies without a clear reason.

## 3. Content Requirements

- Use Markdown / MDX for content.
- Use Astro Content Collections.
- Use KaTeX for mathematical formulas.
- Use Shiki and Expressive Code for code highlighting.
- Keep content schemas explicit and type-safe.

Never fabricate personal information, research results,
project achievements, or external links.

Use clearly identified placeholders when information is missing.

## 4. UI Requirements

- Modern minimalist visual design.
- Bento Grid homepage.
- Light and dark themes.
- Responsive desktop, tablet, and mobile layouts.
- Consistent spacing, typography, colors, and components.
- Avoid unnecessary animations and visual clutter.

For future pages, consult the `guizang-ppt-skill` as a visual design
reference. Start with its Swiss Style principles for this site,
including sans-serif typography, a single accent color, grid alignment,
and generous whitespace. Apply these principles within the existing
Astro layouts and responsive, light and dark theme requirements.
Use slide navigation, presenter tools, and other presentation features
only when the user requests a slide deck.

## 5. Development Workflow

Before implementing a new phase:

1. Read AGENTS.md.
2. Read docs/website-spec.md.
3. Inspect the existing project structure.
4. Identify relevant existing implementations.
5. Prepare an implementation plan.
6. Identify risks and dependencies.

After implementation:

1. Run relevant tests.
2. Run TypeScript checks.
3. Run the production build.
4. Fix errors introduced by the changes.
5. Review the final diff.
6. Report completed work and remaining issues.

Do not claim that a feature works without verifying it.

## 6. Change Management

- Do not rewrite unrelated files.
- Do not silently remove existing functionality.
- Do not replace major dependencies without approval.
- Do not deploy to production without explicit approval.
- Do not push changes to remote repositories without approval.
- Explain significant architectural changes before implementing them.

## 7. Reporting

At the end of each development phase, report:

- Completed tasks.
- Modified files.
- Dependencies added or removed.
- Tests executed.
- Build results.
- Known limitations.
- Recommended next steps.
