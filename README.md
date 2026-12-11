# Nexora AI - Enterprise GenAI Platform

**An Enterprise RAG application** — Register, upload documents, chat with your data.

## Stack

| Layer | Technology |
|---|---|
| Frontend | Next.js 16, React, Tailwind v4 |
| Backend | Spring Boot 4.1, Java 17, Spring Security + JWT |
| AI Service | FastAPI, LangChain, sentence-transformers, Ollama |
| Database | MySQL 8 |
| Vector Store | ChromaDB (local, file-based) |
| Infrastructure | Docker Compose |

## Quick Start

### 1. Prerequisites

- Docker Desktop running
- Ollama installed locally → [https://ollama.ai](https://ollama.ai)
- Java 17+, Maven, Node.js 20+, Python 3.10+

### 2. Pull the LLM

```bash
ollama pull llama3.2
```

### 3. Start Database

```bash
cp .env.example .env   # then set your MySQL password
docker compose up -d
```

### 4. Start Backend

```bash
cd backend
./mvnw spring-boot:run
# Running on http://localhost:8080
```

### 5. Start AI Service

```bash
cd ai-service
pip install -r requirements.txt
uvicorn main:app --reload --port 8000
# Running on http://localhost:8000
```

### 6. Start Frontend

```bash
cd frontend
npm install
npm run dev
# Running on http://localhost:3000
```

### 7. First Run

1. Open http://localhost:3000 → redirected to `/register`
2. Register — **first user automatically becomes Admin**
3. Create a Knowledge Base
4. Upload documents (PDF, DOCX, TXT)
5. Wait for status to turn `READY` (embedding in progress)
6. Open AI Chat → select your Knowledge Base → Ask questions!

## Project Structure

```
.
├── ai-service/          # FastAPI RAG service (embeddings, ChromaDB, Ollama)
│   ├── main.py
│   └── requirements.txt
├── backend/             # Spring Boot REST API (auth, documents, chat)
│   ├── pom.xml
│   └── src/main/java/com/nexora/backend/
│       ├── config/  controller/  dto/  entity/
│       ├── exception/  repository/  security/  service/
├── frontend/            # Next.js app
│   └── src/
│       ├── app/         # admin, chat, documents, knowledge, login, register
│       ├── components/
│       ├── contexts/
│       └── lib/
├── docker-compose.yml   # MySQL database
├── .env.example
└── README.md
```

## Architecture

```
Browser (Next.js)
     ↓ JWT
Spring Boot API
     ↓ JPA
MySQL
     ↓ HTTP
FastAPI AI Service
     ↓           ↓
sentence-transformers   Ollama (llama3.2)
     ↓
ChromaDB
```

## Features

- ✅ JWT Authentication (Register / Login / Roles: ADMIN, USER)
- ✅ Document Upload (PDF, DOCX, TXT) with status tracking and retry for failed ingestion
- ✅ RAG Pipeline (Extract → Chunk → Embed → ChromaDB)
- ✅ AI Chat with real RAG retrieval
- ✅ Source Citations (document + page number)
- ✅ Conversation History (Create, Rename, Delete)
- ✅ Knowledge Bases (group documents by topic)
- ✅ Dashboard with real stats + questions-over-time chart
- ✅ Feedback (Helpful / Not Helpful per message)
- ✅ Admin Panel (users, stats, document status)
