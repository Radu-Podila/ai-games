"""Enable the MCP for Blender add-on in the current user's Blender preferences."""
import addon_utils
import bpy

module = addon_utils.enable("blender_mcp", default_set=True, persistent=True)
if module is None:
    raise RuntimeError("The blender_mcp add-on could not be enabled")
bpy.ops.wm.save_userpref()
print("ADDON_ENABLED", module.__file__)
