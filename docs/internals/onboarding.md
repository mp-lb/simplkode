# Onboarding

The first time simplkode opens, it shows onboarding in place of the app (`apps/renderer/src/onboarding/`): one page of blocks, worked through one at a time like an accordion. The open block shows its step; finishing it folds it into a check with a short summary (say, "Ready: Claude Code" or "3 repos added"), and opens the next. A done block can be opened again to look at or change it. Each step saves as it goes, so leaving early keeps what's done.

## The steps

1. **Connect a coding agent**: the integration center's agent cards. Continue needs one agent ready; until then it can be skipped. Quick chats need the user's own API key, which most people don't have, so their providers stay behind a quiet "Have an … API key?" link (open already if a key is saved).
2. **Choose where your code lives**: the default repos folder (`AppSettings.reposFolder`), typed or picked with the system's folder picker (`simplkode.folders.pick`). It's only the default: agents can still work in folders anywhere. The worktrees folder isn't asked; it's in Settings > Repos.
3. **Add your repos**: the repos found in that folder, to add all at once, one by one, or not at all.
4. **Tell agents how to be prepared**: preparation's instructions (how new agents are named and tagged, see [The organizer](app.md#the-organizer)), the same text area and Reset as Settings > Preparation, filled with the default. Its summary says Default or Custom.
5. **Make it yours**: how the app looks (theme, temperature, font, chat width), the same rows as Settings > General. Its summary reads like "Dark, warm, wide chat".
6. **Pick your keyboard shortcuts**: the two shortcut schemes as columns side by side, Pro and Chill, each listing every key it has. It's there so people see how much the keyboard can do, and so those who'd rather not learn it all can pick Chill. The pick saves as it's made.
7. **Remote control**: last, as it asks the most. "Not now" or "Set it up"; setting it up signs in to a MAP Lab account if needed and turns remote control on. Pairing a phone happens later, from the toolbar.

Then "Start using simplkode" opens the app. "Skip setup" does too, at any point.

Left out on purpose: the optional integrations keep their defaults (Git on, Zapper off).

## When it shows

Whether this computer has been onboarded is kept in the renderer's storage (`onboardedAtom`). On a fresh install it's undecided, and `OnboardingGate` decides once: someone who already has chats or repos (from before onboarding existed) counts as onboarded. **Onboarding** in the toolbar's More menu shows it again.
