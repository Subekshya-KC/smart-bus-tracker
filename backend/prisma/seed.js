require('dotenv').config();
const { PrismaClient } = require('@prisma/client');
const bcrypt = require('bcryptjs');

const prisma = new PrismaClient();

async function main() {
    console.log('Clearing old data...');
    await prisma.busLocation.deleteMany();
    await prisma.schedule.deleteMany();
    await prisma.routeStation.deleteMany();
    await prisma.route.deleteMany();
    await prisma.bus.deleteMany();
    await prisma.station.deleteMany();
    await prisma.user.deleteMany();

    console.log('Creating users...');
    const passwordHash = await bcrypt.hash('password123', 10);

    await prisma.user.create({
        data: {
            name: 'Admin',
            email: 'admin@bustracker.com',
            passwordHash,
            role: 'ADMIN',
        },
    });

    const driver1 = await prisma.user.create({
        data: {
            name: 'Ram Driver',
            email: 'ram@bustracker.com',
            passwordHash,
            role: 'DRIVER',
        },
    });

    const driver2 = await prisma.user.create({
        data: {
            name: 'Hari Driver',
            email: 'hari@bustracker.com',
            passwordHash,
            role: 'DRIVER',
        },
    });

    console.log('Creating stations...');
    const stationData = [
        { name: 'Ratnapark', lat: 27.7067, lng: 85.3149 },
        { name: 'Sundhara', lat: 27.7005, lng: 85.3135 },
        { name: 'Tripureshwor', lat: 27.695, lng: 85.314 },
        { name: 'Teku', lat: 27.696, lng: 85.304 },
        { name: 'Kalimati', lat: 27.6987, lng: 85.3 },
        { name: 'Soltimode', lat: 27.6975, lng: 85.292 },
        { name: 'Kalanki', lat: 27.6935, lng: 85.2814 },
    ];

    const stations = [];
    for (const s of stationData) {
        stations.push(await prisma.station.create({ data: s }));
    }

    console.log('Creating route...');
    const route = await prisma.route.create({
        data: {
            name: 'Ratnapark - Kalanki',
            source: 'Ratnapark',
            destination: 'Kalanki',
            distanceKm: 6.5,
        },
    });

    const fares = [0, 10, 15, 20, 20, 25, 30];
    for (let i = 0; i < stations.length; i++) {
        await prisma.routeStation.create({
            data: {
                routeId: route.id,
                stationId: stations[i].id,
                stopOrder: i + 1,
                fareFromOrigin: fares[i],
            },
        });
    }

    console.log('Creating buses...');
    const bus1 = await prisma.bus.create({
        data: {
            numberPlate: 'Ba 1 Kha 1111',
            capacity: 40,
            occupiedSeats: 15,
            type: 'LOCAL',
            driverId: driver1.id,
        },
    });

    const bus2 = await prisma.bus.create({
        data: {
            numberPlate: 'Ba 2 Kha 2222',
            capacity: 25,
            occupiedSeats: 24,
            type: 'MICRO',
            driverId: driver2.id,
        },
    });

    const bus3 = await prisma.bus.create({
        data: {
            numberPlate: 'Ba 3 Kha 3333',
            capacity: 40,
            occupiedSeats: 40,
            type: 'LOCAL',
        },
    });

    console.log('Creating schedules...');
    const schedules = [
        { busId: bus1.id, routeId: route.id, departureTime: '07:00' },
        { busId: bus2.id, routeId: route.id, departureTime: '07:15' },
        { busId: bus3.id, routeId: route.id, departureTime: '07:30' },
        { busId: bus1.id, routeId: route.id, departureTime: '08:00' },
    ];
    for (const sc of schedules) {
        await prisma.schedule.create({ data: sc });
    }
    console.log('Creating return route...');
    const back = await prisma.route.create({
        data: {
            name: 'Kalanki - Ratnapark',
            source: 'Kalanki',
            destination: 'Ratnapark',
            distanceKm: 6.5,
        },
    });

    const backStations = [...stations].reverse();
    const backFares = [0, 5, 10, 10, 15, 20, 30];
    for (let i = 0; i < backStations.length; i++) {
        await prisma.routeStation.create({
            data: {
                routeId: back.id,
                stationId: backStations[i].id,
                stopOrder: i + 1,
                fareFromOrigin: backFares[i],
            },
        });
    }

    // Separate buses: one bus must not appear in both directions at once
    const returnBuses = [
        { numberPlate: 'Ba 4 Kha 4444', capacity: 40, occupiedSeats: 8, departureTime: '07:10' },
        { numberPlate: 'Ba 5 Kha 5555', capacity: 25, occupiedSeats: 21, departureTime: '07:40' },
    ];
    for (const { departureTime, ...data }
        of returnBuses) {
        const bus = await prisma.bus.create({ data });
        await prisma.schedule.create({ data: { busId: bus.id, routeId: back.id, departureTime } });
    }

    console.log('Seeding finished.');
}

main()
    .catch((e) => {
        console.error(e);
        process.exit(1);
    })
    .finally(async() => {
        await prisma.$disconnect();
    });