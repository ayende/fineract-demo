-- Create the default tenant database
CREATE DATABASE fineract_default;

-- Grant privileges to postgres user (already owner, but explicit)
GRANT ALL PRIVILEGES ON DATABASE fineract_tenants TO postgres;
GRANT ALL PRIVILEGES ON DATABASE fineract_default TO postgres;

-- Set timezone to UTC for both databases
ALTER DATABASE fineract_tenants SET timezone TO 'UTC';
ALTER DATABASE fineract_default SET timezone TO 'UTC';
