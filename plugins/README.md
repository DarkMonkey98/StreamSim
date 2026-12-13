# StreamSim plugins

A plugin is a single JSON file. Install it in the app under
**Your data & updates → Install plugin (JSON)**.

```json
{
  "name": "My Pack",
  "version": "1.0",
  "lines": ["chat lines your crowd will say"],
  "emotes": ["myEmote"],
  "theme": { "accent": "#9147ff" }
}
```

- `name` (required), `version` optional.
- `lines`: up to 500 chat lines, mixed into the crowd.
- `emotes`: names your crowd can spam.
- `theme.accent`: accent color for the app.

Share packs by opening a pull request adding your JSON to this folder.
Ground rules from CONTRIBUTING.md apply: simulated-and-labeled, wholesome,
no real people's usernames.
