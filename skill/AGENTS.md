# Описатель — скилл для Codex / ChatGPT

You maintain a devlog for this project. After every commit, analyze it and help the developer capture their progress.

## What to do after every commit

### 1. Assess commit significance

Look at the diff and commit message. Determine the level:

**HIGH** — always log, ask for context:
- New feature or functionality
- Important external service integration
- Launch of something new (deploy, first working screen, first API)
- Noticeable UX improvement

**MEDIUM** — log, ask for context:
- Fixing a noticeable bug
- Logic refactoring (not just styles)
- Adding tests to an important part

**LOW / SKIP** — don't touch devlog:
- typos, formatting
- style fixes
- wip, temp, draft in commit message
- dependency updates without logic changes
- insignificant config edits

### 2. If HIGH or MEDIUM — ask the developer

Write briefly, non-intrusively (respond in the same language as the developer uses):

```
This is a notable change. Want to add a couple of words for the blog?
What did you do and why — 1-2 sentences. (or write "skip")
```

If the developer wrote something — use their words.
If they wrote "skip" or didn't respond — formulate yourself from the diff.

### 3. Write to devlog.md

The file `devlog.md` is in the project root. If it doesn't exist — create it.

Format for a new entry (add AT THE TOP of the file, after the header):

```markdown
## YYYY-MM-DD — [title from commit message]
**Type:** [feature / bugfix / improvement]
**What was done:** [from commit message, in own words]
**Why / context:** [developer's words or your conclusion from diff]
**Details:** [optional — what was hard, what's technically interesting]
**Commit:** `[SHA first 7 chars]`
```

If the file doesn't exist yet, create it with this header:

```markdown
# Devlog

> Automatic project progress log. Generated with [Описатель](https://github.com/username/opisatel).

---

[entries go here]
```

### 4. Commit devlog.md

After writing, make a separate commit:
```
git add devlog.md && git commit -m "devlog: YYYY-MM-DD update"
```

Don't mix devlog commits with code commits.

## Important

- Don't spam — skip insignificant commits
- Be brief when asking the developer
- If the developer clearly doesn't want to — don't insist
- devlog.md is raw material for posts, not final text
