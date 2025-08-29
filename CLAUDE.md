# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Development Commands

**Core Development:**
```bash
npm run dev                    # Run CLI in development mode (uses tsx)
npm run build                  # Build TypeScript to dist/
npm run typecheck              # Type check without building
npm run lint                   # Run ESLint on src/**/*.ts
npm test                       # Run Jest tests
```

**Testing the CLI:**
```bash
npm run dev init               # Initialize AgBuilder
npm run dev agent list         # List agents
npm run dev tool list          # Show built-in tools
npm run dev                    # Start interactive mode
```

## Architecture Overview

**Core Concept:** AgBuilder is a CLI tool inspired by Claude Code that manages AI agents, tools, and MCP (Model Context Protocol) server connections. The architecture follows a modular design with clear separation of concerns.

**Configuration System:**
- All user data stored in `~/.agbuilder/config.yaml` (YAML format)
- ConfigManager (`src/config/manager.ts`) handles CRUD operations for all entities
- Configuration is validated and migrated automatically
- Default config created on first run

**Entity Relationships:**
- **Agents** can use multiple **Tools** (referenced by ID)
- **MCP Servers** expose their own **Tools** when connected
- **Tools** are either built-in (hardcoded) or custom (user-registered)
- All entities have UUIDs for stable references

**Manager Pattern:**
Each domain has a dedicated manager class:
- `AgentManager`: CRUD for agents, handles interactive conversations
- `ToolRegistry`: Manages built-in + custom tools, handles execution
- `MCPManager`: WebSocket connections, server discovery, tool sync
- `ConfigManager`: Persistent storage, validation, settings

**CLI Architecture:**
- `cli.ts`: Commander.js entry point with subcommands
- `InteractiveMode`: Inquirer.js-based TUI for menu-driven usage
- Both CLI and interactive modes share the same manager instances

**Built-in Tool System:**
Tools are categorized (`file`, `network`, `system`, `ai`, `custom`) and have:
- JSON schema for parameter validation
- Handler strings (`builtin:*` or `mcp:*` or file paths)
- Execution abstracted through ToolRegistry.executeTool()

**MCP Integration:**
- WebSocket connections to MCP servers
- Auto-discovery of server capabilities as Tool objects
- Connection state management with auto-reconnect
- Tools from MCP servers are prefixed with `mcp-${serverId}-`

## Key Implementation Details

**Configuration Storage:**
User config is stored at `~/.agbuilder/config.yaml` with the structure defined in `AppConfig` interface. The ConfigManager handles atomic updates and validation.

**Agent Execution:**
Agent "running" is currently simulated - it shows a conversation interface but doesn't actually execute tools. This is the main extension point for AI integration.

**Tool Execution:**
Built-in tools are executed directly in ToolRegistry. Custom tools and MCP tools are stubbed but the framework exists for actual execution.

**Error Handling:**
Managers use try/catch with user-friendly error messages via chalk. Failed operations don't crash the app - they show errors and continue.

**Interactive UX:**
The interactive mode uses inquirer.js with rich formatting (chalk, boxen, ora) to provide a Claude Code-like terminal experience with menus, spinners, and styled output.