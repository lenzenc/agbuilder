#!/usr/bin/env node

import { Command } from 'commander';
import chalk from 'chalk';
import boxen from 'boxen';
import { ConfigManager } from './config/manager';
import { AgentManager } from './agents/manager';
import { ToolRegistry } from './tools/registry';
import { MCPManager } from './mcp/manager';
import { InteractiveMode } from './ui/interactive';

const program = new Command();
const configManager = new ConfigManager();
const agentManager = new AgentManager(configManager);
const toolRegistry = new ToolRegistry(configManager);
const mcpManager = new MCPManager(configManager);
const interactive = new InteractiveMode(configManager, agentManager, toolRegistry, mcpManager);

program
  .name('agbuilder')
  .description('A simple Claude Code-inspired tool for creating agents, tools and MCP server connections')
  .version('0.1.0');

program
  .command('init')
  .description('Initialize agbuilder in the current project')
  .action(async () => {
    console.log(boxen(
      chalk.blue.bold('Welcome to AgBuilder!') + '\n\n' +
      'Your local AI agent development environment\n' +
      'inspired by Claude Code.',
      { 
        padding: 1, 
        margin: 1, 
        borderStyle: 'round',
        borderColor: 'blue'
      }
    ));
    
    const config = configManager.getConfig();
    console.log(chalk.green('✓ Configuration initialized'));
    console.log(chalk.gray(`Config location: ~/.agbuilder/config.yaml`));
    console.log(chalk.gray(`Agents: ${config.agents.length}`));
    console.log(chalk.gray(`Tools: ${config.tools.length}`));
    console.log(chalk.gray(`MCP Servers: ${config.mcpServers.length}`));
    
    console.log('\n' + chalk.yellow('Next steps:'));
    console.log('• Run ' + chalk.cyan('agbuilder') + ' to start interactive mode');
    console.log('• Run ' + chalk.cyan('agbuilder agent create') + ' to create your first agent');
    console.log('• Run ' + chalk.cyan('agbuilder --help') + ' to see all available commands');
  });

program
  .command('agent')
  .description('Agent management commands')
  .argument('[action]', 'Action to perform: list, create, delete, run')
  .argument('[name]', 'Agent name for create/delete/run actions')
  .action(async (action, name) => {
    switch (action) {
      case 'list':
        await agentManager.listAgents();
        break;
      case 'create':
        if (!name) {
          console.error(chalk.red('Error: Agent name is required for create action'));
          process.exit(1);
        }
        await agentManager.createAgent(name);
        break;
      case 'delete':
        if (!name) {
          console.error(chalk.red('Error: Agent name is required for delete action'));
          process.exit(1);
        }
        await agentManager.deleteAgent(name);
        break;
      case 'run':
        if (!name) {
          console.error(chalk.red('Error: Agent name is required for run action'));
          process.exit(1);
        }
        await agentManager.runAgent(name);
        break;
      default:
        console.log(chalk.yellow('Available agent actions:'));
        console.log('• ' + chalk.cyan('agbuilder agent list') + ' - List all agents');
        console.log('• ' + chalk.cyan('agbuilder agent create <name>') + ' - Create a new agent');
        console.log('• ' + chalk.cyan('agbuilder agent delete <name>') + ' - Delete an agent');
        console.log('• ' + chalk.cyan('agbuilder agent run <name>') + ' - Run an agent');
    }
  });

program
  .command('tool')
  .description('Tool management commands')
  .argument('[action]', 'Action to perform: list, register, remove')
  .argument('[name]', 'Tool name for register/remove actions')
  .action(async (action, name) => {
    switch (action) {
      case 'list':
        await toolRegistry.listTools();
        break;
      case 'register':
        if (!name) {
          console.error(chalk.red('Error: Tool name is required for register action'));
          process.exit(1);
        }
        await toolRegistry.registerTool(name);
        break;
      case 'remove':
        if (!name) {
          console.error(chalk.red('Error: Tool name is required for remove action'));
          process.exit(1);
        }
        await toolRegistry.removeTool(name);
        break;
      default:
        console.log(chalk.yellow('Available tool actions:'));
        console.log('• ' + chalk.cyan('agbuilder tool list') + ' - List all tools');
        console.log('• ' + chalk.cyan('agbuilder tool register <name>') + ' - Register a new tool');
        console.log('• ' + chalk.cyan('agbuilder tool remove <name>') + ' - Remove a tool');
    }
  });

program
  .command('mcp')
  .description('MCP server management commands')
  .argument('[action]', 'Action to perform: list, add, remove, connect')
  .argument('[name]', 'Server name for add/remove/connect actions')
  .action(async (action, name) => {
    switch (action) {
      case 'list':
        await mcpManager.listServers();
        break;
      case 'add':
        if (!name) {
          console.error(chalk.red('Error: Server name is required for add action'));
          process.exit(1);
        }
        await mcpManager.addServer(name);
        break;
      case 'remove':
        if (!name) {
          console.error(chalk.red('Error: Server name is required for remove action'));
          process.exit(1);
        }
        await mcpManager.removeServer(name);
        break;
      case 'connect':
        if (!name) {
          console.error(chalk.red('Error: Server name is required for connect action'));
          process.exit(1);
        }
        await mcpManager.connectToServer(name);
        break;
      default:
        console.log(chalk.yellow('Available MCP actions:'));
        console.log('• ' + chalk.cyan('agbuilder mcp list') + ' - List all MCP servers');
        console.log('• ' + chalk.cyan('agbuilder mcp add <name>') + ' - Add a new MCP server');
        console.log('• ' + chalk.cyan('agbuilder mcp remove <name>') + ' - Remove an MCP server');
        console.log('• ' + chalk.cyan('agbuilder mcp connect <name>') + ' - Connect to an MCP server');
    }
  });

program
  .action(async () => {
    await interactive.start();
  });

program.parse();