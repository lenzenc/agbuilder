import chalk from 'chalk';
import inquirer from 'inquirer';
import ora from 'ora';
import { v4 as uuidv4 } from 'uuid';
import WebSocket from 'ws';
import { ConfigManager } from '../config/manager';
import { MCPServer, Tool } from '../types';

export class MCPManager {
  private connections: Map<string, WebSocket> = new Map();

  constructor(private configManager: ConfigManager) {}

  async listServers(): Promise<void> {
    const config = this.configManager.getConfig();
    
    if (config.mcpServers.length === 0) {
      console.log(chalk.yellow('No MCP servers configured yet.'));
      console.log(chalk.gray('Add your first server with: ') + chalk.cyan('agbuilder mcp add <name>'));
      return;
    }

    console.log(chalk.blue.bold('\nConfigured MCP Servers:'));
    console.log(chalk.gray('─'.repeat(50)));
    
    config.mcpServers.forEach((server, index) => {
      const statusColor = server.status === 'connected' 
        ? chalk.green('●')
        : server.status === 'error' 
          ? chalk.red('●')
          : chalk.gray('○');
      
      console.log(`${statusColor} ${chalk.bold(server.name)}`);
      console.log(`   ${chalk.gray('URL:')} ${server.url}`);
      console.log(`   ${chalk.gray('Status:')} ${this.getStatusDisplay(server.status)}`);
      console.log(`   ${chalk.gray('Tools:')} ${server.tools.length}`);
      
      if (server.tools.length > 0) {
        server.tools.slice(0, 3).forEach(tool => {
          console.log(`     • ${tool.name}`);
        });
        if (server.tools.length > 3) {
          console.log(`     ... and ${server.tools.length - 3} more`);
        }
      }
      
      if (index < config.mcpServers.length - 1) {
        console.log('');
      }
    });
  }

  private getStatusDisplay(status: string): string {
    switch (status) {
      case 'connected':
        return chalk.green('Connected');
      case 'disconnected':
        return chalk.gray('Disconnected');
      case 'error':
        return chalk.red('Error');
      default:
        return chalk.gray('Unknown');
    }
  }

  async addServer(name: string): Promise<void> {
    const config = this.configManager.getConfig();
    
    if (config.mcpServers.find(s => s.name === name)) {
      console.error(chalk.red(`Error: MCP server "${name}" already exists`));
      return;
    }

    console.log(chalk.blue(`Adding MCP server: ${name}`));
    
    const answers = await inquirer.prompt([
      {
        type: 'input',
        name: 'url',
        message: 'Server URL (ws:// or wss://):',
        validate: (input) => {
          if (!input.startsWith('ws://') && !input.startsWith('wss://')) {
            return 'URL must start with ws:// or wss://';
          }
          return true;
        }
      },
      {
        type: 'confirm',
        name: 'autoConnect',
        message: 'Auto-connect on startup?',
        default: true
      },
      {
        type: 'input',
        name: 'apiKey',
        message: 'API Key (optional):',
        default: ''
      }
    ]);

    const server: MCPServer = {
      id: uuidv4(),
      name,
      url: answers.url,
      status: 'disconnected',
      tools: [],
      config: {
        autoConnect: answers.autoConnect,
        apiKey: answers.apiKey
      }
    };

    const spinner = ora('Adding MCP server...').start();
    
    try {
      this.configManager.addMCPServer(server);
      spinner.succeed(chalk.green(`MCP server "${name}" added successfully!`));
      
      console.log(chalk.gray('\nServer details:'));
      console.log(`  ID: ${server.id}`);
      console.log(`  URL: ${server.url}`);
      console.log(`  Auto-connect: ${server.config.autoConnect ? 'Yes' : 'No'}`);
      
      const connectNow = await inquirer.prompt([
        {
          type: 'confirm',
          name: 'connect',
          message: 'Connect to server now?',
          default: true
        }
      ]);

      if (connectNow.connect) {
        await this.connectToServer(name);
      }
    } catch (error) {
      spinner.fail(chalk.red(`Failed to add MCP server: ${error}`));
    }
  }

  async removeServer(name: string): Promise<void> {
    const config = this.configManager.getConfig();
    const server = config.mcpServers.find(s => s.name === name);
    
    if (!server) {
      console.error(chalk.red(`Error: MCP server "${name}" not found`));
      return;
    }

    if (server.status === 'connected') {
      console.log(chalk.yellow('Disconnecting from server...'));
      await this.disconnectFromServer(server.id);
    }

    const confirmation = await inquirer.prompt([
      {
        type: 'confirm',
        name: 'confirmed',
        message: `Are you sure you want to remove MCP server "${name}"?`,
        default: false
      }
    ]);

    if (!confirmation.confirmed) {
      console.log(chalk.yellow('Removal cancelled.'));
      return;
    }

    const spinner = ora('Removing MCP server...').start();
    
    try {
      const newServers = config.mcpServers.filter(s => s.id !== server.id);
      const newConfig = { ...config, mcpServers: newServers };
      
      newConfig.agents.forEach(agent => {
        agent.tools = agent.tools.filter(toolId => 
          !server.tools.some(tool => tool.id === toolId)
        );
      });

      spinner.succeed(chalk.green(`MCP server "${name}" removed successfully!`));
    } catch (error) {
      spinner.fail(chalk.red(`Failed to remove MCP server: ${error}`));
    }
  }

