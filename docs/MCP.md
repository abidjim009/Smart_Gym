# MCP Connection — Smart Gym

**Model Context Protocol (MCP)** lets AI assistants (Claude Desktop, Claude Code, etc.) call tools and read data from your project in a controlled way.

> **Status:** Smart Gym does **not** currently ship an MCP server. This guide explains (A) how to connect developer MCP servers to help build the project and (B) how to add an optional Smart Gym MCP server later.

## A. Useful MCP Servers While Developing
| Purpose | Server type | Notes |
|---|---|---|
| Browse/edit code | Filesystem MCP | Limit to your project directory |
| Repo, issues, PRs | GitHub MCP | Repo `abidjim009/Smart_Gym` |
| Inspect database | MySQL MCP | Use a **read-only** DB user on a dev database |

Example config (Claude Desktop `claude_desktop_config.json`):
```json
{
  "mcpServers": {
    "smart-gym-files": {
      "command": "npx",
      "args": ["-y", "@modelcontextprotocol/server-filesystem", "D:/smart-gym"]
    }
  }
}
```
Claude Code: `claude mcp add smart-gym-files -- npx -y @modelcontextprotocol/server-filesystem D:/smart-gym`

## B. Optional Smart Gym MCP Server
A small Node process that wraps the existing REST API, so an assistant can answer "what's my workout today?" with user consent.

### Proposed tools (read-only first)
| Tool | Maps to |
|---|---|
| `list_exercises` | `GET /api/exercises` |
| `get_today` | `GET /api/today` |
| `get_progress` | `GET /api/me/progress` |
| `get_current_plan` | `GET /api/plans/current` |

Avoid exposing write/delete tools (`DELETE /api/me`, uploads) and prescription data.

### Skeleton (`mcp/server.js`)
```js
import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import { z } from "zod";

const API = process.env.SMART_GYM_API ?? "http://localhost:4000";
const TOKEN = process.env.SMART_GYM_TOKEN;

async function call(path) {
  const res = await fetch(`${API}${path}`, {
    headers: { Authorization: `Bearer ${TOKEN}` },
  });
  if (!res.ok) throw new Error(`API ${res.status}`);
  return res.json();
}

const server = new McpServer({ name: "smart-gym", version: "0.1.0" });

server.tool(
  "list_exercises",
  { equipment: z.string().optional() },
  async ({ equipment }) => {
    const q = equipment ? `?equipment=${encodeURIComponent(equipment)}` : "";
    const data = await call(`/api/exercises${q}`);
    return { content: [{ type: "text", text: JSON.stringify(data) }] };
  }
);

server.tool("get_today", {}, async () => {
  const data = await call("/api/today");
  return { content: [{ type: "text", text: JSON.stringify(data) }] };
});

await server.connect(new StdioServerTransport());
```
Install: `npm install @modelcontextprotocol/sdk zod` (in a separate `mcp/` folder is cleanest).

### Client config
```json
{
  "mcpServers": {
    "smart-gym": {
      "command": "node",
      "args": ["D:/smart-gym/mcp/server.js"],
      "env": {
        "SMART_GYM_API": "http://localhost:4000",
        "SMART_GYM_TOKEN": "<user JWT>"
      }
    }
  }
}
```

## C. Security Rules for MCP
- Scope to the logged-in user's own data only; the token comes from the user.
- Read-only tools by default; require explicit confirmation for any write.
- Never expose prescription files, password reset, export or delete operations.
- Treat tool output as data, not instructions.
- Keep tokens in env vars, never in committed config.

## D. Testing
Use the MCP Inspector: `npx @modelcontextprotocol/inspector node mcp/server.js`, call each tool, and confirm unauthorized tokens return errors.
