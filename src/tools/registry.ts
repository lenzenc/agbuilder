import chalk from 'chalk';
import inquirer from 'inquirer';
import ora from 'ora';
import { v4 as uuidv4 } from 'uuid';
import { ConfigManager } from '../config/manager';
import { Tool } from '../types';
import * as fs from 'fs';
import * as path from 'path';

export class ToolRegistry {
  private builtInTools: Map<string, Tool> = new Map();

  constructor(private configManager: ConfigManager) {
    this.initializeBuiltInTools();
  }

  private initializeBuiltInTools(): void {
    const builtInTools: Tool[] = [
      {
        id: 'file-read',
        name: 'File Read',
        description: 'Read content from files',
        category: 'file',
        handler: 'builtin:file-read',
        schema: {
          type: 'object',
          properties: {
            path: { type: 'string', description: 'Path to the file to read' }
          },
          required: ['path']
        }
      },
      {
        id: 'file-write',
        name: 'File Write',
        description: 'Write content to files',
        category: 'file',
        handler: 'builtin:file-write',
        schema: {
          type: 'object',
          properties: {
            path: { type: 'string', description: 'Path to the file to write' },
            content: { type: 'string', description: 'Content to write to the file' }
          },
          required: ['path', 'content']
        }
      },
      {
        id: 'bash-execute',
        name: 'Bash Execute',
        description: 'Execute bash commands',
        category: 'system',
        handler: 'builtin:bash-execute',
        schema: {
          type: 'object',
          properties: {
            command: { type: 'string', description: 'Bash command to execute' },
            timeout: { type: 'number', description: 'Timeout in milliseconds' }
          },
          required: ['command']
        }
      },
      {
        id: 'web-search',
        name: 'Web Search',
        description: 'Search the web for information',
        category: 'network',
        handler: 'builtin:web-search',
        schema: {
          type: 'object',
          properties: {
            query: { type: 'string', description: 'Search query' },
            maxResults: { type: 'number', description: 'Maximum number of results' }
          },
          required: ['query']
        }
      },
      {
        id: 'code-analyze',
        name: 'Code Analyze',
        description: 'Analyze code structure and patterns',
        category: 'ai',
        handler: 'builtin:code-analyze',
        schema: {
          type: 'object',
          properties: {
            code: { type: 'string', description: 'Code to analyze' },
            language: { type: 'string', description: 'Programming language' }
          },
          required: ['code']
        }
      }
    ];

    builtInTools.forEach(tool => {
      this.builtInTools.set(tool.id, tool);
    });
  }

  async listTools(): Promise<void> {
    const config = this.configManager.getConfig();
    const allTools = [...this.builtInTools.values(), ...config.tools];
    
    if (allTools.length === 0) {
      console.log(chalk.yellow('No tools available.'));
      return;
    }

    console.log(chalk.blue.bold('\nAvailable Tools:'));
    console.log(chalk.gray('─'.repeat(50)));

    const categories = ['file', 'network', 'system', 'ai', 'custom'];
    
    categories.forEach(category => {
      const categoryTools = allTools.filter(tool => tool.category === category);
      if (categoryTools.length === 0) return;

      console.log(chalk.cyan.bold(`\n${category.toUpperCase()} TOOLS:`));
      
      categoryTools.forEach(tool => {
        const isBuiltIn = this.builtInTools.has(tool.id);
        const badge = isBuiltIn ? chalk.green('[built-in]') : chalk.blue('[custom]');
        
        console.log(`  ${badge} ${chalk.bold(tool.name)}`);
        console.log(`    ${chalk.gray(tool.description)}`);
        console.log(`    ${chalk.yellow('ID:')} ${tool.id}`);
      });
    });
  }

