import * as fs from 'fs';
import * as path from 'path';
import * as os from 'os';
import * as yaml from 'yaml';
import { AppConfig, Agent, Tool, MCPServer } from '../types';

export class ConfigManager {
  private configPath: string;
  private config: AppConfig;

  constructor() {
    this.configPath = path.join(os.homedir(), '.agbuilder', 'config.yaml');
    this.ensureConfigDir();
    this.config = this.loadConfig();
  }

  private ensureConfigDir(): void {
    const configDir = path.dirname(this.configPath);
    if (!fs.existsSync(configDir)) {
      fs.mkdirSync(configDir, { recursive: true });
    }
  }

  private loadConfig(): AppConfig {
    if (!fs.existsSync(this.configPath)) {
      return this.createDefaultConfig();
    }

    try {
      const content = fs.readFileSync(this.configPath, 'utf8');
      const config = yaml.parse(content) as AppConfig;
      return this.validateConfig(config);
    } catch (error) {
      console.warn(`Failed to load config: ${error}. Using default config.`);
      return this.createDefaultConfig();
    }
  }

  private createDefaultConfig(): AppConfig {
    return {
      agents: [],
      tools: [],
      mcpServers: [],
      settings: {
        autoConnect: true,
        logLevel: 'info'
      }
    };
  }

  private validateConfig(config: any): AppConfig {
    const defaultConfig = this.createDefaultConfig();
    
    return {
      agents: Array.isArray(config.agents) ? config.agents : defaultConfig.agents,
      tools: Array.isArray(config.tools) ? config.tools : defaultConfig.tools,
      mcpServers: Array.isArray(config.mcpServers) ? config.mcpServers : defaultConfig.mcpServers,
      settings: {
        ...defaultConfig.settings,
        ...(config.settings || {})
      }
    };
  }

  public getConfig(): AppConfig {
    return { ...this.config };
  }

  public saveConfig(): void {
    try {
      const content = yaml.stringify(this.config);
      fs.writeFileSync(this.configPath, content, 'utf8');
    } catch (error) {
      throw new Error(`Failed to save config: ${error}`);
    }
  }

  public addAgent(agent: Agent): void {
    const existingIndex = this.config.agents.findIndex(a => a.id === agent.id);
    if (existingIndex >= 0) {
      this.config.agents[existingIndex] = agent;
    } else {
      this.config.agents.push(agent);
    }
    this.saveConfig();
  }

  public removeAgent(agentId: string): boolean {
    const initialLength = this.config.agents.length;
    this.config.agents = this.config.agents.filter(a => a.id !== agentId);
    if (this.config.agents.length < initialLength) {
      this.saveConfig();
      return true;
    }
    return false;
  }

  public addTool(tool: Tool): void {
    const existingIndex = this.config.tools.findIndex(t => t.id === tool.id);
    if (existingIndex >= 0) {
      this.config.tools[existingIndex] = tool;
    } else {
      this.config.tools.push(tool);
    }
    this.saveConfig();
  }

  public addMCPServer(server: MCPServer): void {
    const existingIndex = this.config.mcpServers.findIndex(s => s.id === server.id);
    if (existingIndex >= 0) {
      this.config.mcpServers[existingIndex] = server;
    } else {
      this.config.mcpServers.push(server);
    }
    this.saveConfig();
  }

  public updateSettings(settings: Partial<AppConfig['settings']>): void {
    this.config.settings = { ...this.config.settings, ...settings };
    this.saveConfig();
  }
}