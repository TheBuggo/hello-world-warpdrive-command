# WarpDrive Command Hello World

A small full-stack application for testing WarpDrive command preview flows.

It includes:

- a frontend preview page at `http://localhost:4200`
- a backend API at `http://localhost:3000`
- Swagger-compatible OpenAPI JSON at `http://localhost:3000/openapi.json`
- built-in API docs at `http://localhost:3000/docs` and `http://localhost:3000/swagger`

The project intentionally uses zero third-party packages. Node 20 or newer is enough.

## Run Everything

```sh
npm run dev
```

Then open:

- Frontend preview: `http://localhost:4200`
- Backend docs: `http://localhost:3000/docs`
- Health check: `http://localhost:3000/healthz`

## Run Separately

```sh
npm run dev:api
npm run dev:web
```

## Configuration

The servers read these optional environment variables:

| Variable | Default | Purpose |
| --- | --- | --- |
| `HOST` | `0.0.0.0` | Bind address for both servers |
| `API_PORT` | `3000` | Backend API port |
| `WEB_PORT` | `4200` | Frontend preview port |
| `API_BASE_URL` | `http://localhost:3000` | Frontend API target |

You can also point the frontend at a different backend with a query string:

```txt
http://localhost:4200?api=http://localhost:3000
```

## API Endpoints

| Method | Path | Purpose |
| --- | --- | --- |
| `GET` | `/healthz` | Health check for tooling |
| `GET` | `/api/hello?name=WarpDrive` | Hello world payload |
| `GET` | `/api/status` | Runtime status and preview metadata |
| `GET` | `/api/preview-cards` | Data shown by the frontend preview page |
| `POST` | `/api/echo` | Echo JSON payloads back with server metadata |
| `GET` | `/openapi.json` | Swagger-compatible OpenAPI document |
| `GET` | `/docs` | Interactive API docs page |

## Test

```sh
npm test
```

## Project Layout

```txt
apps/
  backend/
    openapi.json
    server.mjs
  frontend/
    assets/
    index.html
    server.mjs
    src/
scripts/
  dev.mjs
tests/
  backend.test.mjs
```
