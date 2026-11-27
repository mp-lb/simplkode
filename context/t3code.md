## Based on T3 Code

Simplcode is heavily based on [T3 Code](https://github.com/pingdotgg/t3code). Keep a clone at `~/Work/_scratch/t3code` and use it as the reference implementation. If it's missing, clone it there; pull before relying on it. Look at how T3 Code does something before designing it from scratch, then adapt it to Simplcode's conventions rather than copying blindly.

Think of Simplcode as T3 Code stripped down to its bare essentials. The essentials are:

- creating agents;
- the core chat session experience with an agent;
- a simple way to manage agents.

Everything else is out, such as the built-in browser and terminals. When in doubt, leave it out.

**There are no projects.** In T3 Code almost everything lives inside a project (working without one is possible but exceptional). Simplcode has no project concept at all: it's just agents. Don't port project-scoped models, settings, navigation or UI; when T3 Code code assumes a project, redesign it around agents instead.
