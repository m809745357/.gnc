#!/bin/bash
# GNC 配置管理脚本
# 用法: gnc [配置名称]
# 示例: gnc glm, gnc glm-pro, gnc default

set -euo pipefail

# 配置目录
GNC_CONFIG_DIR="$HOME/.gnc"
GNC_CONFIGS_DIR="$GNC_CONFIG_DIR/configs"
GNC_DEFAULT_FILE="$GNC_CONFIG_DIR/default"

# 默认配置
DEFAULT_CONFIG="glm"

# 获取默认配置
get_default_config() {
    if [[ -f "$GNC_DEFAULT_FILE" ]]; then
        cat "$GNC_DEFAULT_FILE" | tr -d '[:space:]'
    else
        echo "$DEFAULT_CONFIG"
    fi
}

# 设置默认配置
set_default_config() {
    local config_name="$1"
    local config_file="$GNC_CONFIGS_DIR/${config_name}.json"

    # 检查配置是否存在
    if [[ ! -f "$config_file" ]]; then
        echo "❌ 配置不存在: $config_name"
        return 1
    fi

    # 设置默认配置
    echo "$config_name" > "$GNC_DEFAULT_FILE"

    echo "✅ 默认配置已设置为: $config_name"
    return 0
}

# 显示帮助信息
show_help() {
    local current_default
    current_default=$(get_default_config)

    cat << EOF
🔧 GNC 配置管理工具

用法: gnc [配置名称|命令]

配置名称:
  glm          使用 GLM 配置
  glm-pro      使用 GLM-Pro 配置
  default      使用默认 Claude 配置
  ...

命令:
  list         列出所有可用配置
  use <配置>   设置默认配置
  web          启动 Web 管理后台
  web --port <端口>  指定端口启动 Web 管理后台
  register     注册 GNC 协议（仅 Windows）
  unregister   注销 GNC 协议（仅 Windows）
  help         显示此帮助信息

示例:
  gnc glm-pro          使用 GLM-Pro 配置启动 Claude
  gnc list             列出所有可用配置
  gnc use glm-pro      设置 glm-pro 为默认配置
  gnc                  使用默认配置 (当前: $current_default) 启动 Claude

EOF
}

# 注册协议
register_protocol() {
    # 检查是否为 Windows
    if [[ "$OSTYPE" != "msys" && "$OSTYPE" != "win32" ]]; then
        echo "❌ 协议注册功能仅在 Windows 上可用"
        return 1
    fi

    # 提示用户在 PowerShell 中执行
    echo "⚠️  请在 PowerShell 中运行以下命令："
    echo ""
    echo "   & \"$USERPROFILE\\.gnc\\gnc.ps1\" register"
    echo ""
}

# 注销协议
unregister_protocol() {
    # 检查是否为 Windows
    if [[ "$OSTYPE" != "msys" && "$OSTYPE" != "win32" ]]; then
        echo "❌ 协议注册功能仅在 Windows 上可用"
        return 1
    fi

    echo "⚠️  请在 PowerShell 中运行以下命令："
    echo ""
    echo "   & \"$USERPROFILE\\.gnc\\gnc.ps1\" unregister"
    echo ""
}

# 列出所有可用配置
list_configs() {
    local current_default
    current_default=$(get_default_config)

    echo "📋 可用配置列表:"
    echo ""

    if [[ ! -d "$GNC_CONFIGS_DIR" ]]; then
        echo "❌ 配置目录不存在: $GNC_CONFIGS_DIR"
        return 1
    fi

    # 检查是否有配置文件
    if ! ls "$GNC_CONFIGS_DIR"/*.json &>/dev/null; then
        echo "   (没有找到配置文件)"
        return 0
    fi

    for config_file in "$GNC_CONFIGS_DIR"/*.json; do
        if [[ -f "$config_file" ]]; then
            config_name=$(basename "$config_file" .json)
            is_default=""

            if [[ "$config_name" == "$current_default" ]]; then
                is_default=" ⭐ (默认)"
            fi

            # 尝试读取模型信息
            if command -v jq &>/dev/null; then
                model=$(jq -r '.model // "unknown"' "$config_file" 2>/dev/null || echo "unknown")
                printf "   \e[32m%s\e[0m\e[33m%s\e[0m -> \e[36m%s\e[0m\n" "$config_name" "$is_default" "$model"
            else
                printf "   \e[32m%s\e[0m\e[33m%s\e[0m\n" "$config_name" "$is_default"
            fi
        fi
    done

    echo ""
}

# 启动 Web 管理后台
start_web() {
    local server_dir="$GNC_CONFIG_DIR/web/server"
    local web_port="${2:-3000}"

    if [[ ! -d "$server_dir" ]]; then
        echo "❌ Web 后端目录不存在: $server_dir"
        echo "   请先安装 Web 后端依赖"
        return 1
    fi

    # 检查依赖
    if ! command -v node &>/dev/null; then
        echo "❌ 未找到 Node.js，请先安装 Node.js"
        return 1
    fi

    # 检查前端是否已构建
    if [[ ! -d "$GNC_CONFIG_DIR/web/client/dist" ]]; then
        echo "⚠️  前端尚未构建，正在构建..."
        (cd "$GNC_CONFIG_DIR/web/client" && npm run build) || {
            echo "❌ 前端构建失败"
            return 1
        }
    fi

    # 启动服务器
    echo "🚀 启动 GNC Web 管理后台 (端口: $web_port)..."
    cd "$server_dir"
    PORT="$web_port" npm start || {
        echo "❌ 启动失败"
        return 1
    }
}

# 主函数
main() {
    local command="${1:-}"

    # 处理空参数，使用默认配置
    if [[ -z "$command" ]]; then
        command=$(get_default_config)
    fi

    # 处理 list 命令
    if [[ "$command" == "list" || "$command" == "ls" ]]; then
        list_configs
        exit 0
    fi

    # 处理 web 命令
    if [[ "$command" == "web" ]]; then
        # 支持 --port 8088 和 --port=8088 两种格式
        local port="3000"
        local arg="${2:-}"
        if [[ "$arg" == "--port="* ]]; then
            port="${arg#--port=}"
        elif [[ "$arg" == "--port" ]] && [[ -n "${3:-}" ]]; then
            port="$3"
        fi
        start_web "$command" "$port"
        exit $?
    fi

    # 处理 use 命令
    if [[ "$command" == "use" ]]; then
        if [[ $# -lt 2 ]]; then
            echo "❌ 请指定要设置为默认的配置名称"
            echo ""
            echo "用法: gnc use <配置名>"
            echo "示例: gnc use glm-pro"
            exit 1
        fi

        if set_default_config "$2"; then
            exit 0
        else
            exit 1
        fi
    fi

    # 处理帮助命令
    if [[ "$command" == "help" || "$command" == "--help" || "$command" == "-h" ]]; then
        show_help
        exit 0
    fi

    # 处理 register 命令
    if [[ "$command" == "register" ]]; then
        register_protocol
        exit $?
    fi

    # 处理 unregister 命令
    if [[ "$command" == "unregister" ]]; then
        unregister_protocol
        exit $?
    fi

    # 构建配置文件路径
    local config_file="$GNC_CONFIGS_DIR/${command}.json"

    # 检查配置是否存在
    if [[ ! -f "$config_file" ]]; then
        echo "❌ 配置不存在: $command"
        echo "   配置文件: $config_file"
        echo ""
        echo "使用 'gnc list' 查看可用配置"
        exit 1
    fi

    # 启动 Claude
    claude --settings "$config_file" "${@:2}"
}

main "$@"
