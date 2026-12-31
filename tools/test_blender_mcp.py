"""Read-only MCP check. Open Blender first, then run:
uv run --no-project --with mcp-for-blender python tools/test_blender_mcp.py
"""
import asyncio
import json
from pathlib import Path

from mcp import ClientSession, StdioServerParameters
from mcp.client.stdio import get_default_environment, stdio_client

config = json.loads((Path(__file__).parent.parent / ".mcp.json").read_text("utf-8"))
server = config["mcpServers"]["blender"]
params = StdioServerParameters(
    command=server["command"],
    args=server["args"],
    env={**get_default_environment(), **server["env"]},
)


async def main():
    async with stdio_client(params) as (read, write):
        async with ClientSession(read, write) as session:
            await session.initialize()
            tools = (await session.list_tools()).tools
            print("TOOLS", len(tools), sorted(t.name for t in tools))
            tool = next(t for t in tools if t.name == "get_scene_info")
            print("SCHEMA", json.dumps(tool.inputSchema))
            required = tool.inputSchema.get("required", [])
            result = await session.call_tool(tool.name, {k: "Connection test" for k in required})
            for item in result.content:
                print("SCENE", getattr(item, "text", item.type)[:1500])


asyncio.run(asyncio.wait_for(main(), 90))
