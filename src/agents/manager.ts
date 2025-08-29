import chalk from 'chalk';
import inquirer from 'inquirer';
import ora from 'ora';
import { v4 as uuidv4 } from 'uuid';
import { ConfigManager } from '../config/manager';
import { Agent } from '../types';

export class AgentManager {
  constructor(private configManager: ConfigManager) {}

  async listAgents(): Promise<void> {
    const config = this.configManager.getConfig();
    
    if (config.agents.length === 0) {
      console.log(chalk.yellow('No agents configured yet.'));
      console.log(chalk.gray('Create your first agent with: ') + chalk.cyan('agbuilder agent create <name>'));
      return;
    }

    console.log(chalk.blue.bold('\nConfigured Agents:'));
    console.log(chalk.gray('─'.repeat(50)));
    
    config.agents.forEach((agent, index) => {
      const status = agent.lastUsed 
        ? chalk.green('●') 
        : chalk.gray('○');
      
      console.log(`${status} ${chalk.bold(agent.name)}`);
      console.log(`   ${chalk.gray(agent.description)}`);
      console.log(`   ${chalk.cyan('Tools:')} ${agent.tools.join(', ') || 'none'}`);
      console.log(`   ${chalk.gray('Created:')} ${agent.created.toLocaleDateString()}`);
      if (agent.lastUsed) {
        console.log(`   ${chalk.gray('Last used:')} ${agent.lastUsed.toLocaleDateString()}`);
      }
      
      if (index < config.agents.length - 1) {
        console.log('');
      }
    });
  }

  async createAgent(name: string): Promise<void> {
    const config = this.configManager.getConfig();
    
    if (config.agents.find(a => a.name === name)) {
      console.error(chalk.red(`Error: Agent "${name}" already exists`));
      return;
    }

    console.log(chalk.blue(`Creating agent: ${name}`));
    
    const answers = await inquirer.prompt([
      {
        type: 'input',
        name: 'description',
        message: 'Agent description:',
        default: `AI agent for ${name} tasks`
      },
      {
        type: 'checkbox',
        name: 'tools',
        message: 'Select available tools:',
        choices: [
          { name: 'file-read', value: 'file-read' },
          { name: 'file-write', value: 'file-write' },
          { name: 'bash-execute', value: 'bash-execute' },
          { name: 'web-search', value: 'web-search' },
          { name: 'code-analyze', value: 'code-analyze' }
        ]
      },
      {
        type: 'input',
        name: 'systemPrompt',
        message: 'System prompt (optional):',
        default: ''
      }
    ]);

    const agent: Agent = {
      id: uuidv4(),
      name,
      description: answers.description,
      tools: answers.tools,
      config: {
        systemPrompt: answers.systemPrompt
      },
      created: new Date()
    };

    const spinner = ora('Creating agent...').start();
    
    try {
      this.configManager.addAgent(agent);
      spinner.succeed(chalk.green(`Agent "${name}" created successfully!`));
      
      console.log(chalk.gray('\nAgent details:'));
      console.log(`  ID: ${agent.id}`);
      console.log(`  Tools: ${agent.tools.join(', ') || 'none'}`);
      console.log(`\nUse ${chalk.cyan(`agbuilder agent run ${name}`)} to start using this agent.`);
    } catch (error) {
      spinner.fail(chalk.red(`Failed to create agent: ${error}`));
    }
  }

  async deleteAgent(name: string): Promise<void> {
    const config = this.configManager.getConfig();
    const agent = config.agents.find(a => a.name === name);
    
    if (!agent) {
      console.error(chalk.red(`Error: Agent "${name}" not found`));
      return;
    }

    const confirmation = await inquirer.prompt([
      {
        type: 'confirm',
        name: 'confirmed',
        message: `Are you sure you want to delete agent "${name}"?`,
        default: false
      }
    ]);

    if (!confirmation.confirmed) {
      console.log(chalk.yellow('Deletion cancelled.'));
      return;
    }

    const spinner = ora('Deleting agent...').start();
    
    try {
      const success = this.configManager.removeAgent(agent.id);
      if (success) {
        spinner.succeed(chalk.green(`Agent "${name}" deleted successfully!`));
      } else {
        spinner.fail(chalk.red(`Failed to delete agent "${name}"`));
      }
    } catch (error) {
      spinner.fail(chalk.red(`Failed to delete agent: ${error}`));
    }
  }

  async runAgent(name: string): Promise<void> {
    const config = this.configManager.getConfig();
    const agent = config.agents.find(a => a.name === name);
    
    if (!agent) {
      console.error(chalk.red(`Error: Agent "${name}" not found`));
      console.log(chalk.gray('Available agents:'));
      config.agents.forEach(a => console.log(`  • ${a.name}`));
      return;
    }

    console.log(chalk.blue.bold(`Starting agent: ${agent.name}`));
    console.log(chalk.gray(`Description: ${agent.description}`));
    console.log(chalk.gray(`Tools: ${agent.tools.join(', ') || 'none'}`));
    console.log('');

    agent.lastUsed = new Date();
    this.configManager.addAgent(agent);

    const conversation = [];
    
    while (true) {
      const { input } = await inquirer.prompt([
        {
          type: 'input',
          name: 'input',
          message: chalk.blue(`${agent.name}>`),
          prefix: ''
        }
      ]);

      if (input.toLowerCase() === '/exit' || input.toLowerCase() === '/quit') {
        console.log(chalk.yellow('Goodbye!'));
        break;
      }

      if (input.toLowerCase() === '/help') {
        this.showAgentHelp();
        continue;
      }

      if (input.toLowerCase() === '/tools') {
        console.log(chalk.cyan('Available tools:'));
        agent.tools.forEach(tool => console.log(`  • ${tool}`));
        continue;
      }

      if (input.trim() === '') {
        continue;
      }

      conversation.push({ role: 'user', content: input });

      const spinner = ora('Thinking...').start();
      
      await new Promise(resolve => setTimeout(resolve, 1000));
      
      spinner.succeed();
      console.log(chalk.gray(`[${agent.name}] This is a simulation. In a real implementation, this would:`));
      console.log(chalk.gray(`  • Process your input: "${input}"`));
      console.log(chalk.gray(`  • Use available tools: ${agent.tools.join(', ')}`));
      console.log(chalk.gray(`  • Generate and execute a response`));
      console.log('');
    }
  }

  private showAgentHelp(): void {
    console.log(chalk.cyan('Agent Commands:'));
    console.log('  /help     - Show this help message');
    console.log('  /tools    - List available tools');
    console.log('  /exit     - Exit the agent conversation');
    console.log('  /quit     - Exit the agent conversation');
    console.log('');
  }

  getAgent(id: string): Agent | undefined {
    const config = this.configManager.getConfig();
    return config.agents.find(a => a.id === id);
  }

  getAgentByName(name: string): Agent | undefined {
    const config = this.configManager.getConfig();
    return config.agents.find(a => a.name === name);
  }
}