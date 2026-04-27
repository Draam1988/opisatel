#!/bin/bash

set -e

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"

echo ""
echo "╔══════════════════════════════════════╗"
echo "║        Описатель — установщик        ║"
echo "╚══════════════════════════════════════╝"
echo ""
echo "Какой AI-редактор ты используешь?"
echo ""
echo "  1) Claude Code"
echo "  2) Cursor"
echo "  3) Codex / ChatGPT"
echo "  4) Windsurf"
echo "  5) Другой (покажу куда скопировать вручную)"
echo ""
read -p "Введи номер (1-5): " choice

TARGET_DIR="$(pwd)"

case "$choice" in
  1)
    DEST="$TARGET_DIR/CLAUDE.md"
    SOURCE="$SCRIPT_DIR/CLAUDE.md"
    EDITOR_NAME="Claude Code"
    ;;
  2)
    DEST="$TARGET_DIR/.cursor/rules/opisatel.mdc"
    SOURCE="$SCRIPT_DIR/cursor-rules.mdc"
    EDITOR_NAME="Cursor"
    mkdir -p "$TARGET_DIR/.cursor/rules"
    ;;
  3)
    DEST="$TARGET_DIR/AGENTS.md"
    SOURCE="$SCRIPT_DIR/AGENTS.md"
    EDITOR_NAME="Codex / ChatGPT"
    ;;
  4)
    DEST="$TARGET_DIR/.windsurfrules"
    SOURCE="$SCRIPT_DIR/windsurfrules.md"
    EDITOR_NAME="Windsurf"
    ;;
  5)
    echo ""
    echo "Скопируй нужный файл вручную:"
    echo ""
    echo "  Claude Code  →  скопируй skill/CLAUDE.md в корень проекта как CLAUDE.md"
    echo "  Cursor       →  скопируй skill/cursor-rules.mdc в .cursor/rules/"
    echo "  Codex        →  скопируй skill/AGENTS.md в корень проекта как AGENTS.md"
    echo "  Windsurf     →  скопируй skill/windsurfrules.md в корень как .windsurfrules"
    echo ""
    exit 0
    ;;
  *)
    echo "Неверный выбор. Запусти скрипт снова."
    exit 1
    ;;
esac

if [ ! -f "$SOURCE" ]; then
  echo "Ошибка: файл $SOURCE не найден."
  echo "Убедись что запускаешь скрипт из папки skill/ или из корня репозитория описателя."
  exit 1
fi

if [ -f "$DEST" ]; then
  echo ""
  read -p "Файл $DEST уже существует. Перезаписать? (y/n): " overwrite
  if [ "$overwrite" != "y" ] && [ "$overwrite" != "Y" ]; then
    echo "Отменено."
    exit 0
  fi
fi

cp "$SOURCE" "$DEST"

echo ""
echo "✅ Готово! Скилл установлен для $EDITOR_NAME"
echo ""
echo "Теперь при каждом коммите $EDITOR_NAME будет:"
echo "  • анализировать значимость изменений"
echo "  • предлагать добавить контекст для блога"
echo "  • вести devlog.md в корне проекта"
echo ""
echo "Файл devlog.md появится после первого значимого коммита."
echo ""
echo "💡 Совет: добавь devlog.md в отслеживание git, чтобы система"
echo "   автоматически забирала его для генерации постов."
echo ""
