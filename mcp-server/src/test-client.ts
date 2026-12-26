
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { StdioClientTransport } from "@modelcontextprotocol/sdk/client/stdio.js";

async function main() {
  const transport = new StdioClientTransport({
    command: "npx",
    args: ["tsx", "src/index.ts"],
    cwd: process.cwd(),
  });

  const client = new Client({
    name: "twiggy-genie-checkout-test",
    version: "1.0.0",
  });

  try {
    await client.connect(transport);
    console.log("\nConnected to TwiggyGenie MCP server!");

    // 1. Verify available tools
    const tools = await client.listTools();
    console.log(`\nAvailable tools: ${tools.tools.length}`);

    // 2. Add one Egg Biryani to Royal Corner 4
    console.log("\n========== ADD EGG BIRYANI ==========");

    const addResult = await client.callTool({
      name: "add_to_cart",
      arguments: {
        userId: "twiggy-test-001",
        menuItemId: "6b2d081e4e6570107d230a17",
        quantity: 1,
      },
    });

    console.log(JSON.stringify(addResult, null, 2));

    // 3. View both restaurant carts
    console.log("\n========== VERIFY CARTS ==========");

    const cartResult = await client.callTool({
      name: "view_cart",
      arguments: {
        userId: "twiggy-test-001",
      },
    });

    console.log(JSON.stringify(cartResult, null, 2));

    console.log("\n========== CHECKOUT PREPARATION COMPLETED ==========");
    console.log("No order was placed.");
    console.log("No cart items were removed.");

    await client.close();
  } catch (error) {
    console.error("\nTest failed:", error);
    await client.close();
    process.exitCode = 1;
  }
}

main();
