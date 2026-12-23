# Gitflow 分支规范（Agent 与开发者共同遵守）

## 1. 分支模型

```
main  ──────●─────────────●──────────────●── （仅接受 PR 合并，受保护）
            │             │
dev   ──────┼──●──●──●────┼──●──●────────●── （集成分支）
            │  │  │  │    │  │
feature/docs     │  │  │    │  └─ feature/docker
feature/backend-init ─  │  └───── feature/conversation-model
feature/auth            └──────── feature/chat-streaming / feature/frontend
```

- **main（主分支）**：生产代码。**禁止直接修改、提交、推送**，仅通过 PR 合并更新。
- **dev（开发分支）**：集成分支，所有功能完成后合并到此分支。
- **feature/\***：功能分支，**必须从 dev 切出**，完成后通过 `git merge --no-ff` 合并回 dev。

## 2. 强制规则

1. 任何 task 的开发，第一步必须是 `git checkout dev && git checkout -b feature/<task-name>`。
2. feature 分支上的每个原子提交信息格式：`feat(模块): 描述` / `fix(模块): 描述` / `docs: 描述`。
3. feature 开发完毕：切回 dev → `git merge --no-ff feature/xxx` → 删除 feature 分支。**严禁在 feature 分支之外直接提交 dev**（紧急修复除外，需事后说明）。
4. main 分支只通过两种方式变动：
   - 仓库初始化的首个 bootstrap 提交；
   - 从 dev 发起 Pull Request 合并。
5. 远程仓库保护配置（GitHub/Gitee）：
   - main 分支：禁止直接推送（Restrict pushes）、禁止删除（No force pushes）、合并必须通过 PR（Require pull request reviews）。

## 3. 远程同步流程

```bash
# 开发完成后
git checkout dev
git push origin dev

# 在平台上发起 dev → main 的 Pull Request
# 评审/CI 通过后合并到 main
```