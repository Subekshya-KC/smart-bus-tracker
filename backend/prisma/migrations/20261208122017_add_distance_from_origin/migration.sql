-- DropForeignKey
ALTER TABLE "RouteStation" DROP CONSTRAINT "RouteStation_routeId_fkey";

-- AlterTable
ALTER TABLE "RouteStation" ADD COLUMN     "distanceFromOriginKm" DOUBLE PRECISION NOT NULL DEFAULT 0;

-- AddForeignKey
ALTER TABLE "RouteStation" ADD CONSTRAINT "RouteStation_routeId_fkey" FOREIGN KEY ("routeId") REFERENCES "Route"("id") ON DELETE CASCADE ON UPDATE CASCADE;
