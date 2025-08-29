import chalk from 'chalk';
import inquirer from 'inquirer';
import boxen from 'boxen';
import { ConfigManager } from '../config/manager';
import { AgentManager } from '../agents/manager';
import { ToolRegistry } from '../tools/registry';
import { MCPManager } from '../mcp/manager';

export class InteractiveMode {
  constructor(
    private configManager: ConfigManager,
    private agentManager: AgentManager,
    private toolRegistry: ToolRegistry,
    private mcpManager: MCPManager
  ) {}

  async start(): Promise<void> {
    console.clear();
    this.showWelcomeMessage();
    
    await this.mcpManager.autoConnectServers();
    
    while (true) {
      try {
        const action = await this.showMainMenu();
        
        if (action === 'exit') {
          console.log(chalk.blue('Goodbye! 👋'));
          break;
        }
        
        await this.handleMainMenuAction(action);
      } catch (error) {
        console.error(chalk.red('An error occurred:'), error);
        
        const continueChoice = await inquirer.prompt([
          {
            type: 'confirm',
            name: 'continue',
            message: 'Continue?',
            default: true
          }
        ]);
        
        if (!continueChoice.continue) {
          break;
        }
      }
    }
  }

  private showWelcomeMessage(): void {
    const config = this.configManager.getConfig();
    
    const welcomeText = 
      chalk.blue.bold('🤖 AgBuilder') + '\n\n' +
      'Your local AI agent development environment\n' +
      'inspired by Claude Code.\n\n' +
      chalk.gray(`Agents: ${config.agents.length} • `) +
      chalk.gray(`Tools: ${this.toolRegistry.getAllTools().length} • `) +
      chalk.gray(`MCP Servers: ${config.mcpServers.length}`);

    console.log(boxen(welcomeText, {
      padding: 1,
      margin: 1,
      borderStyle: 'round',
      borderColor: 'blue'
    }));
  }

  private async showMainMenu(): Promise<string> {
    const config = this.configManager.getConfig();
    const connectedServers = config.mcpServers.filter(s => s.status === 'connected').length;
    
    const choices = [
      {
        name: `🤖 Agents (${config.agents.length})`,
        value: 'agents',
        short: 'Agents'
      },
      {
        name: `🛠️  Tools (${this.toolRegistry.getAllTools().length})`,
        value: 'tools',
        short: 'Tools'
      },
      {
        name: `🔌 MCP Servers (${connectedServers}/${config.mcpServers.length})`,
        value: 'mcp',
        short: 'MCP'
      },
      new inquirer.Separator(),
      {
        name: `⚙️  Settings`,
        value: 'settings',
        short: 'Settings'
      },
      {
        name: `📊 Status`,
        value: 'status',
        short: 'Status'
      },
      new inquirer.Separator(),
      {
        name: `❌ Exit`,
        value: 'exit',
        short: 'Exit'
      }
    ];

    const answer = await inquirer.prompt([
      {
        type: 'list',
        name: 'action',
        message: 'What would you like to do?',
        choices,
        pageSize: 10
      }
    ]);

    return answer.action;
  }

  private async handleMainMenuAction(action: string): Promise<void> {
    switch (action) {
      case 'agents':
        await this.showAgentsMenu();
        break;
      case 'tools':
        await this.showToolsMenu();
        break;
      case 'mcp':
        await this.showMCPMenu();
        break;
      case 'settings':
        await this.showSettingsMenu();
        break;
      case 'status':
        await this.showStatus();
        break;
    }
  }