  async registerTool(name: string): Promise<void> {
    console.log(chalk.blue(`Registering custom tool: ${name}`));
    
    const answers = await inquirer.prompt([
      {
        type: 'input',
        name: 'description',
        message: 'Tool description:',
        validate: (input) => input.length > 0 || 'Description is required'
      },
      {
        type: 'list',
        name: 'category',
        message: 'Tool category:',
        choices: [
          { name: 'File operations', value: 'file' },
          { name: 'Network operations', value: 'network' },
          { name: 'System operations', value: 'system' },
          { name: 'AI operations', value: 'ai' },
          { name: 'Custom', value: 'custom' }
        ]
      },
      {
        type: 'input',
        name: 'handler',
        message: 'Handler script path (or URL for remote tools):',
        validate: (input) => input.length > 0 || 'Handler is required'
      },
      {
        type: 'confirm',
        name: 'addSchema',
        message: 'Add parameter schema?',
        default: true
      }
    ]);

    let schema = {};
    
    if (answers.addSchema) {
      const schemaAnswers = await inquirer.prompt([
        {
          type: 'input',
          name: 'schemaJson',
          message: 'Enter JSON schema (or press Enter for basic schema):',
          default: JSON.stringify({
            type: 'object',
            properties: {
              input: { type: 'string', description: 'Tool input' }
            },
            required: ['input']
          }, null, 2)
        }
      ]);

      try {
        schema = JSON.parse(schemaAnswers.schemaJson);
      } catch (error) {
        console.warn(chalk.yellow('Invalid JSON schema, using basic schema'));
        schema = {
          type: 'object',
          properties: {
            input: { type: 'string', description: 'Tool input' }
          },
          required: ['input']
        };
      }
    }

    const tool: Tool = {
      id: `custom-${uuidv4()}`,
      name,
      description: answers.description,
      category: answers.category,
      handler: answers.handler,
      schema
    };

    const spinner = ora('Registering tool...').start();
    
    try {
      this.configManager.addTool(tool);
      
      if (answers.handler.startsWith('./') || answers.handler.startsWith('/')) {
        if (!fs.existsSync(answers.handler)) {
          spinner.warn(chalk.yellow(`Tool registered, but handler file not found: ${answers.handler}`));
        }
      }
      
      spinner.succeed(chalk.green(`Tool "${name}" registered successfully!`));
      
      console.log(chalk.gray('\nTool details:'));
      console.log(`  ID: ${tool.id}`);
      console.log(`  Category: ${tool.category}`);
      console.log(`  Handler: ${tool.handler}`);
    } catch (error) {
      spinner.fail(chalk.red(`Failed to register tool: ${error}`));
    }
  }

  async removeTool(name: string): Promise<void> {
    const config = this.configManager.getConfig();
    const tool = config.tools.find(t => t.name === name || t.id === name);
    
    if (!tool) {
      if (this.builtInTools.has(name) || Array.from(this.builtInTools.values()).some(t => t.name === name)) {
        console.error(chalk.red(`Error: Cannot remove built-in tool "${name}"`));
        return;
      }
      
      console.error(chalk.red(`Error: Tool "${name}" not found`));
      return;
    }

    const confirmation = await inquirer.prompt([
      {
        type: 'confirm',
        name: 'confirmed',
        message: `Are you sure you want to remove tool "${tool.name}"?`,
        default: false
      }
    ]);

    if (!confirmation.confirmed) {
      console.log(chalk.yellow('Removal cancelled.'));
      return;
    }

    const spinner = ora('Removing tool...').start();
    
    try {
      const newTools = config.tools.filter(t => t.id !== tool.id);
      const newConfig = { ...config, tools: newTools };
      
      newConfig.agents.forEach(agent => {
        agent.tools = agent.tools.filter(toolId => toolId !== tool.id);
      });

      const configManager = new ConfigManager();
      configManager.getConfig = () => newConfig;
      configManager.saveConfig();
      
      spinner.succeed(chalk.green(`Tool "${tool.name}" removed successfully!`));
    } catch (error) {
      spinner.fail(chalk.red(`Failed to remove tool: ${error}`));
    }
  }

  getTool(id: string): Tool | undefined {
    const builtIn = this.builtInTools.get(id);
    if (builtIn) return builtIn;

    const config = this.configManager.getConfig();
    return config.tools.find(t => t.id === id);
  }

  getAllTools(): Tool[] {
    const config = this.configManager.getConfig();
    return [...this.builtInTools.values(), ...config.tools];
  }

  async executeTool(toolId: string, params: any): Promise<any> {
    const tool = this.getTool(toolId);
    if (!tool) {
      throw new Error(`Tool not found: ${toolId}`);
    }

    console.log(chalk.blue(`Executing tool: ${tool.name}`));
    
    if (tool.handler.startsWith('builtin:')) {
      return await this.executeBuiltInTool(tool, params);
    } else {
      return await this.executeCustomTool(tool, params);
    }
  }

  private async executeBuiltInTool(tool: Tool, params: any): Promise<any> {
    const handlerType = tool.handler.replace('builtin:', '');
    
    switch (handlerType) {
      case 'file-read':
        if (!fs.existsSync(params.path)) {
          throw new Error(`File not found: ${params.path}`);
        }
        return { content: fs.readFileSync(params.path, 'utf8') };
      
      case 'file-write':
        fs.writeFileSync(params.path, params.content, 'utf8');
        return { success: true, message: `File written: ${params.path}` };
      
      case 'bash-execute':
        return { output: `[Simulated] Would execute: ${params.command}` };
      
      case 'web-search':
        return { results: [`[Simulated] Search results for: ${params.query}`] };
      
      case 'code-analyze':
        return { analysis: `[Simulated] Code analysis for ${params.language || 'unknown'} code` };
      
      default:
        throw new Error(`Unknown built-in tool handler: ${handlerType}`);
    }
  }

  private async executeCustomTool(tool: Tool, params: any): Promise<any> {
    return { result: `[Simulated] Custom tool execution: ${tool.name}`, params };
  }
}