-- AlterTable: Add dealer profile fields to users table
ALTER TABLE "users" ADD COLUMN "location" VARCHAR(255);
ALTER TABLE "users" ADD COLUMN "bio" TEXT;
