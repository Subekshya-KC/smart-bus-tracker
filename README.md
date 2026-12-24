# Smart Bus Tracker

A web app for a Kathmandu bus route: see when your bus arrives, how far it is,
whether it has seats, and the fare and travel time for your trip.

## Features
- Search by source and destination: fare, trip distance and time, live arrival
- Station arrival board and live map for both directions
- Seat availability updated by drivers
- Admin screen for buses, drivers and schedules
- JWT login with roles and a login attempt limit
- Automated tests and GitHub Actions CI

## Tech stack
React, Vite, Leaflet, Node.js, Express, Prisma, PostgreSQL, Jest, Supertest

## Run locally
Backend (copy .env.example to .env and edit it first):

    cd backend
    npm ci
    npx prisma generate
    npx prisma migrate deploy
    npx prisma db seed      # deletes existing data
    npm run dev

Demo bus movement (second terminal):

    cd backend
    node scripts/simulate.js

Frontend (third terminal):

    cd frontend
    npm ci
    npm run dev

## Tests

    cd backend
    npm test

## How arrival time works
The bus GPS position is projected onto the nearest segment of its route. The
remaining distance to your stop is divided by an assumed speed of 15 km/h.

## Limitations
- Distances are straight lines between stops, not road distances
- Speed is assumed, so live traffic is not considered
- Stop coordinates and fares are sample data
- Seat counts are entered manually by drivers
