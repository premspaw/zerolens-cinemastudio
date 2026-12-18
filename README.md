# CINEMAAI-STUDIO

## Deploy to Google Cloud Run

Follow the [Cloud Run deployment runbook](docs/CLOUD_RUN_DEPLOYMENT.md) for the local deploy command, IAM setup, and recovery steps.

## Real Estate Studio video

Real Estate Studio uses standard Vivix W1.2 (`vivix-w1.2`) by default. Set `VIVIX_API_KEY` in the backend environment and restart the API server. The Vivix workspace needs a W credit balance and access to the selected model. W1.2 Auto requires access to `vivix-w1.2-auto`. Keep the key out of the browser and `VITE_*` variables.

## Cinema Studio video generation

Set `VIVIX_API_KEY` with Vivix W1.2 Auto access for Film, and `TEIN_API_KEY` or `TOPVIEW_API_PLATFORM_KEY` for Magic 2. Set these server-side and keep them out of `VITE_*` variables. Deploy frontend and API together so the Film client can reach `/api/cinema/vivix/jobs`. The Cinema Jobs view saves accepted job IDs in the signed-in user's browser and resumes polling after a refresh. Configure Redis in production so the API can look up accepted jobs across server restarts.

# React + Vite

This template provides a minimal setup to get React working in Vite with HMR and some ESLint rules.

Currently, two official plugins are available:

- [@vitejs/plugin-react](https://github.com/vitejs/vite-plugin-react/blob/main/packages/plugin-react) uses [Babel](https://babeljs.io/) (or [oxc](https://oxc.rs) when used in [rolldown-vite](https://vite.dev/guide/rolldown)) for Fast Refresh
- [@vitejs/plugin-react-swc](https://github.com/vitejs/vite-plugin-react/blob/main/packages/plugin-react-swc) uses [SWC](https://swc.rs/) for Fast Refresh

## React Compiler

The React Compiler is not enabled on this template because of its impact on dev & build performances. To add it, see [this documentation](https://react.dev/learn/react-compiler/installation).

## Expanding the ESLint configuration

If you are developing a production application, we recommend using TypeScript with type-aware lint rules enabled. Check out the [TS template](https://github.com/vitejs/vite/tree/main/packages/create-vite/template-react-ts) for information on how to integrate TypeScript and [`typescript-eslint`](https://typescript-eslint.io) in your project.
