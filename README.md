# AgBuilder

A simple Claude Code-inspired local development tool for creating agents, tools and MCP server connections.

## Features

🤖 **Agent Management**
- Create and manage AI agents with custom configurations
- Assign tools and capabilities to agents  
- Interactive agent conversation mode
- Persistent agent configurations

🛠️ **Tool System**
- Built-in tools (file operations, bash execution, web search, etc.)
- Custom tool registration system
- Extensible tool architecture
- Tool categorization and discovery

🔌 **MCP Server Support**
- Connect to Model Context Protocol (MCP) servers
- Auto-discovery of server capabilities
- Real-time connection management
- WebSocket-based communication

⚙️ **Configuration Management**
- YAML-based configuration storage
- User-friendly settings management
- Auto-connect preferences
- Logging configuration

## Installation

```bash
# Install dependencies
npm install

# Build the project
npm run build

# Install globally (optional)
npm install -g .
```

## Usage

### Initialize AgBuilder
```bash
agbuilder init
```

### Interactive Mode
```bash
agbuilder
```

### Command Line Interface

**Agent Management:**
```bash
agbuilder agent list                    # List all agents
agbuilder agent create <name>           # Create a new agent
agbuilder agent run <name>              # Run an agent
agbuilder agent delete <name>           # Delete an agent
```

**Tool Management:**
```bash
agbuilder tool list                     # List all tools
agbuilder tool register <name>          # Register a custom tool
agbuilder tool remove <name>            # Remove a custom tool
```

**MCP Server Management:**
```bash
agbuilder mcp list                      # List MCP servers
agbuilder mcp add <name>                # Add a new MCP server
agbuilder mcp connect <name>            # Connect to MCP server
agbuilder mcp remove <name>             # Remove MCP server
```

## Development

```bash
# Development mode
npm run dev

# Build
npm run build

# Type checking
npm run typecheck

# Linting
npm run lint

# Testing
npm test
```

## Configuration

Configuration is stored in `~/.agbuilder/config.yaml`:

```yaml
agents:
  - id: uuid
    name: "My Agent"
    description: "Agent description"
    tools: ["file-read", "bash-execute"]
    config:
      systemPrompt: "Custom system prompt"
    created: "2024-01-01T00:00:00.000Z"

tools:
  - id: "custom-tool-uuid"
    name: "Custom Tool"
    description: "Tool description"
    category: "custom"
    handler: "./path/to/handler.js"
    schema:
      type: "object"
      properties:
        input:
          type: "string"
          description: "Tool input"

mcpServers:
  - id: uuid
    name: "My Server"
    url: "ws://localhost:3000"
    status: "connected"
    tools: []
    config:
      autoConnect: true

settings:
  defaultAgent: "My Agent"
  autoConnect: true
  logLevel: "info"
```

## Built-in Tools

- **file-read**: Read content from files
- **file-write**: Write content to files  
- **bash-execute**: Execute bash commands
- **web-search**: Search the web for information
- **code-analyze**: Analyze code structure and patterns

## Architecture

```
src/
├── agents/         # Agent management system
├── tools/          # Tool registry and built-in tools
├── mcp/           # MCP server connection management
├── config/        # Configuration management
├── ui/            # Interactive user interface
├── types/         # TypeScript type definitions
└── cli.ts         # Command line interface
```

## Inspiration

This project is inspired by Claude Code's architecture and user experience, providing a local development environment for AI agents with extensible tool systems and MCP server integration.

## License

MIT