export interface Agent {
  id: string;
  name: string;
  description: string;
  tools: string[];
  config: Record<string, any>;
  created: Date;
  lastUsed?: Date;
}

export interface Tool {
  id: string;
  name: string;
  description: string;
  schema: any;
  handler: string;
  category: 'file' | 'network' | 'system' | 'ai' | 'custom';
}

export interface MCPServer {
  id: string;
  name: string;
  url: string;
  status: 'connected' | 'disconnected' | 'error';
  tools: Tool[];
  config: Record<string, any>;
}

export interface AppConfig {
  agents: Agent[];
  tools: Tool[];
  mcpServers: MCPServer[];
  settings: {
    defaultAgent?: string;
    autoConnect: boolean;
    logLevel: 'debug' | 'info' | 'warn' | 'error';
  };
}

export interface CommandContext {
  agent?: Agent;
  config: AppConfig;
  workingDirectory: string;
}