  private async showAgentsMenu(): Promise<void> {
    const config = this.configManager.getConfig();
    
    const choices = [
      { name: '📋 List all agents', value: 'list' },
      { name: '➕ Create new agent', value: 'create' },
      ...(config.agents.length > 0 ? [
        { name: '🚀 Run an agent', value: 'run' },
        { name: '🗑️  Delete an agent', value: 'delete' }
      ] : []),
      new inquirer.Separator(),
      { name: '← Back to main menu', value: 'back' }
    ];

    const answer = await inquirer.prompt([
      {
        type: 'list',
        name: 'action',
        message: 'Agent Management:',
        choices
      }
    ]);

    switch (answer.action) {
      case 'list':
        await this.agentManager.listAgents();
        await this.pressEnterToContinue();
        break;
      case 'create':
        const createName = await this.promptForName('Enter agent name:');
        if (createName) {
          await this.agentManager.createAgent(createName);
        }
        await this.pressEnterToContinue();
        break;
      case 'run':
        const runName = await this.selectFromList(config.agents.map(a => a.name), 'Select agent to run:');
        if (runName) {
          await this.agentManager.runAgent(runName);
        }
        break;
      case 'delete':
        const deleteName = await this.selectFromList(config.agents.map(a => a.name), 'Select agent to delete:');
        if (deleteName) {
          await this.agentManager.deleteAgent(deleteName);
        }
        await this.pressEnterToContinue();
        break;
      case 'back':
        return;
    }

    if (answer.action !== 'back' && answer.action !== 'run') {
      await this.showAgentsMenu();
    }
  }

  private async showToolsMenu(): Promise<void> {
    const choices = [
      { name: '📋 List all tools', value: 'list' },
      { name: '➕ Register custom tool', value: 'register' },
      { name: '🗑️  Remove custom tool', value: 'remove' },
      new inquirer.Separator(),
      { name: '← Back to main menu', value: 'back' }
    ];

    const answer = await inquirer.prompt([
      {
        type: 'list',
        name: 'action',
        message: 'Tool Management:',
        choices
      }
    ]);

    switch (answer.action) {
      case 'list':
        await this.toolRegistry.listTools();
        await this.pressEnterToContinue();
        break;
      case 'register':
        const registerName = await this.promptForName('Enter tool name:');
        if (registerName) {
          await this.toolRegistry.registerTool(registerName);
        }
        await this.pressEnterToContinue();
        break;
      case 'remove':
        const config = this.configManager.getConfig();
        const customTools = config.tools.map(t => t.name);
        if (customTools.length === 0) {
          console.log(chalk.yellow('No custom tools to remove.'));
        } else {
          const removeName = await this.selectFromList(customTools, 'Select tool to remove:');
          if (removeName) {
            await this.toolRegistry.removeTool(removeName);
          }
        }
        await this.pressEnterToContinue();
        break;
      case 'back':
        return;
    }

    if (answer.action !== 'back') {
      await this.showToolsMenu();
    }
  }

  private async showMCPMenu(): Promise<void> {
    const config = this.configManager.getConfig();
    
    const choices = [
      { name: '📋 List all servers', value: 'list' },
      { name: '➕ Add new server', value: 'add' },
      ...(config.mcpServers.length > 0 ? [
        { name: '🔌 Connect to server', value: 'connect' },
        { name: '🗑️  Remove server', value: 'remove' }
      ] : []),
      new inquirer.Separator(),
      { name: '← Back to main menu', value: 'back' }
    ];

    const answer = await inquirer.prompt([
      {
        type: 'list',
        name: 'action',
        message: 'MCP Server Management:',
        choices
      }
    ]);

    switch (answer.action) {
      case 'list':
        await this.mcpManager.listServers();
        await this.pressEnterToContinue();
        break;
      case 'add':
        const addName = await this.promptForName('Enter server name:');
        if (addName) {
          await this.mcpManager.addServer(addName);
        }
        await this.pressEnterToContinue();
        break;
      case 'connect':
        const connectName = await this.selectFromList(
          config.mcpServers.filter(s => s.status !== 'connected').map(s => s.name),
          'Select server to connect:'
        );
        if (connectName) {
          await this.mcpManager.connectToServer(connectName);
        }
        await this.pressEnterToContinue();
        break;
      case 'remove':
        const removeName = await this.selectFromList(config.mcpServers.map(s => s.name), 'Select server to remove:');
        if (removeName) {
          await this.mcpManager.removeServer(removeName);
        }
        await this.pressEnterToContinue();
        break;
      case 'back':
        return;
    }

    if (answer.action !== 'back') {
      await this.showMCPMenu();
    }
  }

