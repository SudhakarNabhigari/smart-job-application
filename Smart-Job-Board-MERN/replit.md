# Smart Job Portal

## Overview

A full-stack job portal web application built with the MERN stack: MongoDB, Express, React, and Node.js. Features user authentication, job browsing and applying, profile management, course enrollment, and resume analysis.

## Stack

- **Monorepo tool**: pnpm workspaces
- **Node.js version**: 24
- **Package manager**: pnpm
- **TypeScript version**: 5.9
- **Frontend**: React + Vite + TailwindCSS + shadcn/ui (artifacts/smart-job-portal)
- **API framework**: Express 5 (artifacts/api-server)
- **Database**: MongoDB + Mongoose (lib/db)
- **Authentication**: Session-based via express-session + bcryptjs
- **Validation**: Zod
- **API codegen**: Orval (from OpenAPI spec)
- **Build**: esbuild (CJS bundle)

## Features

- **Authentication**: Register/login with email and password. Session-based auth.
- **Dashboard**: User stats (applied jobs, enrolled courses) and recent applications
- **Jobs**: Browse 20 job listings with skills, location, salary. Apply with success popup.
- **Profile**: Update personal info (mobile, address, LinkedIn, GitHub, profile image, skills)
- **Courses**: Browse 15 courses, enroll with name/email/phone form
- **Resume Analyzer**: Paste resume text, detect skills, show missing skills and score

## Key Commands

- `pnpm install`
- `pnpm run typecheck` - full typecheck across all packages
- `pnpm run build` - typecheck + build all packages
- `pnpm --filter @workspace/api-spec run codegen` - regenerate API hooks and Zod schemas from OpenAPI spec
- `pnpm --filter @workspace/api-server run dev` - run API server locally
- `pnpm --filter @workspace/smart-job-portal run dev` - run frontend locally

## Environment

Create a `.env` from `.env.example` if you want custom values.

- `PORT` defaults to `5000`
- `SESSION_SECRET` defaults to a local development secret
- `MONGODB_URI` defaults to `mongodb://127.0.0.1:27017/smart-job-board`

## DB Collections

- `users` - user accounts (name, email, passwordHash, profileImage)
- `profiles` - extended user profile (mobile, address, linkedinUrl, githubUrl, profileImage, skills[])
- `jobs` - job listings (title, company, location, salary, type, skills[], description, postedAt)
- `applications` - user job applications (userId, jobId) with a unique compound index
- `courses` - course catalog (title, provider, description, skill, duration, level, url)
- `enrollments` - user course enrollments (userId, courseId, enrollName, enrollEmail, enrollPhone) with a unique compound index

## Architecture

- Frontend at `/` serves the React SPA
- Backend at `/api` serves all REST endpoints
- Session stored server-side; session cookie sent with credentials
- All API types generated from `lib/api-spec/openapi.yaml`
- The API seeds default jobs and courses into MongoDB when the collections are empty