  async connectToServer(name: string): Promise<void> {
    const config = this.configManager.getConfig();
    const server = config.mcpServers.find(s => s.name === name);
    
    if (!server) {
      console.error(chalk.red(`Error: MCP server "${name}" not found`));
      return;
    }

    if (server.status === 'connected') {
      console.log(chalk.yellow(`Server "${name}" is already connected`));
      return;
    }

    const spinner = ora(`Connecting to MCP server: ${name}`).start();
    
    try {
      await this.establishConnection(server);
      server.status = 'connected';
      this.configManager.addMCPServer(server);
      
      spinner.succeed(chalk.green(`Connected to MCP server: ${name}`));
      
      console.log(chalk.gray(`Available tools from ${name}:`));
      server.tools.forEach(tool => {
        console.log(`  • ${tool.name} - ${tool.description}`);
      });
    } catch (error) {
      server.status = 'error';
      this.configManager.addMCPServer(server);
      spinner.fail(chalk.red(`Failed to connect to MCP server: ${error}`));
    }
  }

  private async establishConnection(server: MCPServer): Promise<void> {
    return new Promise((resolve, reject) => {
      const ws = new WebSocket(server.url);
      
      const timeout = setTimeout(() => {
        ws.close();
        reject(new Error('Connection timeout'));
      }, 10000);

      ws.on('open', () => {
        clearTimeout(timeout);
        this.connections.set(server.id, ws);
        
        const tools: Tool[] = [
          {
            id: `mcp-${server.id}-tool1`,
            name: `${server.name} File Tool`,
            description: `File operations via ${server.name}`,
            category: 'file',
            handler: `mcp:${server.id}:file-ops`,
            schema: {
              type: 'object',
              properties: {
                operation: { type: 'string', enum: ['read', 'write', 'list'] },
                path: { type: 'string' }
              },
              required: ['operation', 'path']
            }
          },
          {
            id: `mcp-${server.id}-tool2`,
            name: `${server.name} Data Tool`,
            description: `Data processing via ${server.name}`,
            category: 'ai',
            handler: `mcp:${server.id}:data-process`,
            schema: {
              type: 'object',
              properties: {
                data: { type: 'string' },
                format: { type: 'string', enum: ['json', 'csv', 'xml'] }
              },
              required: ['data']
            }
          }
        ];

        server.tools = tools;
        resolve();
      });

      ws.on('error', (error) => {
        clearTimeout(timeout);
        reject(error);
      });

      ws.on('message', (data) => {
        try {
          const message = JSON.parse(data.toString());
          console.log(chalk.gray(`[${server.name}] Message:`, message));
        } catch (error) {
          console.log(chalk.gray(`[${server.name}] Raw message:`, data.toString()));
        }
      });

      ws.on('close', () => {
        this.connections.delete(server.id);
        server.status = 'disconnected';
        this.configManager.addMCPServer(server);
        console.log(chalk.yellow(`Disconnected from MCP server: ${server.name}`));
      });
    });
  }

  private async disconnectFromServer(serverId: string): Promise<void> {
    const connection = this.connections.get(serverId);
    if (connection) {
      connection.close();
      this.connections.delete(serverId);
    }
  }

  async sendMessage(serverId: string, message: any): Promise<any> {
    const connection = this.connections.get(serverId);
    if (!connection) {
      throw new Error('Server not connected');
    }

    return new Promise((resolve, reject) => {
      const messageId = uuidv4();
      const payload = { id: messageId, ...message };

      const timeout = setTimeout(() => {
        reject(new Error('Message timeout'));
      }, 30000);

      const messageHandler = (data: WebSocket.Data) => {
        try {
          const response = JSON.parse(data.toString());
          if (response.id === messageId) {
            clearTimeout(timeout);
            connection.removeListener('message', messageHandler);
            resolve(response);
          }
        } catch (error) {
          // Ignore parsing errors for other messages
        }
      };

      connection.on('message', messageHandler);
      connection.send(JSON.stringify(payload));
    });
  }

  getServer(id: string): MCPServer | undefined {
    const config = this.configManager.getConfig();
    return config.mcpServers.find(s => s.id === id);
  }

  getServerByName(name: string): MCPServer | undefined {
    const config = this.configManager.getConfig();
    return config.mcpServers.find(s => s.name === name);
  }

  async autoConnectServers(): Promise<void> {
    const config = this.configManager.getConfig();
    const autoConnectServers = config.mcpServers.filter(s => s.config.autoConnect);
    
    if (autoConnectServers.length === 0) return;

    console.log(chalk.blue('Auto-connecting to MCP servers...'));
    
    for (const server of autoConnectServers) {
      try {
        await this.establishConnection(server);
        server.status = 'connected';
        this.configManager.addMCPServer(server);
        console.log(chalk.green(`✓ Connected to ${server.name}`));
      } catch (error) {
        server.status = 'error';
        this.configManager.addMCPServer(server);
        console.log(chalk.red(`✗ Failed to connect to ${server.name}: ${error}`));
      }
    }
  }
}