# Makefile Usage Guide

This guide explains how to use the Makefile commands in the workflow-app project.

## Overview

The workflow-app project uses a Makefile to simplify common development tasks. This provides a consistent interface for all developers and makes it easy to perform complex operations with simple commands.

## Getting Help

To see all available commands:

```bash
make help
```

This will display a formatted list of all available targets with their descriptions.

## Common Workflows

### Initial Setup

For a fresh clone of the repository:

```bash
make setup
```

This single command will:
1. Install all npm dependencies
2. Start Docker services (PostgreSQL)
3. Create `.env` file if it doesn't exist

### Daily Development

Start your development environment:

```bash
# Start Docker services
make dev

# In another terminal, start the application servers
make start
```

Stop everything when done:

```bash
make stop
```

### Testing and Code Quality

Run tests:
```bash
make test
```

Check code quality:
```bash
make lint      # Run Biome linting
make typecheck # Run TypeScript type checking
make format    # Auto-format code
```

### Building

Build all packages:
```bash
make build
```

### Cleaning Up

Remove all generated files, Docker volumes, and dependencies:

```bash
make clean
```

## All Available Commands

| Command | Description |
|---------|-------------|
| `make help` | Show help message with all commands |
| `make install` | Install npm dependencies |
| `make dev` | Start Docker services (PostgreSQL) |
| `make start` | Start application servers (API, Web, Worker) |
| `make stop` | Stop all services |
| `make clean` | Clean everything (containers, volumes, node_modules) |
| `make docker-up` | Start Docker services |
| `make docker-down` | Stop Docker services |
| `make docker-logs` | Show Docker logs (follow mode) |
| `make build` | Build all packages |
| `make test` | Run all tests |
| `make lint` | Run Biome linting |
| `make format` | Format code with Biome |
| `make typecheck` | Run TypeScript type checking |
| `make setup` | Complete setup (install + dev) |
| `make db-migrate` | Run database migrations |
| `make db-generate` | Generate database types |
| `make db-studio` | Open database studio |
| `make docker-build-api` | Build API Docker image |
| `make docker-build-worker` | Build Worker Docker image |
| `make docker-build-all` | Build all Docker images |
| `make install-hooks` | Install git pre-commit hooks |

## Docker Commands

### Managing Services

```bash
# Start services
make docker-up

# Stop services
make docker-down

# View logs
make docker-logs
```

### Building Images

```bash
# Build individual images
make docker-build-api
make docker-build-worker

# Build all images
make docker-build-all
```

## Database Commands

These commands will be available once the database layer is implemented:

```bash
# Run migrations
make db-migrate

# Generate TypeScript types from schema
make db-generate

# Open database studio UI
make db-studio
```

## Advanced Usage

### Chaining Commands

You can chain make commands:

```bash
make clean install dev
```

### Using with CI/CD

The Makefile commands can be used in CI/CD pipelines:

```yaml
# Example GitHub Actions workflow
- name: Install and Build
  run: |
    make install
    make lint
    make typecheck
    make test
    make build
```

### Customizing Variables

The Makefile uses these variables that can be overridden:

```bash
# Use a different package manager
make install PNPM=yarn

# Use a different docker-compose command
make dev DOCKER_COMPOSE="docker compose"
```

## Troubleshooting

### Command Not Found

If `make` is not available:
- macOS: It comes with Xcode Command Line Tools
- Linux: Install with `sudo apt-get install make` or equivalent
- Windows: Use WSL or install Make for Windows

### Permission Errors

If you get permission errors:
```bash
chmod +x Makefile  # Though Makefiles don't need execute permission
```

### Docker Not Running

The Makefile will check if Docker is running and provide a clear error message if it's not.

## Best Practices

1. **Always use `make clean` before switching branches** with major changes
2. **Run `make setup` after pulling changes** that modify dependencies
3. **Use `make docker-logs` to debug** service startup issues
4. **Chain commands for efficiency**: `make clean setup test`

## Contributing

When adding new targets to the Makefile:

1. Follow the naming convention (lowercase, hyphen-separated)
2. Add a descriptive comment with `##` for help display
3. Use the color variables for consistent output
4. Add error checking where appropriate
5. Document complex targets in this guide