// cli/src/templates/base-config.mjs
export const BASE_CONFIG_TEMPLATE = {
  "$schema": "https://json.schemastore.org/claude-code-settings.json",
  "alwaysThinkingEnabled": true,
  "autoMemoryEnabled": true,
  "enabledPlugins": {
    "claude-hud@claude-hud": true,
    "code-simplifier@claude-plugins-official": true,
    "context7@claude-plugins-official": true,
    "frontend-design@claude-plugins-official": true,
    "glm-plan-usage@zai-coding-plugins": true,
    "jdtls-lsp@claude-plugins-official": true,
    "php-lsp@claude-plugins-official": true,
    "playwright@claude-plugins-official": true,
    "superpowers@superpowers-marketplace": true,
    "typescript-lsp@claude-plugins-official": true,
    "ui-ux-pro-max@ui-ux-pro-max-skill": true
  },
  "env": {
    "CLAUDE_CODE_DISABLE_NONESSENTIAL_TRAFFIC": "1",
    "DISABLE_ERROR_REPORTING": "1",
    "DISABLE_TELEMETRY": "1",
    "MCP_TIMEOUT": "60000"
  },
  "hooks": {
    "Notification": [{
      "hooks": [{
        "type": "command",
        "command": "{{GNC_HOOK_NOTIFY}}"
      }]
    }],
    "Stop": [{
      "hooks": [{
        "type": "command",
        "command": "{{GNC_HOOK_NOTIFY}}"
      }]
    }],
    "UserPromptSubmit": [{
      "hooks": [{
        "type": "command",
        "command": "{{GNC_HOOK_DIALOGUE}}"
      }]
    }]
  },
  "includeCoAuthoredBy": false,
  "outputStyle": "engineer-professional",
  "permissions": {
    "allow": [
      "Bash", "BashOutput", "Edit", "Glob", "Grep", "KillShell",
      "NotebookEdit", "Read", "SlashCommand", "Task", "TodoWrite",
      "WebFetch", "WebSearch", "Write", "mcp__ide", "mcp__exa",
      "mcp__context7", "mcp__mcp-deepwiki", "mcp__Playwright",
      "mcp__spec-workflow", "mcp__open-websearch", "mcp__serena",
      "mcp__mastergo-magic-mcp", "mcp__chrome-devtools", "mcp__pencil"
    ],
    "deny": [
      "Bash(rm:*)", "Bash(wget:*)", "Bash(ssh:*)", "Bash(scp:*)",
      "Read(./.env)", "Read(./secrets/**)"
    ]
  },
  "statusLine": {
    "command": "{{GNC_HUD_COMMAND}}",
    "padding": 0,
    "type": "command"
  }
};
