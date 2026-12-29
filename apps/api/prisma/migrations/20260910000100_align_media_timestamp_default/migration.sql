-- Align the database default with Prisma's @updatedAt ownership. Inserts and
-- updates already supply this value through Prisma; retaining a database
-- default causes schema drift in clean migration rehearsals.
ALTER TABLE "media_assets" ALTER COLUMN "updated_at" DROP DEFAULT;
