# DevLens

**Developer intelligence, repository analysis and AI-powered portfolios.**

[Live demo](https://devlens-lac.vercel.app/) · [Source code](https://github.com/Gablufie/devlens)

DevLens helps developers explore public GitHub profiles, understand repositories and present their work through professional portfolios. Its AI assistant retrieves relevant repository documentation before generating contextual answers with supporting evidence.

## Features

- GitHub profile exploration and developer analytics
- Repository metadata, README, commits, pull requests, issues, branches and languages
- GitHub OAuth authentication
- Portfolio Studio with editable themes, custom projects and cloud publishing
- Gemini-powered repository question answering
- Retrieval-augmented generation (RAG) using PostgreSQL and pgvector
- Retrieved evidence links and cosine similarity scores
- AI evaluation logging and database-backed per-user request limits

## Architecture

```mermaid
graph TD
    A[React + TypeScript] --> B[Express API on Vercel]
    B --> C[GitHub API and OAuth]
    B --> D[Neon PostgreSQL + pgvector]
    B --> E[Gemini API]
```

| Layer | Technology |
| --- | --- |
| Frontend | React, TypeScript, Vite, Tailwind CSS |
| Backend | Node.js, Express, TypeScript |
| Database | Neon PostgreSQL, pgvector |
| Authentication | GitHub OAuth |
| AI | Google Gemini, embeddings, semantic retrieval |
| Deployment | Vercel |

## AI retrieval workflow

1. Retrieve public repository metadata and README documentation.
2. Split documentation into overlapping chunks and generate embeddings.
3. Store embeddings in PostgreSQL using pgvector.
4. Retrieve relevant chunks using cosine similarity, with keyword fallback when appropriate.
5. Provide retrieved evidence to Gemini and display the generated answer with source links.

Similarity scores describe retrieval relevance, not answer accuracy. AI-generated claims should be verified against the original repository. DevLens does not perform exhaustive source-code analysis.

## Local development

Requirements: Node.js 24, npm, PostgreSQL with pgvector, GitHub API and OAuth credentials, and a Gemini API key.

```bash
git clone https://github.com/Gablufie/devlens.git
cd devlens
npm ci --prefix backend
npm ci --prefix frontend
```

Create `backend/.env` with your own credentials:

```dotenv
PORT=3001
DATABASE_URL=
GITHUB_TOKEN=
GITHUB_CLIENT_ID=
GITHUB_CLIENT_SECRET=
GITHUB_CALLBACK_URL=http://localhost:3001/api/auth/github/callback
FRONTEND_URL=http://localhost:5173
GEMINI_API_KEY=
GEMINI_MODEL=gemini-3.1-flash-lite
GEMINI_EMBEDDING_MODEL=gemini-embedding-001
```

Enable the `vector` extension in PostgreSQL. Register a local GitHub OAuth application with the matching callback URL. Never commit credentials.

Build both applications:

```bash
npm run build --prefix backend
npm run build --prefix frontend
```

Run the backend and frontend in separate terminals:

```bash
npm start --prefix backend
```

```bash
npm run dev --prefix frontend
```

Open http://localhost:5173.

## Deployment and limitations

The root `vercel.json` configures frontend hosting and API routing. Production OAuth callback and frontend URLs must match the deployed domain. Provider quotas and free-tier limits apply. Public repository documentation may be incomplete or outdated.

Production GitHub sign-in, profile exploration and AI responses with semantic retrieval have been demonstrated. Cloud portfolio publishing and persisted AI evaluation records require final production verification.
