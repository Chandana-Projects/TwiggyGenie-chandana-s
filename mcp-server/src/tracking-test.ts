import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { StdioClientTransport } from "@modelcontextprotocol/sdk/client/stdio.js";

async function main() {
  const transport = new StdioClientTransport({
    command: "npx",
    args: ["tsx", "src/index.ts"],
    cwd: process.cwd(),
  });

  const client = new Client({
    name: "twiggy-genie-tracking-test",
    version: "1.0.0",
  });

  try {
    await client.connect(transport);

    const result = await client.callTool({
      name: "track_order",
      arguments: {
        userId: "twiggy-test-001",
        orderId: "6b2e53b6b21b4996dd8e0ad0",
      },
    });

    console.log("\n========== TRACK ORDER ==========");
    console.log(JSON.stringify(result, null, 2));

    await client.close();
  } catch (error) {
    console.error("Tracking test failed:", error);
    await client.close();
    process.exitCode = 1;
  }
}

main();
