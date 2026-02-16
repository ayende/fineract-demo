# Mifos/Fineract AI Integration Demo

This is a **baseline demo setup** for integrating AI capabilities with [Apache Fineract](https://fineract.apache.org/), the open-source core banking platform used by Mifos.

## Purpose

This environment provides a **fully functional Fineract instance** with sample data, allowing you to develop and test AI integrations on top of an existing, complex financial system. The setup is intended as a development baseline and **should not be used in production**.

## What's Included

- **Apache Fineract** - Core banking system
- **PostgreSQL 16** - Database with sample data pre-loaded
- **Community App** - Web-based user interface
- **Sample Data** - Pre-configured clients, loans, and transactions

## Quick Start

### 1. Start the Environment

```bash
docker-compose up -d
```

This will start all services in the background. Initial startup takes approximately 2-3 minutes as the database initializes and loads sample data.

### 2. Access the Application

**Web Interface:**
```
http://localhost:9090/?baseApiUrl=https://localhost:8443/fineract-provider&tenantIdentifier=default#/clients
```

**Credentials:**
- Username: `mifos`
- Password: `password`

**API Endpoints:**
- Fineract API: `https://localhost:8443/fineract-provider`
- Alternative HTTP: `http://localhost:8080/fineract-provider`

### 3. Verify Everything is Running

```bash
docker-compose ps
```

All three services should show as "Up" or "healthy":
- `fineract-postgres` - Database server
- `fineract-app` - Core banking application
- `fineract-ui` - Web interface

## Project Structure

```
.
├── docker-compose.yml          # Container orchestration configuration
├── init-db.sql                 # Database initialization (creates databases)
├── load-fineract-data.sql.zst  # Sample data (compressed with zstd)
├── decompress-and-load.sh      # Decompresses and loads sample data
├── seed-data/                  # Scripts used for the sample data generation
```

### Key Files

- **docker-compose.yml**: Defines three services (PostgreSQL, Fineract, Community App) with proper networking and health checks
- **init-db.sql**: Creates the `fineract_tenants` and `fineract_default` databases
- **load-fineract-data.sql.zst**: Sample data file compressed with zstd (107MB → 4MB). Automatically decompressed on first startup.
- **decompress-and-load.sh**: Initialization script that installs zstd, decompresses the sample data, and loads it into the database

## Database Access

If you need direct database access for development or debugging:

```bash
# Connect to PostgreSQL
docker exec -it fineract-postgres psql -U postgres -d fineract_default

# Or from your host (if you have psql installed)
psql -h localhost -p 5432 -U postgres -d fineract_default
# Password: postgres
```

## Maintenance Commands

### View Logs

```bash
# All services
docker-compose logs -f

# Specific service
docker-compose logs -f fineract-app
docker-compose logs -f fineract-postgres
```

### Restart Services

```bash
# Restart all
docker-compose restart

# Restart specific service
docker-compose restart fineract-app
```

### Stop Services

```bash
# Stop but keep data
docker-compose stop

# Stop and remove containers (keeps volumes)
docker-compose down
```

## Cleanup

### Remove Everything (Including Data)

```bash
# Stop and remove containers, networks, and volumes
docker-compose down -v

# If you want to completely clean up
docker-compose down -v --remove-orphans
```

**Warning:** The `-v` flag deletes all data. You'll need to start fresh with `docker-compose up -d`.

### Reset to Fresh State

```bash
docker-compose down -v
docker-compose up -d
```

Wait 2-3 minutes for initialization to complete.

## Troubleshooting

### Fineract won't start
Check the logs: `docker-compose logs fineract-app`

Common issues:
- Database not ready: Wait a bit longer (up to 3 minutes) and check `docker-compose logs fineract-postgres`
- Port conflicts: Ensure ports 5432, 8080, 8443, and 9090 are available

### Can't access the web interface
- Verify all containers are running: `docker-compose ps`
- Check the Community App logs: `docker-compose logs fineract-ui`
- Make sure you're using the full URL with the `baseApiUrl` and `tenantIdentifier` parameters

### Database connection issues
- Verify PostgreSQL is healthy: `docker exec fineract-postgres pg_isready -h localhost -U postgres`
- Check network connectivity: `docker network inspect finance_fineract-network`

## Limitations

⚠️ **This is a demo environment for development purposes only**

⚠️ **Do not use this configuration in production environments.**

## Resources

- [Apache Fineract Documentation](https://fineract.apache.org/)
- [Fineract API Documentation](https://demo.mifos.io/api-docs/apiLive.htm)
- [Mifos Initiative](https://mifos.org/)
- [Community Forum](https://mifos.org/community/)
