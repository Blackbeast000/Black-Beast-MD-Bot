# Royal Empire Group Guard 🛡️

A separate WhatsApp group-management bot. It uses short, compact replies and the Royal Empire Guard identity.

## Setup
1. Install Node.js 20+.
2. Copy \`.env.example\` to \`.env\`.
3. Set \`PAIRING_NUMBER\` to your WhatsApp number (country code, no +) for pairing-code login, or leave blank to use the QR.
4. Set \`OWNER_NUMBERS\` to comma-separated trusted owner phone numbers (digits only).
5. Run \`npm install\`, then \`npm start\`.
6. Scan the QR or enter the pairing code in WhatsApp > Linked devices.

## Admin permissions
For deletion and kicking, promote this bot to group admin. Commands are admin-only; bot admin access is required for actions that need it. All protection rules start enabled in each group and can be toggled with their commands.

## Warnings
Protection warnings are shared across all active protection rules. The default is 3 warnings; the next violation removes the member (fourth total offense). Burst flood detection is rate-limited so one burst does not generate dozens of warning messages.

## Command renaming
Use \`.command kick remove\` to rename the active command. The original name stops working; \`.command remove kick\` restores it.

## Security and reliability notes
- Keep the auth folder and data folder on persistent, private storage.
- WhatsApp may reject deletion/removal requests. The bot reports only confirmed outcomes.
- Anti-bot and group-status detection are heuristic/best-effort because WhatsApp does not expose all underlying event details.
- Anti-delete can detect revocation notices, but cannot restore a deleted message if the original content was not cached.
- Do not use this bot to mass-message people outside your groups.
