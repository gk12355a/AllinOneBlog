import os
import json


def test_mcp_auth_and_tools_flow(client):
    os.environ["MCP_API_KEY"] = "test_mcp_key_123"
    headers = {"Authorization": "Bearer test_mcp_key_123"}

    # 1. Unauthorized without key
    res_unauth = client.post("/mcp", json={"jsonrpc": "2.0", "id": 1, "method": "tools/list"})
    assert res_unauth.status_code == 401

    # 2. Initialize
    res_init = client.post("/mcp", headers=headers, json={"jsonrpc": "2.0", "id": 1, "method": "initialize"})
    assert res_init.status_code == 200
    assert res_init.get_json()["result"]["serverInfo"]["name"] == "allinoneblog-mcp"

    # 3. Tools list
    res_list = client.post("/mcp", headers=headers, json={"jsonrpc": "2.0", "id": 2, "method": "tools/list"})
    assert res_list.status_code == 200
    tool_names = [t["name"] for t in res_list.get_json()["result"]["tools"]]
    assert "create_post" in tool_names
    assert "list_posts" in tool_names

    # 4. Create post via MCP
    res_create = client.post("/mcp", headers=headers, json={
        "jsonrpc": "2.0",
        "id": 3,
        "method": "tools/call",
        "params": {
            "name": "create_post",
            "arguments": {"title": "MCP Test Post", "content": "# Hello from MCP", "status": "published"}
        }
    })
    assert res_create.status_code == 200
    create_payload = json.loads(res_create.get_json()["result"]["content"][0]["text"])
    assert create_payload["slug"] == "mcp-test-post"

    # 5. Get blog stats via MCP
    res_stats = client.post("/mcp", headers=headers, json={
        "jsonrpc": "2.0",
        "id": 4,
        "method": "tools/call",
        "params": {"name": "get_blog_stats", "arguments": {}}
    })
    assert res_stats.status_code == 200
    stats_payload = json.loads(res_stats.get_json()["result"]["content"][0]["text"])
    assert stats_payload["total_posts"] >= 1
