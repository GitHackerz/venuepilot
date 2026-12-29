-- Preserve the legacy reservation lifecycle while keeping one transactional aggregate.
ALTER TYPE "BookingStatus" ADD VALUE IF NOT EXISTS 'DECLINED';
ALTER TYPE "BookingStatus" ADD VALUE IF NOT EXISTS 'ARCHIVED';
