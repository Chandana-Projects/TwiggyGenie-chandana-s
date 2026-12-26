
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { StreamableHTTPClientTransport } from "@modelcontextprotocol/sdk/client/streamableHttp.js";

const MCP_SERVER_URL =
  process.env.MCP_SERVER_URL || "http://localhost:3001/mcp";

async function connectMCP(token: string) {
  if (!token) {
    throw new Error("Authentication token is required.");
  }

  const transport = new StreamableHTTPClientTransport(
    new URL(MCP_SERVER_URL),
    {
      requestInit: {
        headers: {
          Authorization: `Bearer ${token}`,
        },
      },
    }
  );

  const client = new Client({
    name: "twiggygenie-commerce-api",
    version: "1.0.0",
  });

  try {
    await client.connect(transport);
    return { client, transport };
  } catch (error) {
    await transport.close().catch(() => {});
    throw error;
  }
}

export async function listMCPTools(token: string) {
  const { client } = await connectMCP(token);

  try {
    return await client.listTools();
  } finally {
    await client.close().catch(() => {});
  }
}

export async function callMCPTool(
  token: string,
  toolName: string,
  args: Record<string, unknown> = {}
) {
  const { client } = await connectMCP(token);

  try {
    return await client.callTool({
      name: toolName,
      arguments: args,
    });
  } finally {
    await client.close().catch(() => {});
  }
}
