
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

    console.log("\n========== PLACE TEST ORDER ==========");

    const result = await client.callTool({
      name: "place_order",
      arguments: {
        userId: "twiggy-test-001",
        restaurantId: "6b2d081e4e6570107d230956",
        paymentMethod: "COD",
        deliveryAddress: {
          fullName: "Twiggy Test User",
          phone: "9999999999",
          street: "Test Street 1",
          area: "Demo Area",
          city: "Hyderabad",
          state: "Telangana",
          pincode: "500001",
          landmark: "Near Demo Park",
        },
      },
    });

    console.log(JSON.stringify(result, null, 2));

    console.log("\n========== CHECKOUT TEST FINISHED ==========");

    await client.close();
  } catch (error) {
    console.error("\nCheckout test failed:", error);
    await client.close();
    process.exitCode = 1;
  }
}

main();
