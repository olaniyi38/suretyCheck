# AGENTS.md

Guidance for Codex and other coding agents working in this repository.

## Repository Shape

- This is a Vite React app using React Router Data Mode.
- `index.html` is the static document shell and loads `/app/main.tsx`.
- `app/main.tsx` is the client entry point. It creates the `createBrowserRouter` route tree, renders `RouterProvider`, and defines the home route.
- `app/main.tsx` imports the global stylesheet and renders the Data Mode router.
- `app/routes/` contains shared routes and route modules. Each role has a kebab-case folder, such as `app/routes/unit-head-education/`, with a `routes.ts` module and PascalCase folders for its navigation views, such as `app/routes/unit-head-education/UnitRequests/index.tsx`.

- `app/components/`, `app/layouts/`, `app/context/`, `app/hooks/`, `app/lib/`, and `app/types/` contain reusable UI, app layout, context, hooks, utilities, and shared types respectively. Keep feature-specific code near its route when it is not genuinely shared.
- `app/app.css` is the global stylesheet and Tailwind CSS entry.
- `public/` contains static assets served from the site root.
- This app does not use React Router Framework Mode. Keep the current Data Mode setup; do not add `@react-router/dev`, `react-router.config.ts`, framework-generated route configuration or types, or Framework Mode route-module conventions unless the user explicitly asks to migrate modes.

## Code Style

- Prefer simple, explicit code over cleverness. A reader should be able to tell what data is being read, transformed, and returned without reverse-engineering hidden assumptions.
- Do not use implementation shortcuts that make only a demo, fixture, or narrow happy path work. Model real behavior, then let demos use the same path.
- Keep files and functions small enough to review. Split large components, hooks, builders, and utilities by responsibility instead of allowing one file to accumulate rendering, data loading, transformation, and event handling.
- Avoid large inline expressions in JSX and business logic. Move non-trivial conditionals, display strings, class composition, filtering, sorting, and callback logic into named variables, helpers, or `handle...` functions.
- Avoid magic strings and magic numbers in logic. Hoist repeated labels, action IDs, route segments, durations, and limits into named constants.
- Keep constants close to the feature when they are feature-specific. Promote constants or utilities only after there is real reuse.
- Always use enums instead of string literal unions for finite sets of named values, including statuses, modes, and discriminants. Use enum members in types, comparisons, fixtures, and lookup keys. Discriminated object unions may still model variant-specific fields, with enum members as their discriminants.
- Keep behavior explicit. Avoid hidden coupling through loosely named flags or implicit object shapes.
- Use specific names from the current feature. Avoid generic names like `data`, `item`, `thing`, `handler`, or `utils` when a clearer name exists.
- Add comments when they explain why a decision exists, clarify semantics, or prevent a future incorrect simplification. Avoid comments that merely restate the code.
- Add JSDOC comments to functions (not component functions) with @param and @return, they should be simple, helpful and descriptive
- prefe definig braces over one-liners
- Avoid unnecessary abstractions and indirections small logic should be inline rather than another function
- Avoid inline function calls always use variables to handle function calls, especially when the function is non-trivial or has side effects. This makes it easier to debug and understand the flow of data.
- Prefer promise chains over async/await for data loading and event handling. Async/await is more error-prone and harder to read when multiple sequential steps are needed.

## CSS & Theming

- Always use CSS custom properties (var(--foreground), var(--muted-foreground), var(--card), var(--border), etc.) for colors, never hardcoded hex values. The full set of variables is defined in app/app.css.

## Form Handling

- Always guard onSave / onSubmit calls with explicit validation in handleSubmit, even when inputs have HTML5 required attributes. Bypass protection is trivial.
- Do not hand-roll per-field closure factories (useCallback((field) => (e) => ..., [])). Use the shared useFormFields hook from app/hooks/useFormFields.ts instead, and set name attributes on inputs/textarea elements to drive a single handleChange.

## React And Components

- Components should live in their own folder once they have styles, tests, helpers, or meaningful internal structure. Use the local route convention of `RouteName/index.tsx` when applicable.
- Keep route components composed from smaller components when render blocks become hard to scan.
- Keep component props typed with local `interface` definitions when props are non-trivial. Name callbacks by intent, such as `onSave`, `onSelect`, `onDismiss`, or `onComplete`.
- Use `useCallback` for callbacks passed to child components, hooks, memoized values, or effects. Keep dependency arrays complete.
- Prefer named `handle...` callbacks for non-trivial event logic instead of embedding multi-step logic inline in JSX.
- Keep presentational components focused. A component should own one clear job and delegate unrelated UI or behavior to child components or hooks.
- Keep feature-specific components, hooks, utilities, and tests near the feature. Promote code to global folders only after there is real reuse.
- Keep global document metadata, fonts, and root script tags in `index.html`.
- Keep global CSS in `app/app.css`; colocate component-specific styles in CSS module files such as `styles.module.css`.
- Prefer CSS modules for component and route styling instead of long Tailwind `className` strings in JSX. Use Tailwind sparingly for small, obvious layout tweaks or when working with existing utility-based code.
- Keep class composition readable by moving non-trivial styling decisions into named CSS module classes rather than embedding large conditional class lists inline.

## Utilities & Logic Extraction

- Keep reusable business rules and data-shaping logic out of component files so components stay focused on rendering and event wiring.
- Prefer feature-local utility modules for logic, constants, and configuration that belong to one route or feature.
- Use shared app-level utilities only for behavior that is genuinely reusable across multiple routes or features.
- Keep UI-related types close to the components they describe, and import those types into nearby logic modules when needed.
- Promote feature-local utilities to shared utilities only after there is real reuse.

## Change Workflow

- Run `git status --short` before editing and do not revert unrelated user changes.
- Keep changes scoped to the requested repository shape or feature.
- Do not edit generated output such as `dist/`, `node_modules/`, or Vite cache files.
- After code changes, run `npm run typecheck` and `npm run build` when feasible.
- If a dev server is needed, start `npm run dev` and report the local URL.