  private async showSettingsMenu(): Promise<void> {
    const config = this.configManager.getConfig();
    
    const choices = [
      {
        name: `Default Agent: ${config.settings.defaultAgent || 'None'}`,
        value: 'defaultAgent'
      },
      {
        name: `Auto-connect MCP: ${config.settings.autoConnect ? 'Enabled' : 'Disabled'}`,
        value: 'autoConnect'
      },
      {
        name: `Log Level: ${config.settings.logLevel}`,
        value: 'logLevel'
      },
      new inquirer.Separator(),
      { name: '← Back to main menu', value: 'back' }
    ];

    const answer = await inquirer.prompt([
      {
        type: 'list',
        name: 'setting',
        message: 'Settings:',
        choices
      }
    ]);

    switch (answer.setting) {
      case 'defaultAgent':
        const agentNames = ['None', ...config.agents.map(a => a.name)];
        const selectedAgent = await this.selectFromList(agentNames, 'Select default agent:');
        if (selectedAgent) {
          this.configManager.updateSettings({
            defaultAgent: selectedAgent === 'None' ? undefined : selectedAgent
          });
          console.log(chalk.green('Default agent updated!'));
        }
        break;
      case 'autoConnect':
        this.configManager.updateSettings({ autoConnect: !config.settings.autoConnect });
        console.log(chalk.green(`Auto-connect ${!config.settings.autoConnect ? 'enabled' : 'disabled'}!`));
        break;
      case 'logLevel':
        const logLevel = await this.selectFromList(['debug', 'info', 'warn', 'error'], 'Select log level:');
        if (logLevel) {
          this.configManager.updateSettings({ logLevel: logLevel as any });
          console.log(chalk.green('Log level updated!'));
        }
        break;
      case 'back':
        return;
    }

    if (answer.setting !== 'back') {
      await this.pressEnterToContinue();
      await this.showSettingsMenu();
    }
  }

  private async showStatus(): Promise<void> {
    const config = this.configManager.getConfig();
    const connectedServers = config.mcpServers.filter(s => s.status === 'connected');
    const errorServers = config.mcpServers.filter(s => s.status === 'error');
    
    console.log(chalk.blue.bold('\n📊 System Status'));
    console.log(chalk.gray('─'.repeat(30)));
    
    console.log(`${chalk.cyan('Agents:')} ${config.agents.length}`);
    console.log(`${chalk.cyan('Tools:')} ${this.toolRegistry.getAllTools().length}`);
    console.log(`${chalk.cyan('MCP Servers:')} ${config.mcpServers.length}`);
    console.log(`  ${chalk.green('Connected:')} ${connectedServers.length}`);
    console.log(`  ${chalk.red('Errors:')} ${errorServers.length}`);
    
    console.log(`\n${chalk.cyan('Settings:')}`);
    console.log(`  Default Agent: ${config.settings.defaultAgent || 'None'}`);
    console.log(`  Auto-connect: ${config.settings.autoConnect ? 'Enabled' : 'Disabled'}`);
    console.log(`  Log Level: ${config.settings.logLevel}`);
    
    if (connectedServers.length > 0) {
      console.log(`\n${chalk.cyan('Connected Servers:')}`);
      connectedServers.forEach(server => {
        console.log(`  • ${server.name} (${server.tools.length} tools)`);
      });
    }
    
    if (errorServers.length > 0) {
      console.log(`\n${chalk.red('Servers with Errors:')}`);
      errorServers.forEach(server => {
        console.log(`  • ${server.name}`);
      });
    }
    
    await this.pressEnterToContinue();
  }

  private async promptForName(message: string): Promise<string | null> {
    const answer = await inquirer.prompt([
      {
        type: 'input',
        name: 'name',
        message,
        validate: (input) => input.trim().length > 0 || 'Name is required'
      }
    ]);
    
    return answer.name || null;
  }

  private async selectFromList(choices: string[], message: string): Promise<string | null> {
    if (choices.length === 0) {
      console.log(chalk.yellow('No options available.'));
      return null;
    }

    const answer = await inquirer.prompt([
      {
        type: 'list',
        name: 'selection',
        message,
        choices: [...choices, new inquirer.Separator(), '← Cancel']
      }
    ]);

    return answer.selection === '← Cancel' ? null : answer.selection;
  }

  private async pressEnterToContinue(): Promise<void> {
    await inquirer.prompt([
      {
        type: 'input',
        name: 'continue',
        message: 'Press Enter to continue...',
        prefix: ''
      }
    ]);
  }
}