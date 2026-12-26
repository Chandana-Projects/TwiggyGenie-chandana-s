
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { StdioClientTransport } from "@modelcontextprotocol/sdk/client/stdio.js";

async function main() {
  const transport = new StdioClientTransport({
    command: "npx",
    args: ["tsx", "src/index.ts"],
    cwd: process.cwd(),
  });

  const client = new Client({
    name: "twiggy-cart-verification",
    version: "1.0.0",
  });

  try {
    await client.connect(transport);

    console.log("\n========== VERIFY CUSTOMER CARTS ==========");

    const result = await client.callTool({
      name: "view_cart",
      arguments: {
        userId: "twiggy-test-001",
      },
    });

    console.log(JSON.stringify(result, null, 2));

    await client.close();
  } catch (error) {
    console.error("Cart verification failed:", error);
    await client.close();
    process.exitCode = 1;
  }
}

main();
