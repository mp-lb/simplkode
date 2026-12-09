# Repos

simplkode manages many agents across many projects, so it needs to know which projects you actively work on. It has one concept for that: the **repo**. A repo is a project; there's no separate project layer. Someone with 30 side projects adds 30 repos, and someone at a company with 30 microservices does the same. Both group them with tags (by venture, by team, and so on).

simplkode, not GitHub, is the source of truth for which repos you work on. Most GitHub accounts are full of old repos, while the list in simplkode is the ones you actually care about. That list is what agents use to pick repos, what the git dashboard checks for uncommitted or unpushed work, and what a new machine clones.

- [repo-config.md](repo-config.md): a repo's settings and its `.simplkode/config.yaml`.
- [app.md](app.md): the repos dialog, export and import, cloning, repo types and the git dashboard.
- [moving-machines.md](moving-machines.md): moving repos, settings and chats to a new machine.
